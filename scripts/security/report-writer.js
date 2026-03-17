"use strict";

const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");
const config = require("../../src/config/security-audit.config");
const { buildSummary } = require("./finding-model");

/**
 * Assemble the canonical audit report object.
 *
 * @param {object[]} findings - Normalised SecurityFinding objects.
 * @param {object}  [opts]
 * @param {string}  [opts.auditRunId] - Stable run ID; auto-generated if omitted.
 * @returns {object} Report object conforming to security-audit-report.schema.json
 */
function buildReport(findings, opts = {}) {
  return {
    auditRunId: opts.auditRunId || `RUN-${randomUUID()}`,
    scope: "full-backend-repository",
    generatedAt: new Date().toISOString(),
    findings,
    summary: buildSummary(findings),
  };
}

/**
 * Ensure the target directory exists and write a JSON file.
 *
 * @param {string} filePath - Absolute path to the output file.
 * @param {object} data     - JSON-serialisable data.
 * @param {boolean} [pretty=true] - Whether to pretty-print.
 */
function writeJsonFile(filePath, data, pretty = true) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const content = pretty
    ? JSON.stringify(data, null, 2)
    : JSON.stringify(data);
  fs.writeFileSync(filePath, content, "utf8");
}

/**
 * Write the security audit report to the configured output path.
 *
 * @param {object[]} findings - Normalised SecurityFinding objects.
 * @param {object}   [opts]
 * @param {string}   [opts.auditRunId]
 * @param {string}   [opts.outputFile] - Override the default output path.
 * @returns {string} Absolute path to the written report file.
 */
function writeAuditReport(findings, opts = {}) {
  const report = buildReport(findings, opts);
  const outputPath =
    opts.outputFile ||
    path.join(config.reports.outputDir, config.reports.auditReportFile);

  writeJsonFile(outputPath, report);
  return outputPath;
}

/**
 * Read and parse an existing JSON report from disk.
 *
 * @param {string} [filePath] - Defaults to the configured audit report path.
 * @returns {object} Parsed report object.
 * @throws If the file does not exist or is not valid JSON.
 */
function readAuditReport(filePath) {
  const target =
    filePath ||
    path.join(config.reports.outputDir, config.reports.auditReportFile);

  if (!fs.existsSync(target)) {
    throw new Error(`Audit report not found at: ${target}`);
  }
  return JSON.parse(fs.readFileSync(target, "utf8"));
}

module.exports = {
  buildReport,
  writeJsonFile,
  writeAuditReport,
  readAuditReport,
  defaultReportPath: () =>
    path.join(config.reports.outputDir, config.reports.auditReportFile),
};
