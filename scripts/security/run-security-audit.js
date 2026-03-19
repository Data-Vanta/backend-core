"use strict";

/**
 * run-security-audit.js  (T014 + T015)
 *
 * Audit orchestrator for the full backend scope.
 *
 * - Discovers all .js source files under configured roots (discover-scope.js)
 * - Runs each rule checker over every file
 * - Normalizes raw findings (finding-model.js)
 * - Deduplicates findings by file + line + title
 * - Emits the canonical audit report JSON (report-writer.js)
 *
 * CLI usage:
 *   node scripts/security/run-security-audit.js
 *
 * Exits with code 0 (always writes the report).
 * A non-zero exit is reserved for fatal I/O errors.
 */

const path = require("path");

const { collectSourceFiles } = require("./discover-scope");
const { normalizeFindings } = require("./finding-model");
const { writeAuditReport } = require("./report-writer");
const { enrichFindingsWithRemediation } = require("./build-remediation-patch");

// Rule checkers
const accessControl = require("./rules/check-access-control");
const injection = require("./rules/check-injection");
const cryptoExposure = require("./rules/check-crypto-exposure");
const resourceAndFlow = require("./rules/check-resource-and-flow-abuse");

const RULES = [
  { name: "access-control", checker: accessControl },
  { name: "injection", checker: injection },
  { name: "crypto-exposure", checker: cryptoExposure },
  { name: "resource-and-flow-abuse", checker: resourceAndFlow },
];

// --------------------------------------------------------------------------
// Deduplication
// --------------------------------------------------------------------------

/**
 * Build a stable fingerprint for a raw finding.
 * Two findings with the same file, line, and title are considered duplicates.
 */
function fingerprint(raw) {
  return `${raw.filePath}:${raw.lineStart}:${raw.title}`;
}

/**
 * Remove duplicate raw findings before normalisation.
 * @param {object[]} raws
 * @returns {object[]}
 */
function deduplicate(raws) {
  const seen = new Set();
  return raws.filter((r) => {
    const key = fingerprint(r);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// --------------------------------------------------------------------------
// Core audit runner
// --------------------------------------------------------------------------

/**
 * Run the full security audit.
 *
 * @param {object} [opts]
 * @param {string[]} [opts.roots]       - Override scope roots.
 * @param {string}   [opts.outputFile]  - Override report output path.
 * @param {string}   [opts.auditRunId]  - Stable run ID (for CI reproducibility).
 * @param {boolean}  [opts.verbose]     - Log each file as it is scanned.
 * @returns {{ reportPath: string, findings: object[], summary: object }}
 */
function runAudit(opts = {}) {
  const { roots, outputFile, auditRunId, verbose = false } = opts;

  // 1. Collect source files
  const files = collectSourceFiles(roots);
  if (verbose) {
    console.log(`\n[audit] Scope: ${files.length} files across ${(roots || ["default"]).join(", ")}`);
  }

  // 2. Apply all rule checkers
  const rawFindings = [];
  for (const file of files) {
    for (const { name, checker } of RULES) {
      let results;
      try {
        results = checker.checkFile(file);
      } catch (err) {
        // Rule failures must not abort the audit
        console.error(`[audit] Rule "${name}" failed on ${path.basename(file)}: ${err.message}`);
        results = [];
      }
      if (verbose && results.length > 0) {
        console.log(`  [${name}] ${path.basename(file)} → ${results.length} finding(s)`);
      }
      rawFindings.push(...results);
    }
  }

  // 3. Deduplicate
  const unique = deduplicate(rawFindings);
  if (verbose) {
    console.log(`\n[audit] Raw findings: ${rawFindings.length}, unique: ${unique.length}`);
  }

  // 4. Normalize and validate
  const enriched = enrichFindingsWithRemediation(unique);
  const { findings, errors: normErrors } = normalizeFindings(enriched);
  if (normErrors.length > 0) {
    console.warn(`[audit] ${normErrors.length} finding(s) failed normalization and were dropped:`);
    normErrors.forEach(({ index, errors }) => {
      console.warn(`  index ${index}: ${errors.join("; ")}`);
    });
  }

  // 5. Write report (T015)
  const reportPath = writeAuditReport(findings, { auditRunId, outputFile });

  // 6. Summary
  const summary = findings.reduce(
    (acc, f) => {
      acc[f.severity] = (acc[f.severity] || 0) + 1;
      return acc;
    },
    { critical: 0, high: 0, medium: 0, low: 0 }
  );

  return { reportPath, findings, summary };
}

// --------------------------------------------------------------------------
// CLI entrypoint
// --------------------------------------------------------------------------
if (require.main === module) {
  console.log("========================================");
  console.log("  OWASP Security Audit — Backend Core");
  console.log("========================================\n");

  let result;
  try {
    result = runAudit({ verbose: true });
  } catch (err) {
    console.error("[audit] FATAL:", err.message);
    process.exit(1);
  }

  const { reportPath, summary, findings } = result;

  console.log("\n--- Findings Summary ---");
  console.log(`  Critical : ${summary.critical}`);
  console.log(`  High     : ${summary.high}`);
  console.log(`  Medium   : ${summary.medium}`);
  console.log(`  Low      : ${summary.low}`);
  console.log(`  Total    : ${findings.length}`);
  console.log(`\nReport written to: ${reportPath}`);
  console.log("\n✓ Audit complete.");

  process.exit(0);
}

module.exports = { runAudit, deduplicate };
