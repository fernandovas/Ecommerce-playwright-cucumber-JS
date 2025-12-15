const fs = require("fs");
const path = require("path");

const reports = path.join(process.cwd(), "reports");
if (fs.existsSync(reports)) {
  fs.rmSync(reports, { recursive: true, force: true });
}
console.log("reports/ removido.");
