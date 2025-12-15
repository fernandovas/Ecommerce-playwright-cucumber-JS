const dotenv = require("dotenv");
dotenv.config();

const cfg = {
  baseUrl: process.env.BASE_URL || "https://site.fastshop.com.br",
  cep: process.env.CEP,
  headless: (process.env.HEADLESS || "true").toLowerCase() === "true",
  slowMo: Number(process.env.SLOW_MO || "0"),
  timeoutMs: Number(process.env.TIMEOUT_MS || "60000")
};

module.exports = { cfg };
