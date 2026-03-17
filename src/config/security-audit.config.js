const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "../..");

module.exports = {
  scope: {
    mode: "full-backend-repository",
    includeRoots: [
      "src/api",
      "src/middlewares",
      "src/config",
      "src/db",
      "src/migrations",
      "src/seeds",
      "src/utils",
    ],
  },
  reports: {
    outputDir: path.join(ROOT_DIR, "reports", "security"),
    auditReportFile: "security-audit-report.json",
    complianceSummaryFile: "security-compliance-summary.md",
  },
  openapi: {
    outputDir: path.join(ROOT_DIR, "docs", "api"),
    outputFile: "openapi.json",
  },
  contracts: {
    auditReportSchema: path.join(
      ROOT_DIR,
      "specs",
      "001-owasp-security-audit",
      "contracts",
      "security-audit-report.schema.json"
    ),
    openApiSync: path.join(
      ROOT_DIR,
      "specs",
      "001-owasp-security-audit",
      "contracts",
      "openapi-sync-contract.md"
    ),
  },
};
