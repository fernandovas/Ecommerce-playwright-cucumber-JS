const { dismissOverlays, waitForNetworkCalm } = require("../utils/ui");
const { assert } = require("../utils/assert");

class ListingPage {
  constructor(page, cfg) {
    this.page = page;
    this.cfg = cfg;
  }

  productLinks() {
    // Na Fast Shop, URLs de produto geralmente terminam com /p
    // Preferimos dentro de <main> quando existe, para evitar header/footer.
    const inMain = this.page.locator("main a[href$='/p']");
    return inMain.count().then(async c => {
      if (c > 0) return inMain;
      return this.page.locator("a[href$='/p']");
    });
  }

  async ensureHasResults() {
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);

    const links = await this.productLinks();
    const count = await links.count();
    assert(count > 0, "Nenhum produto encontrado na listagem/resultado.");
    return count;
  }

  async openFirstProduct() {
    const links = await this.productLinks();
    await links.first().scrollIntoViewIfNeeded().catch(() => {});
    await Promise.all([
      this.page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
      links.first().click({ timeout: 15000 })
    ]);
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);
  }

  async openRandomProduct(max = 10) {
    const links = await this.productLinks();
    const count = await links.count();
    assert(count > 0, "Nenhum produto disponível para sorteio.");
    const limit = Math.min(count, max);
    const idx = Math.floor(Math.random() * limit);
    const target = links.nth(idx);
    await target.scrollIntoViewIfNeeded().catch(() => {});
    await Promise.all([
      this.page.waitForNavigation({ waitUntil: "domcontentloaded" }).catch(() => {}),
      target.click({ timeout: 15000 })
    ]);
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);
  }
}

module.exports = { ListingPage };
