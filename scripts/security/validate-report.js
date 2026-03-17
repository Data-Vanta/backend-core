"use strict";

/**
 * validate-report.js
 *
 * Validates a security-audit-report.json against the constraints defined in
 * contracts/security-audit-report.schema.json (manually mirrors the JSON Schema
 * so no extra runtime dependencies are required).
 *
 * CLI usage:
 *   node scripts/security/validate-report.js [path/to/report.json]
 *
 * Exits with code 0 on success, 1 on validation failure.
 */

const fs = require("fs");
const path = require("path");
const config = require("../../src/config/security-audit.config");
const { runAudit } = require("./run-security-audit");
const { writeComplianceSummary } = require("./generate-compliance-summary");

const VALID_SEVERITIES = new Set(["critical", "high", "medium", "low"]);

const REQUIRED_TOP_LEVEL = ["auditRunId", "scope", "generatedAt", "findings"];

const REQUIRED_FINDING_FIELDS = [
  "id",
  "title",
  "severity",
  "filePath",
  "lineStart",
  "owaspMappings",
  "exploitNarrative",
  "evidence",
  "fixedSnippet",
];

/**
 * Validate a single finding object.
 * @param {object} finding
 * @param {number} index
 * @returns {string[]} Array of error messages, empty if valid.
 */
function validateFinding(finding, index) {
  const errs = [];
  const prefix = `findings[${index}]`;

  for (const field of REQUIRED_FINDING_FIELDS) {
    if (finding[field] === undefined || finding[field] === null) {
      errs.push(`${prefix}.${field} is required`);
    }
  }

  if (finding.id !== undefined && typeof finding.id !== "string") {
    errs.push(`${prefix}.id must be a string`);
  }
  if (finding.title !== undefined && (typeof finding.title !== "string" || !finding.title)) {
    errs.push(`${prefix}.title must be a non-empty string`);
  }
  if (finding.severity !== undefined && !VALID_SEVERITIES.has(finding.severity)) {
    errs.push(`${prefix}.severity must be one of: critical, high, medium, low`);
  }
  if (finding.filePath !== undefined && (typeof finding.filePath !== "string" || !finding.filePath)) {
    errs.push(`${prefix}.filePath must be a non-empty string`);
  }
  if (finding.lineStart !== undefined && (!Number.isInteger(finding.lineStart) || finding.lineStart < 1)) {
    errs.push(`${prefix}.lineStart must be a positive integer`);
  }
  if (finding.lineEnd !== undefined && (!Number.isInteger(finding.lineEnd) || finding.lineEnd < 1)) {
    errs.push(`${prefix}.lineEnd must be a positive integer`);
  }
  if (
    finding.owaspMappings !== undefined &&
    (!Array.isArray(finding.owaspMappings) || finding.owaspMappings.length === 0)
  ) {
    errs.push(`${prefix}.owaspMappings must be a non-empty array`);
  }
  if (finding.exploitNarrative !== undefined && (typeof finding.exploitNarrative !== "string" || !finding.exploitNarrative)) {
    errs.push(`${prefix}.exploitNarrative must be a non-empty string`);
  }
  if (finding.evidence !== undefined && (typeof finding.evidence !== "string" || !finding.evidence)) {
    errs.push(`${prefix}.evidence must be a non-empty string`);
  }
  if (finding.fixedSnippet !== undefined && (typeof finding.fixedSnippet !== "string" || !finding.fixedSnippet)) {
    errs.push(`${prefix}.fixedSnippet must be a non-empty string`);
  }
  if (finding.nativeControlUsed !== undefined && typeof finding.nativeControlUsed !== "boolean") {
    errs.push(`${prefix}.nativeControlUsed must be a boolean`);
  }

  return errs;
}

/**
 * Validate a parsed report object.
 *
 * @param {object} report
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateReport(report) {
  const errors = [];

  if (typeof report !== "object" || report === null || Array.isArray(report)) {
    return { valid: false, errors: ["Report root must be an object"] };
  }

  for (const field of REQUIRED_TOP_LEVEL) {
    if (report[field] === undefined || report[field] === null) {
      errors.push(`Missing required top-level field: ${field}`);
    }
  }

  if (report.auditRunId !== undefined && (typeof report.auditRunId !== "string" || !report.auditRunId)) {
    errors.push("auditRunId must be a non-empty string");
  }

  if (report.scope !== undefined && report.scope !== "full-backend-repository") {
    errors.push(`scope must be "full-backend-repository", got: "${report.scope}"`);
  }

  if (report.generatedAt !== undefined) {
    const d = new Date(report.generatedAt);
    if (isNaN(d.getTime())) {
      errors.push("generatedAt must be a valid ISO 8601 date-time string");
    }
  }

  if (report.findings !== undefined) {
    if (!Array.isArray(report.findings)) {
      errors.push("findings must be an array");
    } else {
      report.findings.forEach((finding, i) => {
        errors.push(...validateFinding(finding, i));
      });
    }
  }

  if (report.summary !== undefined) {
    const { summary } = report;
    for (const key of ["critical", "high", "medium", "low"]) {
      if (summary[key] !== undefined && (!Number.isInteger(summary[key]) || summary[key] < 0)) {
        errors.push(`summary.${key} must be a non-negative integer`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Load and validate the audit report at the given path (defaults to configured path).
 *
 * @param {string} [filePath]
 * @returns {{ valid: boolean, errors: string[], report: object|null }}
 */
function validateReportFile(filePath) {
  const target =
    filePath ||
    path.join(config.reports.outputDir, config.reports.auditReportFile);

  if (!fs.existsSync(target)) {
    return {
      valid: false,
      errors: [`Report file not found: ${target}`],
      report: null,
    };
  }

  let report;
  try {
    report = JSON.parse(fs.readFileSync(target, "utf8"));
  } catch (e) {
    return {
      valid: false,
      errors: [`Failed to parse report JSON: ${e.message}`],
      report: null,
    };
  }

  const result = validateReport(report);
  return { ...result, report: result.valid ? report : null };
}

function runValidationWorkflow(options = {}) {
  const {
    runAuditFirst = false,
    writeSummary = false,
    reportFile,
    auditOptions = {},
  } = options;

  if (runAuditFirst) {
    runAudit(auditOptions);
  }

  const result = validateReportFile(reportFile);
  if (!result.valid) {
    return { ...result, summaryPath: null };
  }

  const summaryPath = writeSummary ? writeComplianceSummary(result.report) : null;
  return { ...result, summaryPath };
}

function parseCliArguments(argv) {
  const args = argv.slice(2);
  let reportFile;
  let runAuditFirst = false;
  let writeSummary = false;

  for (const arg of args) {
    if (arg === "--run-audit") {
      runAuditFirst = true;
      continue;
    }
    if (arg === "--write-summary") {
      writeSummary = true;
      continue;
    }
    if (!arg.startsWith("--") && !reportFile) {
      reportFile = arg;
    }
  }

  return { reportFile, runAuditFirst, writeSummary };
}

// --- CLI entrypoint ---
if (require.main === module) {
  const { reportFile, runAuditFirst, writeSummary } = parseCliArguments(process.argv);
  const result = runValidationWorkflow({
    runAuditFirst,
    writeSummary,
    reportFile,
  });

  if (result.valid) {
    const reportPath =
      reportFile ||
      path.join(config.reports.outputDir, config.reports.auditReportFile);
    console.log(`✓ Report valid: ${reportPath}`);
    console.log(
      `  ${result.report.findings.length} finding(s) | summary:`,
      result.report.summary
    );
    if (result.summaryPath) {
      console.log(`✓ Compliance summary written: ${result.summaryPath}`);
    }
    process.exit(0);
  } else {
    console.error("✗ Report validation failed:");
    result.errors.forEach((e) => console.error(`  - ${e}`));
    process.exit(1);
  }
}

module.exports = {
  validateReport,
  validateReportFile,
  runValidationWorkflow,
  parseCliArguments,
};
