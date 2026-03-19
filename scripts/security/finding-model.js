"use strict";

const { randomUUID } = require("crypto");
const { buildOwaspMappings, hasMappings } = require("./owasp-mappings");

/**
 * Valid severity levels (ordered highest → lowest).
 */
const SEVERITIES = ["critical", "high", "medium", "low"];

/**
 * Valid finding statuses and their allowed transitions.
 */
const STATUSES = ["open", "accepted-risk", "remediated", "verified"];
const STATUS_TRANSITIONS = {
  open: ["remediated", "accepted-risk"],
  remediated: ["verified"],
  "accepted-risk": [],
  verified: [],
};

/**
 * Normalise and validate a raw finding input object into the canonical
 * SecurityFinding shape defined in data-model.md.
 *
 * Required inputs:
 *   title, severity, filePath, lineStart, evidence
 *   At least one of: owaspWebCategories | owaspApiCategories
 *
 * Optional but strongly recommended:
 *   lineEnd, affectedComponent, exploitNarrative, businessImpact
 *   fixedSnippet, behaviorPreservationNote, nativeControlUsed
 *
 * @param {object} raw - Raw finding data from a rule checker.
 * @returns {{ ok: true, finding: object }|{ ok: false, errors: string[] }}
 */
function normalizeFinding(raw) {
  const errors = [];

  // --- Required string fields ---
  if (!raw.title || typeof raw.title !== "string" || !raw.title.trim()) {
    errors.push("title is required and must be a non-empty string");
  }
  if (!raw.filePath || typeof raw.filePath !== "string" || !raw.filePath.trim()) {
    errors.push("filePath is required and must be a non-empty string");
  }
  if (!raw.evidence || typeof raw.evidence !== "string" || !raw.evidence.trim()) {
    errors.push("evidence is required and must be a non-empty string");
  }
  if (
    raw.fixedSnippet !== undefined &&
    (typeof raw.fixedSnippet !== "string" || !raw.fixedSnippet.trim())
  ) {
    errors.push("fixedSnippet must be a non-empty string when provided");
  }
  if (
    raw.behaviorPreservationNote !== undefined &&
    typeof raw.behaviorPreservationNote !== "string"
  ) {
    errors.push("behaviorPreservationNote must be a string when provided");
  }

  // --- Severity ---
  if (!raw.severity || !SEVERITIES.includes(raw.severity)) {
    errors.push(`severity must be one of: ${SEVERITIES.join(", ")}`);
  }

  // --- lineStart ---
  const lineStart = parseInt(raw.lineStart, 10);
  if (!Number.isInteger(lineStart) || lineStart < 1) {
    errors.push("lineStart must be a positive integer");
  }

  // --- OWASP mappings ---
  if (!hasMappings(raw.owaspWebCategories, raw.owaspApiCategories)) {
    errors.push("at least one OWASP mapping (owaspWebCategories or owaspApiCategories) is required");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const lineEnd =
    raw.lineEnd && parseInt(raw.lineEnd, 10) >= lineStart
      ? parseInt(raw.lineEnd, 10)
      : lineStart;

  const owaspMappings = buildOwaspMappings(
    raw.owaspWebCategories || [],
    raw.owaspApiCategories || []
  );

  const now = new Date().toISOString();
  const findingId = raw.id || `FINDING-${randomUUID()}`;
  const remediationPatch = raw.remediationPatch
    ? {
        ...raw.remediationPatch,
        id: `PATCH-${findingId}`,
        findingId,
      }
    : null;

  const finding = {
    id: findingId,
    title: raw.title.trim(),
    severity: raw.severity,
    owaspWebCategories: raw.owaspWebCategories || [],
    owaspApiCategories: raw.owaspApiCategories || [],
    owaspMappings,
    filePath: raw.filePath.trim(),
    lineStart,
    lineEnd,
    affectedComponent: raw.affectedComponent || null,
    exploitNarrative: raw.exploitNarrative || "",
    businessImpact: raw.businessImpact || "",
    evidence: raw.evidence.trim(),
    fixedSnippet: raw.fixedSnippet || "",
    behaviorPreservationNote: raw.behaviorPreservationNote || "",
    nativeControlUsed:
      typeof raw.nativeControlUsed === "boolean" ? raw.nativeControlUsed : false,
    originalSnippet: raw.originalSnippet || "",
    nativeControlRecommendation: raw.nativeControlRecommendation || "",
    remediationPatch,
    status: raw.status && STATUSES.includes(raw.status) ? raw.status : "open",
    createdAt: raw.createdAt || now,
    updatedAt: now,
  };

  return { ok: true, finding };
}

/**
 * Normalise an array of raw findings, returning the list of valid findings
 * and aggregated validation errors.
 *
 * @param {object[]} rawList
 * @returns {{ findings: object[], errors: { index: number, errors: string[] }[] }}
 */
function normalizeFindings(rawList) {
  const findings = [];
  const errors = [];

  (rawList || []).forEach((raw, index) => {
    const result = normalizeFinding(raw);
    if (result.ok) {
      findings.push(result.finding);
    } else {
      errors.push({ index, errors: result.errors });
    }
  });

  return { findings, errors };
}

/**
 * Compute a summary count object from a list of normalised findings.
 * @param {object[]} findings
 * @returns {{ critical: number, high: number, medium: number, low: number }}
 */
function buildSummary(findings) {
  const summary = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) {
    if (f.severity in summary) {
      summary[f.severity] += 1;
    }
  }
  return summary;
}

/**
 * Check whether a status transition is valid.
 * @param {string} fromStatus
 * @param {string} toStatus
 * @returns {boolean}
 */
function isValidTransition(fromStatus, toStatus) {
  return (STATUS_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

module.exports = {
  SEVERITIES,
  STATUSES,
  STATUS_TRANSITIONS,
  normalizeFinding,
  normalizeFindings,
  buildSummary,
  isValidTransition,
};
