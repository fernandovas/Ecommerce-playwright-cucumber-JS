# Fast Shop E2E — Playwright + Cucumber (JavaScript)

Este projeto automatiza cenários essenciais de um fluxo de compra usando:
- Playwright (E2E)
- Cucumber (Gherkin pt-BR)
- Seleção **aleatória** de produto (a partir de uma listagem/resultado)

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
