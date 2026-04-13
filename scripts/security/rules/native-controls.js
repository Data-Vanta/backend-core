"use strict";

/**
 * Identify whether a remediation should prefer a native framework/platform
 * control and provide the recommendation text used in remediation output.
 */

const NATIVE_CONTROL_RULES = [
  {
    title: "Sensitive authentication route registered without rate limiting",
    recommendation:
      "Use Express middleware such as express-rate-limit or an API gateway throttle policy rather than custom request counters.",
    nativeControlUsed: true,
  },
  {
    title: "File upload configured without MIME type validation",
    recommendation:
      "Use Multer's built-in fileFilter and limits options instead of post-upload validation.",
    nativeControlUsed: true,
  },
  {
    title: "File upload configured without a fileSize limit",
    recommendation:
      "Use Multer's native limits.fileSize option to bound uploads before disk write.",
    nativeControlUsed: true,
  },
  {
    title: "findAll() called without a limit — potential unbounded result set",
    recommendation:
      "Use Sequelize's native limit and offset support to constrain result sets rather than custom in-memory truncation.",
    nativeControlUsed: true,
  },
  {
    title: "Route registered without authentication middleware",
    recommendation:
      "Use existing Express auth middleware (`validateAuth`, `restrictTo`) at the route layer to preserve handler behavior.",
    nativeControlUsed: true,
  },
];

function getNativeControlRecommendation(finding) {
  const matched = NATIVE_CONTROL_RULES.find((rule) => rule.title === finding.title);
  if (matched) {
    return matched;
  }
  return {
    recommendation:
      "Prefer existing framework middleware, ORM parameterization, and platform configuration before introducing new dependencies.",
    nativeControlUsed: false,
  };
}

module.exports = {
  NATIVE_CONTROL_RULES,
  getNativeControlRecommendation,
};