/**
 * Fecha banners/modais comuns (cookies / CEP / newsletter).
 * A estratégia é conservadora: tenta alguns botões por texto/role e segue.
 */
async function dismissOverlays(page, cep) {
  // Aguarda algo renderizar
  await page.waitForTimeout(600);

  // Cookies / consentimento
  const cookieButtons = [
    /aceitar/i,
    /concordo/i,
    /entendi/i,
    /^ok$/i,
    /prosseguir/i
  ];

  for (const rx of cookieButtons) {
    const btn = page.getByRole("button", { name: rx }).first();
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(400);
      break;
    }
  }

  // Modal CEP (muito comum no domínio)
  const laterBtn = page.getByRole("button", { name: /mais tarde/i }).first();
  if (await laterBtn.isVisible().catch(() => false)) {
    await laterBtn.click({ timeout: 3000 }).catch(() => {});
    await page.waitForTimeout(400);
  }

  // Se o site bloquear por CEP e você forneceu CEP, tenta preencher
  if (cep) {
    const cepInput = page.locator('input[placeholder*="CEP" i], input[name*="cep" i], input[id*="cep" i]').first();
    if (await cepInput.isVisible().catch(() => false)) {
      await cepInput.fill(cep).catch(() => {});
      const confirm = page.getByRole("button", { name: /confirmar|aplicar|ok|enviar/i }).first();
      if (await confirm.isVisible().catch(() => false)) {
        await confirm.click().catch(() => {});
        await page.waitForTimeout(600);
      }
    }
  }

  // Fechar popup genérico (X)
  const closeBtn = page.locator('button[aria-label*="fechar" i], button[title*="fechar" i], [role="dialog"] button:has-text("×")').first();
  if (await closeBtn.isVisible().catch(() => false)) {
    await closeBtn.click({ timeout: 2000 }).catch(() => {});
    await page.waitForTimeout(300);
  }
}

async function waitForNetworkCalm(page) {
  // Ajuda em sites muito dinâmicos
  await page.waitForLoadState("domcontentloaded");
  await page.waitForTimeout(400);
  await page.waitForLoadState("networkidle").catch(() => {});
}

module.exports = { dismissOverlays, waitForNetworkCalm };
