"use strict";

/**
 * OWASP Web Security Risk Top 10 (2021)
 * Canonical IDs and display names.
 */
const OWASP_WEB_2021 = {
  A01: "A01:2021 - Broken Access Control",
  A02: "A02:2021 - Cryptographic Failures",
  A03: "A03:2021 - Injection",
  A04: "A04:2021 - Insecure Design",
  A05: "A05:2021 - Security Misconfiguration",
  A06: "A06:2021 - Vulnerable and Outdated Components",
  A07: "A07:2021 - Identification and Authentication Failures",
  A08: "A08:2021 - Software and Data Integrity Failures",
  A09: "A09:2021 - Security Logging and Monitoring Failures",
  A10: "A10:2021 - Server-Side Request Forgery (SSRF)",
};

/**
 * OWASP API Security Top 10 (2023)
 * Canonical IDs and display names.
 */
const OWASP_API_2023 = {
  API1: "API1:2023 - Broken Object Level Authorization",
  API2: "API2:2023 - Broken Authentication",
  API3: "API3:2023 - Broken Object Property Level Authorization",
  API4: "API4:2023 - Unrestricted Resource Consumption",
  API5: "API5:2023 - Broken Function Level Authorization",
  API6: "API6:2023 - Unrestricted Access to Sensitive Business Flows",
  API7: "API7:2023 - Server Side Request Forgery",
  API8: "API8:2023 - Security Misconfiguration",
  API9: "API9:2023 - Improper Inventory Management",
  API10: "API10:2023 - Unsafe Consumption of APIs",
};

/**
 * Cross-reference map linking Web Top 10 categories to likely API Top 10 overlaps.
 * Useful for enriching findings that span both taxonomies.
 */
const WEB_TO_API_CROSS_REF = {
  A01: ["API1", "API5"],
  A02: ["API2"],
  A03: ["API10"],
  A04: ["API6"],
  A05: ["API8"],
  A07: ["API2"],
};

const ALL_WEB_IDS = Object.keys(OWASP_WEB_2021);
const ALL_API_IDS = Object.keys(OWASP_API_2023);

/**
 * Resolve a Web Top 10 short ID (e.g. "A01") to its full label string.
 * Returns null if the ID is not recognised.
 * @param {string} shortId
 * @returns {string|null}
 */
function resolveWebCategory(shortId) {
  return OWASP_WEB_2021[shortId] || null;
}

/**
 * Resolve an API Top 10 short ID (e.g. "API1") to its full label string.
 * Returns null if the ID is not recognised.
 * @param {string} shortId
 * @returns {string|null}
 */
function resolveApiCategory(shortId) {
  return OWASP_API_2023[shortId] || null;
}

/**
 * Given an array of Web short IDs, return the full label strings.
 * Filters out any unrecognised IDs.
 * @param {string[]} ids
 * @returns {string[]}
 */
function resolveWebCategories(ids) {
  return (ids || []).map(resolveWebCategory).filter(Boolean);
}

/**
 * Given an array of API short IDs, return the full label strings.
 * Filters out any unrecognised IDs.
 * @param {string[]} ids
 * @returns {string[]}
 */
function resolveApiCategories(ids) {
  return (ids || []).map(resolveApiCategory).filter(Boolean);
}

/**
 * Merge Web and API label strings into a single flat `owaspMappings` array
 * suitable for inclusion in a SecurityFinding / report JSON.
 * @param {string[]} webIds  - short IDs like ["A01", "A07"]
 * @param {string[]} apiIds  - short IDs like ["API1", "API2"]
 * @returns {string[]}
 */
function buildOwaspMappings(webIds, apiIds) {
  return [...resolveWebCategories(webIds), ...resolveApiCategories(apiIds)];
}

/**
 * Validate that at least one mapping source is provided and non-empty.
 * @param {string[]} webIds
 * @param {string[]} apiIds
 * @returns {boolean}
 */
function hasMappings(webIds, apiIds) {
  return (
    (Array.isArray(webIds) && webIds.length > 0) ||
    (Array.isArray(apiIds) && apiIds.length > 0)
  );
}

module.exports = {
  OWASP_WEB_2021,
  OWASP_API_2023,
  WEB_TO_API_CROSS_REF,
  ALL_WEB_IDS,
  ALL_API_IDS,
  resolveWebCategory,
  resolveApiCategory,
  resolveWebCategories,
  resolveApiCategories,
  buildOwaspMappings,
  hasMappings,
};
