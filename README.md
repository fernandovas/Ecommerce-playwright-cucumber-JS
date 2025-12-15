# Fast Shop E2E — Playwright + Cucumber (JavaScript)

Automação de testes ponta a ponta (E2E) usando **Playwright + JavaScript + Cucumber (Gherkin)** aplicada a um fluxo básico de compra em e-commerce, utilizando o site **Fast Shop** como alvo:  
https://site.fastshop.com.br

> Observação: os testes **não finalizam a compra**. O objetivo é validar navegação, carrinho e comportamento do checkout até o ponto permitido.

---

## ✅ Tecnologias
- Node.js
- Playwright
- Cucumber (cucumber-js)
- Gherkin (`# language: pt`)
- Relatórios/artefatos:
  - Screenshot no cenário com falha
  - Trace (zip) em falhas (quando configurado)

---

## 📌 Cobertura de cenários (indispensáveis)
Os cenários foram desenhados para cobrir um “mínimo saudável” de automação de e-commerce:

- Buscar um produto e abrir a PDP (página de detalhes)
- Adicionar produto ao carrinho a partir da PDP (inclui variações quando necessário)
- Atualizar quantidade no carrinho e validar recalculo de total
- Remover item do carrinho
- Avançar do carrinho para o checkout (sem finalizar compra)
- Aplicar cupom inválido e validar comportamento esperado
- Persistência do carrinho ao recarregar página

---

## 📁 Estrutura do projeto (resumo)
- `features/`
  - `*.feature` (cenários em Gherkin)
  - `step-definitions/` (steps em JS)
  - `support/` (hooks, world, env)
- `src/`
  - `pages/` (Page Objects: Home, Listing, Product, Secure/Checkout)
  - `utils/` (helpers, assert, waits)

---

## ⚙️ Pré-requisitos
- Node.js (recomendado 18+)
- Git (para versionamento)

---

## ▶️ Instalação
Na raiz do projeto:

```bash
npm install
npx playwright install


## Requisitos
- Node.js 18+ (recomendado)
- Internet liberada (o alvo é https://site.fastshop.com.br)

## Instalação
```bash
npm install
npx playwright install --with-deps
```

## Executar
```bash
npm test
```

## Relatório
```bash
npm run report
```
Gera `reports/cucumber.html`.

## Variáveis de ambiente
Copie `.env.example` para `.env` e ajuste se necessário:
- `BASE_URL` (default: https://site.fastshop.com.br)
- `CEP` (opcional)
- `HEADLESS`, `SLOW_MO`, `TIMEOUT_MS`

## Observações importantes (Fast Shop)
- O site pode exibir modal de CEP e banner de cookies; o projeto tenta fechar automaticamente.
- Variações (voltagem/cor/etc.) são tratadas como "quando existir".
- O checkout pode ter UI dinâmica; os steps usam seletores por `role` e textos.
