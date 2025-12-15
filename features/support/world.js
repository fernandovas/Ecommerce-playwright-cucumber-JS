const { setWorldConstructor } = require("@cucumber/cucumber");
const { cfg } = require("./env");

class PWWorld {
  constructor() {
    this.cfg = cfg;
    this.browser = null;
    this.context = null;
    this.page = null;

    // Dados do produto escolhido (usados entre steps do mesmo cenário)
    this.product = {
      searchTerm: null,
      listUrl: null,
      productUrl: null,
      name: null,
      unitPrice: null
    };
  }
}

setWorldConstructor(PWWorld);

module.exports = { PWWorld };
