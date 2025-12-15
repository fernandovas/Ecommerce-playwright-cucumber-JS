const path = require("path");

const common = [
  "features/**/*.feature",
  "--require", "features/support/env.js",
  "--require", "features/support/world.js",
  "--require", "features/support/hooks.js",
  "--require", "features/step-definitions/**/*.steps.js",
  "--format", "progress",
  "--format", "json:reports/cucumber.json",
  "--publish-quiet"
].join(" ");

module.exports = {
  default: `${common} --tags "@indispensavel" --parallel 1`,
  smoke: `${common} --tags "@smoke and @indispensavel" --parallel 1`,
  regression: `${common} --tags "@indispensavel" --parallel 1`
};
