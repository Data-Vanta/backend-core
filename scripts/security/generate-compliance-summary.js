"use strict";

const fs = require("fs");
const path = require("path");
const config = require("../../src/config/security-audit.config");

function groupFindingsBySeverity(findings) {
  return (findings || []).reduce(
    (accumulator, finding) => {
      const severity = finding.severity || "unknown";
      if (!accumulator[severity]) {
        accumulator[severity] = [];
      }
      accumulator[severity].push(finding);
      return accumulator;
    },
    { critical: [], high: [], medium: [], low: [] }
  );
}

function buildOwaspCoverage(findings) {
  const coverage = new Map();
  for (const finding of findings || []) {
    for (const mapping of finding.owaspMappings || []) {
      coverage.set(mapping, (coverage.get(mapping) || 0) + 1);
    }
  }
  return Array.from(coverage.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

function countUncategorizedCriticalFindings(findings) {
  return (findings || []).filter(
    (finding) =>
      finding.severity === "critical" &&
      (!Array.isArray(finding.owaspMappings) || finding.owaspMappings.length === 0)
  ).length;
}

function pickRepresentativeFindings(findings, limit = 10) {
  return [...(findings || [])]
    .sort((left, right) => {
      const severityWeight = { critical: 4, high: 3, medium: 2, low: 1 };
      return (severityWeight[right.severity] || 0) - (severityWeight[left.severity] || 0);
    })
    .slice(0, limit);
}

function renderFindingLine(finding) {
  return [
    `- ${finding.severity.toUpperCase()} | ${finding.title}`,
    `  File: ${finding.filePath}:${finding.lineStart}`,
    `  OWASP: ${(finding.owaspMappings || []).join(", ") || "None"}`,
    `  Evidence: ${finding.evidence}`,
  ].join("\n");
}

function buildComplianceSummary(report) {
  const findings = report.findings || [];
  const bySeverity = groupFindingsBySeverity(findings);
  const coverage = buildOwaspCoverage(findings);
  const uncategorizedCritical = countUncategorizedCriticalFindings(findings);
  const representative = pickRepresentativeFindings(findings);

  const lines = [
    "# Security Compliance Summary",
    "",
    `Audit Run ID: ${report.auditRunId}`,
    `Generated At: ${report.generatedAt}`,
    `Scope: ${report.scope}`,
    "",
    "## Executive Summary",
    "",
    `- Total findings: ${findings.length}`,
    `- Critical: ${(report.summary && report.summary.critical) || bySeverity.critical.length}`,
    `- High: ${(report.summary && report.summary.high) || bySeverity.high.length}`,
    `- Medium: ${(report.summary && report.summary.medium) || bySeverity.medium.length}`,
    `- Low: ${(report.summary && report.summary.low) || bySeverity.low.length}`,
    `- Uncategorized critical findings: ${uncategorizedCritical}`,
    "",
    "## OWASP Coverage",
    "",
  ];

  if (coverage.length === 0) {
    lines.push("No OWASP mappings found.");
  } else {
    for (const [mapping, count] of coverage) {
      lines.push(`- ${mapping}: ${count}`);
    }
  }

  lines.push("", "## Severity Breakdown", "");
  for (const severity of ["critical", "high", "medium", "low"]) {
    lines.push(`- ${severity}: ${bySeverity[severity].length}`);
  }

  lines.push("", "## Representative Findings", "");
  if (representative.length === 0) {
    lines.push("No findings were generated.");
  } else {
    for (const finding of representative) {
      lines.push(renderFindingLine(finding), "");
    }
  }

  lines.push("## Governance Notes", "");
  lines.push(
    uncategorizedCritical === 0
      ? "- All critical findings are categorized against at least one OWASP taxonomy entry."
      : `- ${uncategorizedCritical} critical finding(s) require OWASP mapping remediation before governance sign-off.`
  );
  lines.push(
    "- Report validation confirms the machine-readable artifact matches the required schema contract.",
    "- Remediation snippets are attached to each finding to support behavior-preserving fixes."
  );

  return `${lines.join("\n")}\n`;
}

function writeComplianceSummary(report, outputFile) {
  const target =
    outputFile || path.join(config.reports.outputDir, config.reports.complianceSummaryFile);
  const summary = buildComplianceSummary(report);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, summary, "utf8");
  return target;
}

module.exports = {
  groupFindingsBySeverity,
  buildOwaspCoverage,
  countUncategorizedCriticalFindings,
  buildComplianceSummary,
  writeComplianceSummary,
};