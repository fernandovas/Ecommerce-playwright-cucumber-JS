const reporter = require("cucumber-html-reporter");
const path = require("path");
const fs = require("fs");

const jsonFile = path.join(process.cwd(), "reports", "cucumber.json");
if (!fs.existsSync(jsonFile)) {
  console.error("Arquivo reports/cucumber.json não encontrado. Rode `npm test` antes.");
  process.exit(1);
}

const reportFile = path.join(process.cwd(), "reports", "cucumber.html");

reporter.generate({
  theme: "bootstrap",
  jsonFile,
  output: reportFile,
  reportSuiteAsScenarios: true,
  scenarioTimestamp: true,
  launchReport: false,
  metadata: {
    "App": "Fast Shop",
    "Base URL": process.env.BASE_URL || "https://site.fastshop.com.br",
    "Browser": "Chromium",
    "Framework": "Playwright + Cucumber",
    "Language": "JavaScript"
  }
});

console.log("Relatório gerado:", reportFile);
