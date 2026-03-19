"use strict";

const { createHash } = require("crypto");
const fs = require("fs");
const path = require("path");
const { resolveRemediationDefinition } = require("./rules/remediation-catalog");
const { getNativeControlRecommendation } = require("./rules/native-controls");

function deriveFindingIdentifier(finding) {
  if (finding.id) {
    return finding.id;
  }
  const fingerprint = [
    finding.filePath || "unknown-file",
    finding.lineStart || 0,
    finding.title || "unknown-title",
  ].join(":");
  const digest = createHash("sha1").update(fingerprint).digest("hex").slice(0, 12);
  return `PENDING-${digest}`;
}

function readSourceSnippet(filePath, lineStart, lineEnd) {
  if (!filePath || !fs.existsSync(filePath)) {
    return "";
  }
  const content = fs.readFileSync(filePath, "utf8").split("\n");
  const start = Math.max((lineStart || 1) - 2, 0);
  const end = Math.min((lineEnd || lineStart || 1) + 1, content.length);
  return content.slice(start, end).join("\n");
}

function buildRemediationPatch(finding) {
  const findingId = deriveFindingIdentifier(finding);
  const originalSnippet = readSourceSnippet(
    finding.filePath,
    finding.lineStart,
    finding.lineEnd
  );

  const remediation = resolveRemediationDefinition(finding.title);
  const nativeControl = getNativeControlRecommendation(finding);

  const fixedSnippet = remediation
    ? remediation.template({
        snippet: originalSnippet,
        finding,
        path,
      })
    : originalSnippet;

  const behaviorPreservationNote = remediation
    ? remediation.behaviorPreservationNote
    : "Preserve the existing business behavior by keeping the same route, controller outcome, and data flow while replacing the insecure implementation detail with a validated framework-native control.";

  return {
    id: `PATCH-${findingId}`,
    findingId,
    language: "javascript",
    originalSnippet,
    fixedSnippet: fixedSnippet && fixedSnippet.trim() ? fixedSnippet : originalSnippet,
    behaviorPreservationNote,
    nativeControlUsed:
      remediation && typeof remediation.nativeControlUsed === "boolean"
        ? remediation.nativeControlUsed
        : nativeControl.nativeControlUsed,
    nativeControlRecommendation: nativeControl.recommendation,
    reviewStatus: "draft",
  };
}

function enrichFindingWithRemediation(finding) {
  const patch = buildRemediationPatch(finding);
  return {
    ...finding,
    originalSnippet: patch.originalSnippet,
    fixedSnippet: patch.fixedSnippet,
    behaviorPreservationNote: patch.behaviorPreservationNote,
    nativeControlUsed: patch.nativeControlUsed,
    nativeControlRecommendation: patch.nativeControlRecommendation,
    remediationPatch: patch,
  };
}

function enrichFindingsWithRemediation(findings) {
  return (findings || []).map(enrichFindingWithRemediation);
}

module.exports = {
  readSourceSnippet,
  buildRemediationPatch,
  enrichFindingWithRemediation,
  enrichFindingsWithRemediation,
};