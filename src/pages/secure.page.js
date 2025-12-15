const { dismissOverlays, waitForNetworkCalm } = require("../utils/ui");
const { assert } = require("../utils/assert");

class SecurePage {
  constructor(page, cfg) {
    this.page = page;
    this.cfg = cfg;
  }

  async ensureSecureDomain() {
    await waitForNetworkCalm(this.page);
    const url = this.page.url();
    assert(/secure\d*\.fastshop\.com\.br/i.test(url) || /fastshop\.com\.br\/web\/checkout/i.test(url), "Não foi redirecionado para o domínio seguro.");
  }

  async selectRequiredVariationIfAny() {
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);

    // Tentativas comuns: voltagem / bivolt / 110/127/220
    const variationTexts = [
      /bivolt/i,
      /220\s*v/i,
      /127\s*v/i,
      /110\s*v/i,
      /^220$/i,
      /^127$/i,
      /^110$/i
    ];

    // Botões/labels clicáveis com texto
    for (const rx of variationTexts) {
      const candidate = this.page.locator(`button:has-text("${rx.source.replace(/\\/g, "")}")`);
      // acima não funciona bem com regex; usamos getByText
    }

    for (const rx of variationTexts) {
      const byText = this.page.getByText(rx, { exact: false }).first();
      if (await byText.isVisible().catch(() => false)) {
        // Evita clicar em conteúdo não clicável
        const clickable = byText.locator("xpath=ancestor-or-self::button[1] | xpath=ancestor-or-self::label[1]").first();
        if (await clickable.isVisible().catch(() => false)) {
          await clickable.click().catch(() => {});
          await this.page.waitForTimeout(300);
          return;
        }
      }
    }

    // Select (dropdown)
    const select = this.page.locator("select").first();
    if (await select.isVisible().catch(() => false)) {
      const options = await select.locator("option").allTextContents().catch(() => []);
      const pick = options.find(t => /220|127|110|bivolt/i.test(t) && !/selec/i.test(t));
      if (pick) {
        await select.selectOption({ label: pick }).catch(() => {});
        await this.page.waitForTimeout(300);
        return;
      }
    }
    // Se não houver variação, segue.
  }

  async addToCartIfNeeded() {
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);

    const addCandidates = [
      this.page.getByRole("button", { name: /adicionar ao carrinho/i }).first(),
      this.page.getByRole("button", { name: /colocar no carrinho/i }).first(),
      this.page.getByRole("button", { name: /continuar/i }).first(),
      this.page.locator("button:has-text('Adicionar ao carrinho')").first()
    ];

    for (const btn of addCandidates) {
      if (await btn.isVisible().catch(() => false)) {
        await btn.click({ timeout: 15000 }).catch(() => {});
        await this.page.waitForTimeout(600);
        await waitForNetworkCalm(this.page);
        await dismissOverlays(this.page, this.cfg.cep);
        return;
      }
    }

    // Em alguns casos o clique em Comprar já adiciona e cai no checkout
    // então não forçamos erro aqui; validamos mais adiante pelo carrinho.
  }

  async goToCartOrCheckout() {
    await waitForNetworkCalm(this.page);

    // Se já está em /checkout, ok
    if (/\/checkout/i.test(this.page.url())) return;

    const cartLink = this.page.getByRole("link", { name: /carrinho/i }).first();
    if (await cartLink.isVisible().catch(() => false)) {
      await Promise.all([
        this.page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
        cartLink.click().catch(() => {})
      ]);
      return;
    }

    // fallback: tenta ir direto
    await this.page.goto("https://secure3.fastshop.com.br/checkout", { waitUntil: "domcontentloaded" });
    await waitForNetworkCalm(this.page);
  }

  async assertCartHasProduct(productName) {
    await waitForNetworkCalm(this.page);

    // Resumo da compra é um bom marcador no checkout Fast Shop citeturn0search4
    const summary = this.page.getByText(/Resumo da compra/i).first();
    if (await summary.isVisible().catch(() => false)) {
      // ok
    }

    if (productName) {
      const nameHit = this.page.getByText(productName, { exact: false }).first();
      assert(await nameHit.isVisible().catch(() => false), "Produto não apareceu no carrinho/checkout.");
    }

    const priceHit = this.page.locator("text=/R\$\s*\d/").first();
    assert(await priceHit.isVisible().catch(() => false), "Preço não visível no carrinho/checkout.");
  }

  async setQuantityTo(target) {
  const timeout = this.cfg?.timeoutMs || 60000;

  // garante que a sacola está aberta (drawer) e o controle existe
  const qtyInput = this.page.locator("#quantity-selector-input, input#quantity-selector-input, [data-testid='fs-input']#quantity-selector-input").first();
  const incBtn = this.page.locator("button[aria-label='Increment Quantity'], button[data-quantity-selector-button='right']").first();
  const decBtn = this.page.locator("button[aria-label='Decrement Quantity'], button[data-quantity-selector-button='left']").first();

  // espera o input existir (ele é o sinal mais estável)
  await qtyInput.waitFor({ state: "visible", timeout });

  // tenta ler o valor atual
  let current = Number(await qtyInput.inputValue().catch(() => "1"));
  if (!Number.isFinite(current) || current <= 0) current = 1;

  // se der pra digitar direto, faz isso (mais rápido)
  try {
    await qtyInput.fill(String(target), { timeout: 5000 });
    await qtyInput.blur().catch(() => {});
    const after = Number(await qtyInput.inputValue().catch(() => String(target)));
    if (after === target) return;
  } catch {
    // segue para clique
  }

  // fallback: clica + ou - até chegar no alvo
  if (target > current) {
    await incBtn.waitFor({ state: "visible", timeout });
    for (let i = current; i < target; i++) {
      await incBtn.click({ timeout: 15000 });
    }
  } else if (target < current) {
    await decBtn.waitFor({ state: "visible", timeout });
    for (let i = current; i > target; i--) {
      await decBtn.click({ timeout: 15000 });
    }
  }

  // confirma que chegou
  await this.page.waitForFunction(
    (sel, val) => {
      const el = document.querySelector(sel);
      return el && el.value && el.value.trim() === String(val);
    },
    "#quantity-selector-input",
    target,
    { timeout }
  );
}


  async readTotalsSnapshot() {
  const totalValue = this.page.locator('[data-fs-order-summary-total-value="true"]').first();
  const totalText = (await totalValue.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  return { totalText };
}
  async removeProduct() {
  const timeout = this.cfg?.timeoutMs || 60000;

  // garante que a sacola/drawer está aberta
  const cartBtn = this.page.locator(
    '[data-testid="cart-toggle"]:visible, button[aria-label="cart"]:visible'
  ).first();

  if (await cartBtn.isVisible().catch(() => false)) {
    await cartBtn.click({ timeout: 15000 }).catch(() => {});
  }

  // seletor correto do ícone de lixeira (do seu F12)
  const trashBtn = this.page.locator(
    'button[data-fs-cart-item-remove-button="true"]:visible, button[aria-label="Remove"]:visible'
  ).first();

  await trashBtn.waitFor({ state: "visible", timeout });

  // clique
  await trashBtn.click({ timeout: 15000 });

  // espera o item sumir (ou a sacola ficar vazia)
  // primeiro tenta: sumiu o botão de remover (não existe mais item)
  await Promise.race([
    trashBtn.waitFor({ state: "detached", timeout: 60000 }).catch(() => {}),
    this.page.getByText(/sacola vazia|seu carrinho está vazio|nenhum produto/i).first()
      .waitFor({ state: "visible", timeout: 60000 })
      .catch(() => {}),
  ]);
}


  async assertCartEmpty() {
    await waitForNetworkCalm(this.page);

    const emptyHints = [
      this.page.getByText(/carrinho vazio/i).first(),
      this.page.getByText(/nenhum item/i).first(),
      this.page.getByText(/sua sacola.*vazia/i).first()
    ];

    for (const hint of emptyHints) {
      if (await hint.isVisible().catch(() => false)) return;
    }

    // fallback: sem links de produto e sem linhas
    const productLinks = this.page.locator("a[href$='/p']");
    const count = await productLinks.count().catch(() => 0);
    assert(count === 0, "Ainda há itens aparentes no carrinho.");
  }

  async proceedToCheckout() {
    await waitForNetworkCalm(this.page);

    if (/\/checkout/i.test(this.page.url())) return;

    const btn = this.page.getByRole("button", { name: /finalizar|checkout|ir para checkout|continuar/i }).first();
    if (await btn.isVisible().catch(() => false)) {
      await Promise.all([
        this.page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
        btn.click().catch(() => {})
      ]);
      return;
    }

    const link = this.page.getByRole("link", { name: /finalizar|checkout/i }).first();
    if (await link.isVisible().catch(() => false)) {
      await Promise.all([
        this.page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
        link.click().catch(() => {})
      ]);
      return;
    }

    // fallback direto
    await this.page.goto("https://secure3.fastshop.com.br/checkout", { waitUntil: "domcontentloaded" });
  }

  async assertCheckoutLoaded() {
    await waitForNetworkCalm(this.page);
    assert(/\/checkout/i.test(this.page.url()), "Não estou no checkout.");
    const summary = this.page.getByText(/Resumo da compra/i).first();
    assert(await summary.isVisible().catch(() => false), "Resumo da compra não visível no checkout.");
  }

  async applyInvalidCoupon(code) {
    await waitForNetworkCalm(this.page);

    // Abre área de cupons/descontos se existir
    const discountToggle = this.page.getByText(/descontos|cupom|vale/i).first();
    if (await discountToggle.isVisible().catch(() => false)) {
      await discountToggle.click().catch(() => {});
      await this.page.waitForTimeout(400);
    }

    const couponInput = this.page.locator('input[placeholder*="cupom" i], input[name*="cupom" i], input[id*="cupom" i]').first();
    if (!(await couponInput.isVisible().catch(() => false))) {
      throw new Error("Campo de cupom não encontrado na tela atual.");
    }

    await couponInput.fill(code).catch(() => {});
    const applyBtn = this.page.getByRole("button", { name: /aplicar|validar|ok/i }).first();
    if (await applyBtn.isVisible().catch(() => false)) {
      await applyBtn.click().catch(() => {});
    } else {
      await couponInput.press("Enter").catch(() => {});
    }

    await this.page.waitForTimeout(900);
  }

  async assertInvalidCouponMessage() {
    await waitForNetworkCalm(this.page);

    const msg = this.page.getByText(/inv[aá]lido|invalido|n[aã]o encontrado|n[aã]o existe|cupom.*n[aã]o/i).first();
    assert(await msg.isVisible().catch(() => false), "Mensagem de cupom inválido não apareceu.");
  }
}

module.exports = { SecurePage };
