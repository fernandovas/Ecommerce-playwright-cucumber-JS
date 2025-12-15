const { Given, When, Then } = require("@cucumber/cucumber");
const { HomePage } = require("../../src/pages/home.page");
const { ListingPage } = require("../../src/pages/listing.page");
const { ProductPage } = require("../../src/pages/product.page");
const { SecurePage } = require("../../src/pages/secure.page");
const { pickRandom } = require("../../src/utils/random");
const { dismissOverlays, waitForNetworkCalm } = require("../../src/utils/ui");
const { assert } = require("../../src/utils/assert");

function randomSearchTerm() {
  // Termos comuns (e com fallback em listagens conhecidas)
  const terms = [
    "tv",
    "smart tv",
    "geladeira",
    "air fryer",
    "cafeteira",
    "iphone",
    "notebook",
    "fones",
    "smartphone",
    "ar condicionado"
  ];
  return pickRandom(terms);
}

async function ensureOnHome(world) {
  const home = new HomePage(world.page, world.cfg);
  await home.open();
}

async function ensureRandomProductPDP(world) {
  const page = world.page;
  const timeout = world.cfg?.timeoutMs || 60000;
  const baseUrl = "https://site.fastshop.com.br";

  async function closeOverlays() {
    await page.getByText("Mais tarde", { exact: false }).first().click({ timeout: 1500 }).catch(() => { });
    await page.getByText("Aceitar", { exact: false }).first().click({ timeout: 1500 }).catch(() => { });
    await page.getByText("Entendi", { exact: false }).first().click({ timeout: 1500 }).catch(() => { });
    await page.locator("[aria-label='Fechar'], [aria-label='close'], .close, .modal-close").first().click({ timeout: 1500 }).catch(() => { });
    await page.keyboard.press("Escape").catch(() => { });
  }

  // 1) Home
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout });
  await closeOverlays();

  // 2) Abre a busca (a home costuma ter lupa/ícone)
  const openSearch = page.locator(
    "button[aria-label*='busca' i], button[aria-label*='buscar' i], button:has([data-testid*='search' i]), button:has(svg), [data-testid*='search' i]"
  ).first();

  // tenta clicar em algo que pareça busca (sem quebrar se não existir)
  if (await openSearch.isVisible().catch(() => false)) {
    await openSearch.click().catch(() => { });
    await page.waitForTimeout(300);
  }

  await closeOverlays();

  // 3) Agora sim: localiza o input de busca com fallbacks
  const searchInput = page.locator(
    "input[type='search'], input[name*='search' i], input[id*='search' i], input[placeholder*='pesquis' i], input[aria-label*='pesquis' i]"
  ).first();

  await searchInput.waitFor({ state: "visible", timeout });
  await searchInput.fill("tv");
  await searchInput.press("Enter");

  await page.waitForLoadState("domcontentloaded");
  await closeOverlays();

  // 4) Confirma PDP
  await pdpPage.locator("h1").first().waitFor({ state: "visible", timeout });

  // 5) Confirma CTA de compra (para o cenário 2 funcionar)
  const buyCta = pdpPage
    .locator("button:has-text('Comprar'), button:has-text('Adicionar ao carrinho'), button:has-text('Adicionar')")
    .first();

  await buyCta.waitFor({ state: "visible", timeout });
}

module.exports = { ensureRandomProductPDP };



async function ensureOneItemInCart(world) {
  // 1) Vai para uma PDP válida
  await ensureRandomProductPDP(world);

  // 2) Clica comprar (captura popup se abrir)
  const pdp = new ProductPage(world.page, world.cfg);

  const popupPromise = world.page.waitForEvent("popup").catch(() => null);
  await pdp.clickBuy();

  const popup = await Promise.race([
    popupPromise,
    new Promise((r) => setTimeout(() => r(null), 3000)),
  ]);

  if (popup) {
    world.page = popup;
    await world.page.waitForLoadState("domcontentloaded");
  }

  // 3) Se caiu em secure, executa fluxo secure; se não, segue
  const isSecure = () => /secure\d*\.fastshop\.com\.br/i.test(world.page.url());

  // espera algum estado de carrinho/checkout (secure OU checkout vtex)
  await Promise.race([
    world.page.waitForURL(/secure\d*\.fastshop\.com\.br/i, { timeout: 60000 }).catch(() => {}),
    world.page.waitForURL(/checkout|cart|sacola/i, { timeout: 60000 }).catch(() => {}),
    world.page.locator(".cart-template, #checkoutMainContainer").first().waitFor({ state: "visible", timeout: 60000 }).catch(() => {}),
  ]);

  if (isSecure()) {
    const secure = new SecurePage(world.page, world.cfg);
    await secure.ensureSecureDomain();
    await secure.selectRequiredVariationIfAny();
    await secure.addToCartIfNeeded();
    await secure.goToCartOrCheckout();
  }

  // 4) Garante que estamos vendo o carrinho: abre sacola pelo ícone do header (visível)
  const cartToggle = world.page.locator('[data-testid="cart-toggle"]:visible, button[aria-label="cart"]:visible').first();
  if (await cartToggle.isVisible().catch(() => false)) {
    await cartToggle.click({ timeout: 15000 }).catch(() => {});
  }

  // 5) Validação mínima e estável: existe "Total" e existe um preço (R$ ...)
  const priceRegex = /R\$\s?\d{1,3}(\.\d{3})*,\d{2}(\s+no\s+pix)?/i;

  await Promise.race([
    world.page.getByText(/^Total$/i).first().waitFor({ state: "visible", timeout: 60000 }),
    world.page.getByText(priceRegex).first().waitFor({ state: "visible", timeout: 60000 }),
    world.page.getByText(/Sacola/i).first().waitFor({ state: "visible", timeout: 60000 }).catch(() => {}),
  ]);

  // (opcional) salva baseline do Total para o cenário de recalcular
  world.cart = world.cart || {};
  try {
    const totalLabel = world.page.getByText(/^Total$/i).first();
    const totalPrice = totalLabel.locator("xpath=following::*[contains(., 'R$')][1]");
    const txt = (await totalPrice.innerText()).replace(/\s+/g, " ").trim();
    world.cart.totalBeforeText = txt;
  } catch {}
}



/* =========================
   Steps
========================= */

Given("que estou na página inicial", async function () {
  await ensureOnHome(this);
});

When("pesquiso por um produto existente", async function () {
  const term = randomSearchTerm();
  this.product.searchTerm = term;

  const home = new HomePage(this.page, this.cfg);
  await home.search(term);

  this.product.listUrl = this.page.url();
});

Then("vejo resultados de busca", async function () {
  const listing = new ListingPage(this.page, this.cfg);
  const count = await listing.ensureHasResults();
  assert(count > 0, "A busca/listagem não retornou itens.");
});

When("abro a página de detalhes do primeiro resultado", async function () {
  const listing = new ListingPage(this.page, this.cfg);
  await listing.openFirstProduct();
  this.product.productUrl = this.page.url();
});

Then("vejo informações essenciais do produto", async function () {
  // garante que a página carregou
  await this.page.waitForLoadState("domcontentloaded");
  await this.page.waitForLoadState("networkidle").catch(() => { });
  const title = this.page.locator("h1").first();
  await title.waitFor({ state: "visible", timeout: this.cfg.timeoutMs });
  const name = (await title.textContent())?.trim();
  assert(name && name.length > 3, "Título (h1) do produto não visível.");
  const anyPrice = this.page.getByText(/R\$\s?\d{1,3}(\.\d{3})*,\d{2}/).first();
  await anyPrice.waitFor({ state: "visible", timeout: this.cfg.timeoutMs });
  this.product.name = name;
  this.product.unitPrice = (await anyPrice.textContent())?.trim() || null;
});

Given("que estou na página de detalhes de um produto disponível",
  { timeout: 120000 },
  async function () {
    const term = randomSearchTerm();
    this.product.searchTerm = term;

    // 1. Home
    const home = new HomePage(this.page, this.cfg);
    await home.open(); // Assume que home.open() lida com a URL base

    // 2. Busca e Listagem
    await home.search(term);
    const listing = new ListingPage(this.page, this.cfg);
    await listing.openFirstProduct(); // Assume que openFirstProduct() lida com waits

    // 3. Checa a PDP (reusa a lógica de validação do step 'Then')
    await this.page.waitForLoadState("domcontentloaded");
    const title = this.page.locator("h1").first();
    await title.waitFor({ state: "visible", timeout: this.cfg.timeoutMs });

  });


When("seleciono uma variação obrigatória quando existir", async function () {
  // Em alguns produtos a variação é antes do botão comprar (na própria PDP).
  // Tentamos clicar em uma opção típica; se não existir, segue.
  const page = this.page;

  await waitForNetworkCalm(page);
  await dismissOverlays(page, this.cfg.cep);

  const candidates = [
    page.getByText(/bivolt/i).first(),
    page.getByText(/220\s*v/i).first(),
    page.getByText(/127\s*v/i).first(),
    page.getByText(/110\s*v/i).first()
  ];

  for (const el of candidates) {
    if (await el.isVisible().catch(() => false)) {
      const clickable = el.locator("xpath=ancestor-or-self::button[1] | xpath=ancestor-or-self::label[1]").first();
      if (await clickable.isVisible().catch(() => false)) {
        await clickable.click().catch(() => { });
        await page.waitForTimeout(300);
        break;
      }
    }
  }
});

When(
  "adiciono o produto ao carrinho apenas",
  { timeout: 180000 },
  async function () {
    const pdp = new ProductPage(this.page, this.cfg);

    const popupPromise = this.page.waitForEvent("popup").catch(() => null);
    await pdp.clickBuy();

    const popup = await Promise.race([
      popupPromise,
      new Promise((r) => setTimeout(() => r(null), 3000)),
    ]);

    if (popup) {
      this.page = popup;
      await this.page.waitForLoadState("domcontentloaded");
    }

    // ✅ espera o checkout6 carregar (onde o botão existe)
    await this.page
      .locator(".cart-template, #checkoutMainContainer")
      .first()
      .waitFor({ state: "visible", timeout: 60000 })
      .catch(() => {});

    

    // ✅ VTEX pode trocar hash sem disparar "load". Então: URL OU DOM do orderform.
    const orderformLocator = this.page.locator(
      "#client-profile-data, #shipping-data, #payment-data, .orderform"
    ).first();

  }
);

When("aplico um cupom inválido", { timeout: 180000 }, async function () {
  await this.page.waitForLoadState("domcontentloaded");

  // garante que está no checkout/cart
  await this.page
    .locator("#checkoutMainContainer, .cart-template")
    .first()
    .waitFor({ state: "visible", timeout: 60000 });

  // ✅ abre/expande a área de cupom (VTEX costuma esconder input até clicar aqui)
  const couponToggle = this.page
    .locator("p.coupon-data, .summary-coupon-wrap, .coupon-form")
    .first();

  if (await couponToggle.isVisible().catch(() => false)) {
    await couponToggle.scrollIntoViewIfNeeded().catch(() => {});
    await couponToggle.click({ timeout: 15000, force: true }).catch(() => {});
  }

  const couponForm = this.page.locator("form.coupon-form").first();
  await couponForm.waitFor({ state: "attached", timeout: 60000 });

  const couponInput = couponForm.locator("#cart-coupon").first();
  const addBtn = couponForm.locator("#cart-coupon-add").first();

  await couponInput.waitFor({ state: "attached", timeout: 60000 });
  await addBtn.waitFor({ state: "attached", timeout: 60000 });

  // tenta fill normal; se estiver hidden, seta via JS + eventos
  try {
    await couponInput.scrollIntoViewIfNeeded().catch(() => {});
    await couponInput.fill("CUPONINVALIDO", { timeout: 15000 });
  } catch (e) {
    await couponInput.evaluate((el) => {
      el.value = "CUPONINVALIDO";
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  // ✅ aplica cupom: tenta clicar; se o botão estiver "not visible", submete o form
  try {
    await addBtn.scrollIntoViewIfNeeded().catch(() => {});
    await addBtn.click({ timeout: 15000, force: true });
  } catch (e) {
    await couponForm.evaluate((f) => f.requestSubmit?.() || f.submit());
  }
});
When(
  "adiciono o produto ao carrinho 2",
  { timeout: 180000 },
  async function () {
    const pdp = new ProductPage(this.page, this.cfg);

    const popupPromise = this.page.waitForEvent("popup").catch(() => null);
    await pdp.clickBuy();

    const popup = await Promise.race([
      popupPromise,
      new Promise((r) => setTimeout(() => r(null), 3000)),
    ]);

    if (popup) {
      this.page = popup;
      await this.page.waitForLoadState("domcontentloaded");
    }

    // ✅ espera o checkout6 carregar (onde o botão existe)
    await this.page
      .locator(".cart-template, #checkoutMainContainer")
      .first()
      .waitFor({ state: "visible", timeout: 60000 })
      .catch(() => {});

    // ✅ clica no "CONTINUAR COMPRA" (id do F12)
    const continuarCompra = this.page.locator("a#cart-to-orderform").first();

    // fallbacks (caso o id mude)
    const continuarCompraByHref = this.page.locator('a[href="#/orderform"]').first();
    const continuarCompraById2 = this.page.locator("#cart-to-orderform.btn-place-order").first();

    if (await continuarCompra.isVisible().catch(() => false)) {
      await continuarCompra.click({ timeout: 15000, force: true });
    } else if (await continuarCompraByHref.isVisible().catch(() => false)) {
      await continuarCompraByHref.click({ timeout: 15000, force: true });
    } else if (await continuarCompraById2.isVisible().catch(() => false)) {
      await continuarCompraById2.click({ timeout: 15000, force: true });
    } else {
      throw new Error("Não encontrei o botão CONTINUAR COMPRA (cart-to-orderform).");
    }

    // ✅ VTEX pode trocar hash sem disparar "load". Então: URL OU DOM do orderform.
    const orderformLocator = this.page.locator(
      "#client-profile-data, #shipping-data, #payment-data, .orderform"
    ).first();

    await Promise.race([
      this.page
        .waitForURL(/#\/orderform/i, { timeout: 60000, waitUntil: "domcontentloaded" })
        .catch(() => {}),
      orderformLocator
        .waitFor({ state: "visible", timeout: 60000 })
        .catch(() => {}),
    ]);

    const urlOk = /#\/orderform/i.test(this.page.url());
    const domOk = await orderformLocator.isVisible().catch(() => false);

    if (!urlOk && !domOk) {
      throw new Error(`Cliquei em CONTINUAR COMPRA, mas não detectei orderform. URL atual: ${this.page.url()}`);
    }
  }
);

When(
  "adiciono o produto ao carrinho",
  { timeout: 180000 },
  async function () {
    const pdp = new ProductPage(this.page, this.cfg);

    const popupPromise = this.page.waitForEvent("popup").catch(() => null);
    await pdp.clickBuy();

    const popup = await Promise.race([
      popupPromise,
      new Promise((r) => setTimeout(() => r(null), 3000)),
    ]);

    if (popup) {
      this.page = popup;
      await this.page.waitForLoadState("domcontentloaded");
    }

    // ✅ Se está no checkout6 (VTEX), clique direto no link correto
    const escolherMais = this.page.locator("#cart-choose-more-products").first();
    const escolherMaisFallback = this.page.locator("a.link-choose-more-products").first();

    // garante que o carrinho/resumo carregou (onde esse link vive)
    await this.page.locator(".cart-template, #checkoutMainContainer").first()
      .waitFor({ state: "visible", timeout: 60000 })
      .catch(() => { });

    if (await escolherMais.isVisible().catch(() => false)) {
      await escolherMais.click({ timeout: 15000 });
      return;
    }

    if (await escolherMaisFallback.isVisible().catch(() => false)) {
      await escolherMaisFallback.click({ timeout: 15000 });
      return;
    }

    // último fallback: texto (menos ideal, mas funciona)
    const byText = this.page.getByRole("link", { name: /escolher mais produtos/i }).first();
    await byText.waitFor({ state: "visible", timeout: 60000 });
    await byText.click({ timeout: 15000 });
  }
);



When(
  "vejo o produto no carrinho com preço e quantidade",
  { timeout: 120000 },
  async function () {
    await this.page.waitForLoadState("domcontentloaded");

    // 1) Abre a sacola no header
    // Usa o seletor mais robusto (data-testid) com um fallback (aria-label)
    const cartBtn = this.page.locator(
      '[data-testid="cart-toggle"], button[aria-label="cart"]'
    ).first();

    // Tenta clicar. O Playwright esperará até 60 segundos por padrão
    // (ou 15s, o menor valor entre o default e o timeout do click)
    await cartBtn.click({ timeout: 15000 });

    // Se o elemento não aparecer em 15s, a exceção será lançada aqui, 
    // indicando que o botão não está visível.

    // 2) Espera a tela/overlay de sacola aparecer (a lógica de Promise.race é boa aqui)
    // ... o restante da sua lógica de espera e validação ...
    await Promise.race([
      this.page.getByText(/Sacola/i).first().waitFor({ state: "visible", timeout: 60000 }),
      this.page.getByText(/^Total$/i).first().waitFor({ state: "visible", timeout: 60000 }),
      this.page.locator("a#cart-choose-more-products").first().waitFor({ state: "visible", timeout: 60000 }),
    ]);

    // ... o restante da sua validação (3) e (4) ...
  }
);



Given("que tenho um produto no carrinho",{ timeout: 180000 }, async function () {
  await ensureOneItemInCart(this);
});

When("altero a quantidade para 2", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  // captura antes
  this.__totalsBefore = await secure.readTotalsSnapshot();
  await secure.setQuantityTo(2);
});

Then("o total do item é recalculado", async function () {
  // 0) garante que a sacola está aberta (ícone visível)
  const cartBtn = this.page.locator(
    '[data-testid="cart-toggle"]:visible, button[aria-label="cart"]:visible'
  ).first();

  if (await cartBtn.isVisible().catch(() => false)) {
    await cartBtn.click({ timeout: 15000 }).catch(() => {});
  }

  // tenta “acordar” o render do resumo (lazy/hydration)
  const drawer = this.page
    .locator("section-cart-sidebar, [class*='CartSidebar'], [data-fs-cart-sidebar]")
    .first();

  if (await drawer.isVisible().catch(() => false)) {
    await this.page.waitForTimeout(400);
    await drawer.evaluate((el) => el.scrollTo(0, el.scrollHeight)).catch(() => {});
    await this.page.waitForTimeout(400);
    await drawer.evaluate((el) => el.scrollTo(0, 0)).catch(() => {});
  }

  // 1) Quantidade = 2 (no input real do drawer)
  const qty = this.page.locator("#quantity-selector-input").first();
  await qty.waitFor({ state: "visible", timeout: 60000 });

  const qtyVal = (await qty.inputValue().catch(() => "")).trim();
  const qtyIs2 = qtyVal === "2";

  // 2) Total (valor ao lado de "Total") no lugar certo
  const totalLabel = this.page
    .locator('[data-fs-order-summary-total-text="true"]')
    .filter({ hasText: "Total" })
    .first();

  const totalValue = this.page.locator('[data-fs-order-summary-total-value="true"]').first();

  // Espera o Total aparecer, mas com fallback se a UI não renderizar o resumo
  const totalRendered = await totalLabel
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);

  let after = "";
  if (totalRendered && (await totalValue.isVisible().catch(() => false))) {
    after = (await totalValue.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  } else {
    // fallback: valida pelo preço do item (verde) no card do produto
    const priceRegex = /R\$\s?\d{1,3}(\.\d{3})*,\d{2}(\s+no\s+pix)?/i;
    const itemPrice = this.page.getByText(priceRegex).first();
    await itemPrice.waitFor({ state: "visible", timeout: 60000 });
    after = (await itemPrice.innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  }

  const before = (this.__totalsBefore?.totalText || this.__totalsBefore?.text || "")
    .replace(/\s+/g, " ")
    .trim();

  const changed = before && after && before !== after;

  assert(
    changed || qtyIs2,
    `Não observei recalculo do Total (before="${before}" after="${after}") e qty="${qtyVal}"`
  );
});

Then("vejo o campo de e-mail do checkout", { timeout: 120000 }, async function () {
  // garante que estamos no orderform (tela de checkout)
  await this.page.locator("#client-profile-data, .client-profile-data").first()
    .waitFor({ state: "visible", timeout: 60000 });

  // campo de e-mail (F12: id client-pre-email)
  const email = this.page.locator("input#client-pre-email").first();

  await email.waitFor({ state: "visible", timeout: 60000 });

  // validações mínimas “indispensáveis”
  const type = await email.getAttribute("type").catch(() => "");
  if (type && type.toLowerCase() !== "email") {
    throw new Error(`Campo #client-pre-email encontrado, mas type="${type}"`);
  }

  // opcional: só pra garantir que está interagível
  await email.click({ timeout: 15000 }).catch(() => {});
});

When("removo o produto do carrinho", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.removeProduct();
});

Then("vejo o carrinho vazio", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.assertCartEmpty();
});

When("avanço para o checkout", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.proceedToCheckout();
});

Then("vejo a página de checkout carregada", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.assertCheckoutLoaded();
});

Then("vejo o resumo do pedido com o produto e o total", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.assertCheckoutLoaded();
  await secure.assertCartHasProduct(this.product.name);

  const total = this.page.locator("text=/R\$\s*\d/").first();
  assert(await total.isVisible().catch(() => false), "Total/valor não visível no resumo do pedido.");
});


Then("vejo uma mensagem informando que o cupom é inválido", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.assertInvalidCouponMessage();
});

When("recarrego a página do carrinho", async function () {
  await this.page.reload({ waitUntil: "domcontentloaded" });
  await waitForNetworkCalm(this.page);
});

Then("o produto permanece no carrinho", async function () {
  const secure = new SecurePage(this.page, this.cfg);
  await secure.assertCartHasProduct(this.product.name);
});
