"use strict";

/**
 * check-resource-and-flow-abuse.js
 *
 * Detects unrestricted resource consumption and sensitive business-flow abuse.
 *
 * OWASP Web:  A04:2021 - Insecure Design
 *             A05:2021 - Security Misconfiguration
 *             A10:2021 - Server-Side Request Forgery (SSRF)
 * OWASP API:  API4:2023 - Unrestricted Resource Consumption
 *             API6:2023 - Unrestricted Access to Sensitive Business Flows
 *             API7:2023 - Server Side Request Forgery
 *
 * Rules:
 *   1. File upload with no MIME type validation (unrestricted upload)
 *   2. File upload with no size limit configured
 *   3. Missing rate-limit middleware on auth / sensitive routes
 *   4. URL fetching with user-controlled target (SSRF)
 *   5. Unauthenticated access to sensitive business-flow endpoints
 *      (mass operations: bulk delete, export, email-to-many)
 *   6. Missing pagination / limit on list endpoints (resource exhaustion)
 *   7. Error responses leaking stack traces or SQL details
 */

const fs = require("fs");

function lines(content) {
  return content.split("\n");
}

function finding(overrides) {
  return {
    owaspWebCategories: ["A04"],
    owaspApiCategories: ["API4"],
    status: "open",
    ...overrides,
  };
}

// --------------------------------------------------------------------------
// Rule 1 — File upload without MIME-type filtering
// --------------------------------------------------------------------------
const MULTER_STORAGE_RE = /multer\s*\(\s*\{/;
const MIMETYPE_FILTER_RE = /mimetype|fileFilter|allowedMimeTypes/i;

function checkUploadWithoutMimeFilter(content, filePath) {
  const src = lines(content);
  const findings = [];

  if (!MULTER_STORAGE_RE.test(content)) return findings;

  src.forEach((line, idx) => {
    if (MULTER_STORAGE_RE.test(line)) {
      // Look ahead for fileFilter in the same multer config block (~15 lines)
      const block = src.slice(idx, idx + 15).join("\n");
      if (!MIMETYPE_FILTER_RE.test(block)) {
        findings.push(
          finding({
            title: "File upload configured without MIME type validation",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A04"],
            owaspApiCategories: ["API4"],
            exploitNarrative:
              "Without a fileFilter, an attacker can upload web shells (.php, .js server files) or oversized binaries that consume disk and trigger backend errors.",
            businessImpact:
              "Remote code execution via malicious upload, denial of service.",
            evidence:
              "multer() called with no fileFilter / mimetypes allowlist in the visible config block.",
            fixedSnippet:
              "Add a fileFilter that validates MIME type against an allowlist:\n  const fileFilter = (req, file, cb) => {\n    const allowed = ['text/csv', 'application/json'];\n    cb(null, allowed.includes(file.mimetype));\n  };\n  multer({ storage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter });",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 2 — File upload without a size limit
// --------------------------------------------------------------------------
const SIZE_LIMIT_RE = /limits\s*:\s*\{[^}]*fileSize/;

function checkUploadWithoutSizeLimit(content, filePath) {
  if (!MULTER_STORAGE_RE.test(content)) return [];

  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (MULTER_STORAGE_RE.test(line)) {
      const block = src.slice(idx, idx + 15).join("\n");
      if (!SIZE_LIMIT_RE.test(block)) {
        findings.push(
          finding({
            title: "File upload configured without a fileSize limit",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A04"],
            owaspApiCategories: ["API4"],
            exploitNarrative:
              "An attacker can upload arbitrarily large files to exhaust disk space and cause an out-of-disk denial of service.",
            businessImpact:
              "Server disk exhaustion, OOM conditions, service unavailability.",
            evidence:
              "multer() configured without limits.fileSize in the visible config block.",
            fixedSnippet:
              "Set an explicit fileSize limit:\n  multer({ storage, limits: { fileSize: 10 * 1024 * 1024 } });  // 10 MB max",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 3 — Auth / password-reset routes without rate limiting
// --------------------------------------------------------------------------
const RATE_LIMIT_RE = /rateLimit|rate-limit|express-rate-limit|rateLimiter|throttle/i;
const SENSITIVE_ROUTE_RE = /\/(signin|login|signup|register|forgot-password|reset-password|verify-email|otp)\b/i;

function checkMissingRateLimit(content, filePath) {
  if (!filePath.endsWith(".route.js")) return [];

  const hasSensitivePaths = SENSITIVE_ROUTE_RE.test(content);
  if (!hasSensitivePaths) return [];

  if (RATE_LIMIT_RE.test(content)) return [];

  const src = lines(content);
  const lineNum =
    src.findIndex((l) => SENSITIVE_ROUTE_RE.test(l)) + 1;

  return [
    finding({
      title: "Sensitive authentication route registered without rate limiting",
      severity: "high",
      filePath,
      lineStart: lineNum,
      lineEnd: lineNum,
      affectedComponent: `route:${filePath}`,
      owaspWebCategories: ["A07"],
      owaspApiCategories: ["API4"],
      exploitNarrative:
        "Without rate limiting, an attacker can issue unlimited credential-stuffing or password-reset requests with no throttle.",
      businessImpact:
        "Account takeover via brute-force, resource exhaustion, email-flood abuse.",
      evidence:
        "Route file includes an auth-related path but has no rateLimit / express-rate-limit reference.",
      fixedSnippet:
        "Apply express-rate-limit to sensitive routes:\n  const rateLimit = require('express-rate-limit');\n  const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });\n  router.post('/signin', limiter, authController.signin);",
    }),
  ];
}

// --------------------------------------------------------------------------
// Rule 4 — SSRF: URL fetch with user-controlled input
// --------------------------------------------------------------------------
const HTTP_FETCH_RE = /\b(fetch|axios\.get|axios\.post|http\.get|https\.get|request\.get)\s*\(/i;
const USER_URL_RE = /req\.(body|params|query)\.\w+/;

function checkSsrf(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (HTTP_FETCH_RE.test(line)) {
      const ctx = src.slice(Math.max(0, idx - 3), idx + 3).join("\n");
      if (USER_URL_RE.test(ctx)) {
        findings.push(
          finding({
            title: "Outbound HTTP request to a user-controlled URL (potential SSRF)",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A10"],
            owaspApiCategories: ["API7"],
            exploitNarrative:
              "An attacker can supply an internal IP (e.g., 169.254.x.x or 10.x.x.x) as the URL target to probe internal services or cloud metadata endpoints.",
            businessImpact:
              "Internal service discovery, cloud credential theft via metadata endpoint.",
            evidence:
              "HTTP request function called adjacent to req.body/params/query value used as the URL.",
            fixedSnippet:
              "Validate the URL against an allowlist of permitted domains/IPs:\n  const url = new URL(req.body.webhookUrl);\n  if (!ALLOWED_HOSTS.includes(url.hostname)) throw { statusCode: 400, message: 'URL not permitted' };",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 5 — Sensitive bulk/export operations reachable without auth
// --------------------------------------------------------------------------
const BULK_OP_RE = /\b(bulkCreate|bulkDelete|deleteAll|destroyAll|exportAll|sendAll|notifyAll|broadcast)\b/i;
const AUTH_CHECK_NEARBY_RE = /validateAuth|req\.user|restrict/i;

function checkUnauthenticatedBulkOps(content, filePath) {
  if (!filePath.endsWith(".route.js") && !filePath.endsWith(".controller.js")) {
    return [];
  }

  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (BULK_OP_RE.test(line)) {
      const ctx = src.slice(Math.max(0, idx - 15), idx + 2).join("\n");
      if (!AUTH_CHECK_NEARBY_RE.test(ctx)) {
        findings.push(
          finding({
            title: "Mass/bulk operation performed without visible authentication check",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A01", "A04"],
            owaspApiCategories: ["API6"],
            exploitNarrative:
              "An unauthenticated caller can trigger bulk operations (mass delete, broadcast notifications) at will, abusing business flows.",
            businessImpact:
              "Data mass destruction, notification spam, resource exhaustion.",
            evidence:
              "Bulk operation method called with no auth middleware or req.user guard in the surrounding context.",
            fixedSnippet:
              "Guard bulk endpoints with authentication and role restriction:\n  router.post('/bulk-delete', validateAuth, restrictTo('Admin'), controller.bulkDelete);",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 6 — List endpoints with no pagination / limit guard
// --------------------------------------------------------------------------
const FIND_ALL_RE = /\bfindAll\s*\(\s*\{/;
const PAGINATION_RE = /limit\s*:|offset\s*:|\blimit\s*,|\boffset\s*,|\blimit\s*\}|\boffset\s*\}|page\s*:|perPage\s*:/i;

function checkMissingPagination(content, filePath) {
  if (
    !filePath.endsWith(".repository.js") &&
    !filePath.endsWith(".service.js")
  )
    return [];

  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (FIND_ALL_RE.test(line)) {
      const block = src.slice(idx, idx + 8).join("\n");
      if (!PAGINATION_RE.test(block)) {
        findings.push(
          finding({
            title: "findAll() called without a limit — potential unbounded result set",
            severity: "medium",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A04"],
            owaspApiCategories: ["API4"],
            exploitNarrative:
              "An authenticated attacker can trigger mass data fetches that exhaust DB memory and slow or crash the service.",
            businessImpact:
              "Denial of service, excessive DB load, unbounded data exposure.",
            evidence: "Sequelize findAll() called without limit/offset/page options.",
            fixedSnippet:
              "Apply pagination parameters:\n  const limit = Math.min(parseInt(req.query.limit) || 20, 100);\n  const offset = parseInt(req.query.offset) || 0;\n  Model.findAll({ where: {}, limit, offset, order: [['createdAt', 'DESC']] });",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 7 — Error handler leaking stack traces in responses
// --------------------------------------------------------------------------
const STACK_TRACE_RESPONSE_RE = /res\.(json|send)\s*\([^)]*(?:err\.stack|error\.stack|stack\s*:)/;

function checkStackTraceLeakage(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (STACK_TRACE_RESPONSE_RE.test(line)) {
      findings.push(
        finding({
          title: "Stack trace or internal error detail returned in HTTP response",
          severity: "medium",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          owaspWebCategories: ["A05"],
          owaspApiCategories: [],
          exploitNarrative:
            "Stack traces reveal source paths, dependency versions, and internal logic, enabling targeted exploitation.",
          businessImpact:
            "Attacker reconnaissance; easier identification of vulnerable libraries.",
          evidence:
            "err.stack or error.stack serialized into the HTTP response body.",
          fixedSnippet:
            "Log the stack internally and return a generic message:\n  console.error(err);\n  return response.fail(res, 'An unexpected error occurred.', [], 500);",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------

/**
 * Run all resource-consumption and flow-abuse checks on one source file.
 * @param {string} filePath
 * @returns {object[]}
 */
function checkFile(filePath) {
  let content;
  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch {
    return [];
  }

  return [
    ...checkUploadWithoutMimeFilter(content, filePath),
    ...checkUploadWithoutSizeLimit(content, filePath),
    ...checkMissingRateLimit(content, filePath),
    ...checkSsrf(content, filePath),
    ...checkUnauthenticatedBulkOps(content, filePath),
    ...checkMissingPagination(content, filePath),
    ...checkStackTraceLeakage(content, filePath),
  ];
}

module.exports = {
  checkFile,
  checkUploadWithoutMimeFilter,
  checkUploadWithoutSizeLimit,
  checkMissingRateLimit,
  checkSsrf,
  checkUnauthenticatedBulkOps,
  checkMissingPagination,
  checkStackTraceLeakage,
};
