const { dismissOverlays, waitForNetworkCalm } = require("../utils/ui");
const { assert } = require("../utils/assert");

class ProductPage {
  constructor(page, cfg) {
    this.page = page;
    this.cfg = cfg;
  }

  async clickBuy() {
  await waitForNetworkCalm(this.page);
  await dismissOverlays(this.page, this.cfg.cep);

  const buyCandidates = [
    // PDP: Comprar
    this.page.getByRole("button", { name: /comprar/i }).first(),
    this.page.locator("button:has-text('Comprar')").first(),

    // Carrinho/checkout: "Escolher mais produtos" é <a>
    this.page.locator("#cart-choose-more-products").first(),
    this.page.locator("a.link-choose-more-products").first(),
    this.page.getByRole("link", { name: /escolher mais produtos/i }).first(),
  ];

  let clicked = false;

  for (const el of buyCandidates) {
    if (await el.isVisible().catch(() => false)) {
      // Pode ser SPA: não dependa de waitForNavigation
      await el.click({ timeout: 15000 }).catch(() => {});

      // Espera algo mudar de forma tolerante (URL ou DOM)
      await Promise.race([
        this.page.waitForURL(/secure\d*\.fastshop\.com\.br/i, { timeout: 15000 }).catch(() => {}),
        this.page.waitForURL(/\/p(\?|#|$)/i, { timeout: 15000 }).catch(() => {}),
        this.page.waitForTimeout(800),
      ]);

      clicked = true;
      break;
    }
  }

  assert(clicked, "Não encontrei 'Comprar' nem 'Escolher mais produtos' visíveis.");
  await waitForNetworkCalm(this.page);
  await dismissOverlays(this.page, this.cfg.cep);
}
}

module.exports = { ProductPage };
