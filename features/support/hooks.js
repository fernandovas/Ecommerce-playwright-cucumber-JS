const {
  BeforeAll,
  AfterAll,
  Before,
  After,
  Status,
  setDefaultTimeout,
} = require("@cucumber/cucumber");
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const { cfg } = require("./env");

setDefaultTimeout(cfg.timeoutMs);

function safeFileName(name) {
  return name
    .replace(/[^a-zA-Z0-9\-_ ]/g, "")
    .replace(/\s+/g, "_")
    .slice(0, 120);
}

// ✅ Correção: browser em escopo de módulo (BeforeAll/AfterAll não compartilham o "this" do World)
let browser;

BeforeAll(async () => {
  browser = await chromium.launch({ headless: cfg.headless, slowMo: cfg.slowMo });
});

AfterAll(async () => {
  await browser?.close();
});

Before(async function () {
  this.context = await browser.newContext();
  this.page = await this.context.newPage();

  await this.page.setViewportSize({ width: 1366, height: 768 });

  const tracesDir = path.join(process.cwd(), "reports", "traces");
  fs.mkdirSync(tracesDir, { recursive: true });

  await this.context.tracing.start({ screenshots: true, snapshots: true, sources: true });
});

// --- helpers locais (não mexem no resto do fluxo) ---
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`Timeout ${ms}ms`)), ms)),
  ]);
}

// ✅ aumenta timeout do hook e evita salvar trace quando passa
After({ timeout: 180000 }, async function (scenario) {
  const name = safeFileName(scenario.pickle.name);
  const tracesDir = path.join(process.cwd(), "reports", "traces");
  const tracePath = path.join(tracesDir, `${Date.now()}_${name}.zip`);

  const failed = scenario.result?.status === Status.FAILED;

  try {
    if (failed) {
      // salva trace só quando falha (zip pode ser lento)
      await withTimeout(this.context?.tracing.stop({ path: tracePath }), 30000);
    } else {
      // para tracing sem salvar (muito mais rápido)
      await withTimeout(this.context?.tracing.stop(), 15000);
    }
  } catch (e) {
    // ignora (não derruba o After)
  }

  if (failed) {
    try {
      const png = await this.page?.screenshot({ fullPage: true });
      if (png) await this.attach(png, "image/png");
      await this.attach(`Trace: ${tracePath}`, "text/plain");
      await this.attach(`URL: ${this.page?.url?.()}`, "text/plain");
    } catch (e) {
      // ignora
    }
  }

  // fecha com timeout pra não travar o runner
  try { await withTimeout(this.page?.close(), 15000); } catch (e) {}
  try { await withTimeout(this.context?.close(), 30000); } catch (e) {}
});
