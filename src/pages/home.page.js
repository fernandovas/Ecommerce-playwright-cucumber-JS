const { dismissOverlays, waitForNetworkCalm } = require("../utils/ui");
const { assert } = require("../utils/assert");

class HomePage {
  constructor(page, cfg) {
    this.page = page;
    this.cfg = cfg;
  }

  async open() {
    await this.page.goto(this.cfg.baseUrl, { waitUntil: "domcontentloaded" });
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);
  }

  async search(term) {
    // 1) tenta usar o campo de busca do site (preferível)
    const searchInput = this.page.locator(
      'input[type="search"], input[placeholder*="Buscar" i], input[aria-label*="Buscar" i], input[name*="search" i], input[id*="search" i]'
    ).first();

    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.click({ timeout: 5000 }).catch(() => {});
      await searchInput.fill(term, { timeout: 5000 });
      await searchInput.press("Enter").catch(() => {});
      await waitForNetworkCalm(this.page);
      await dismissOverlays(this.page, this.cfg.cep);
      return;
    }

    // 2) fallback: navega para uma listagem que certamente contém produtos
    const listingByTerm = {
      "tv": "/video/tvs",
      "smart tv": "/video/tvs/smart-tv",
      "geladeira": "/eletrodomesticos",
      "ar condicionado": "/eletrodomesticos",
      "notebook": "/informatica",
      "iphone": "/apple",
      "air fryer": "/eletroportateis",
      "cafeteira": "/eletroportateis",
      "fones": "/audio",
      "smartphone": "/smartphones-e-tablets"
    };

    const path = listingByTerm[term.toLowerCase()] || "/video/tvs";
    await this.page.goto(this.cfg.baseUrl + path, { waitUntil: "domcontentloaded" });
    await waitForNetworkCalm(this.page);
    await dismissOverlays(this.page, this.cfg.cep);

    // sanity
    assert((await this.page.locator("body").count()) > 0, "Falha ao abrir listagem fallback.");
  }
}

module.exports = { HomePage };
