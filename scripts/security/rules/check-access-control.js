"use strict";

/**
 * check-access-control.js
 *
 * Detects Broken Access Control and IDOR vulnerabilities.
 *
 * OWASP Web:  A01:2021 - Broken Access Control
 * OWASP API:  API1:2023 - Broken Object Level Authorization
 *             API5:2023 - Broken Function Level Authorization
 *
 * Each rule function receives the content and path of one source file and
 * returns zero or more raw finding objects for finding-model.js to normalize.
 */

const fs = require("fs");

// --------------------------------------------------------------------------
// Internal helpers
// --------------------------------------------------------------------------

/**
 * Split file content into 1-indexed lines.
 * @param {string} content
 * @returns {string[]}
 */
function lines(content) {
  return content.split("\n");
}

/**
 * Create a base finding skeleton for this checker.
 */
function finding(overrides) {
  return {
    owaspWebCategories: ["A01"],
    owaspApiCategories: ["API1"],
    status: "open",
    ...overrides,
  };
}

// --------------------------------------------------------------------------
// Rule 1 — Route registered without any auth middleware
// --------------------------------------------------------------------------
// Targets *.route.js; detects router.METHOD() calls that have no
// validateAuth / auth / protect / authenticate in the same call chain.
const ROUTE_DEF_RE = /\brouter\.(get|post|put|patch|delete)\s*\(/gi;
const AUTH_MIDDLEWARE_RE = /validateAuth|authenticate|auth\b|protect|isAuth|requireAuth/i;
const GLOBAL_AUTH_USE_RE = /router\.use\s*\([\s\S]{0,120}?\b(validateAuth|authenticate|protect|isAuth|requireAuth)\b[\s\S]{0,120}?\)/i;
const PUBLIC_AUTH_ROUTE_PATHS = [
  "/signup",
  "/signin",
  "/verify-email",
  "/verify-email/:token",
  "/forget-password",
  "/forgot-password",
  "/reset-password",
  "/reset-password/:token",
  "/change-password",
  "/change-password/:token",
];

function isExplicitlyPublicRoute(filePath, routePath) {
  if (!filePath.endsWith("/auth.route.js") && !filePath.endsWith("\\auth.route.js")) {
    return false;
  }
  return PUBLIC_AUTH_ROUTE_PATHS.some((publicPath) => {
    if (routePath === publicPath) return true;
    return routePath && routePath.startsWith(`${publicPath}/`);
  });
}

function lineFromIndex(content, index) {
  return content.slice(0, index).split("\n").length;
}

function extractRouteBlocks(content) {
  const routes = [];
  const routeBlockRe = /router\.(get|post|put|patch|delete)\s*\(([\s\S]*?)\)\s*;/g;
  let match;
  while ((match = routeBlockRe.exec(content)) !== null) {
    const full = match[0];
    const method = match[1].toUpperCase();
    const pathMatch = full.match(/router\.\w+\s*\(\s*['"`]([^'"`]+)['"`]/);
    routes.push({
      method,
      path: pathMatch ? pathMatch[1] : null,
      block: full,
      index: match.index,
    });
  }
  return routes;
}

function checkUnprotectedRoutes(content, filePath) {
  if (!filePath.endsWith(".route.js")) return [];
  const findings = [];
  const hasGlobalAuth = GLOBAL_AUTH_USE_RE.test(content);
  const routes = extractRouteBlocks(content);

  routes.forEach((route) => {
    const hasRouteAuth = AUTH_MIDDLEWARE_RE.test(route.block);
    if (hasRouteAuth) {
      return;
    }

    if (hasGlobalAuth && !isExplicitlyPublicRoute(filePath, route.path)) {
      return;
    }

    if (isExplicitlyPublicRoute(filePath, route.path)) {
      return;
    }

    const line = lineFromIndex(content, route.index);
    findings.push(
      finding({
        title: "Route registered without authentication middleware",
        severity: "high",
        filePath,
        lineStart: line,
        lineEnd: line,
        affectedComponent: `route:${filePath}`,
        owaspApiCategories: ["API1", "API5"],
        exploitNarrative:
          "An unauthenticated attacker can call this endpoint directly and access or mutate protected resources.",
        businessImpact:
          "Data exposure or unauthorized mutation of business objects.",
        evidence:
          "No validateAuth or equivalent middleware is present in route-level or router.use() middleware guards.",
        fixedSnippet:
          "Add validateAuth (and validateRole if needed) before the controller handler:\n  router.METHOD('/path', validateAuth, controller.handler);",
      })
    );
  });

  return findings;
}

// --------------------------------------------------------------------------
// Rule 2 — Object-level ownership check missing in service/controller
// --------------------------------------------------------------------------
// Heuristic: if a service method fetches by `id` from req.params and never
// cross-references req.user, it likely lacks IDOR protection.
const PARAMS_ID_RE = /req\.params\.(id|fileId|userId|teamId|roleId)\b/;
const USER_CHECK_RE = /req\.user|userId|findByIdAndUserId|findByIdAndUser|ownerCheck/;

function checkMissingOwnershipCheck(content, filePath) {
  if (!filePath.endsWith(".controller.js")) return [];
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (PARAMS_ID_RE.test(line) && !USER_CHECK_RE.test(line)) {
      // Check a window around this line for a user check
      const window = src.slice(Math.max(0, idx - 3), idx + 4).join("\n");
      if (!USER_CHECK_RE.test(window)) {
        findings.push(
          finding({
            title: "Object retrieved by ID with no user-ownership verification",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: `controller:${filePath}`,
            owaspApiCategories: ["API1"],
            exploitNarrative:
              "An authenticated attacker can substitute another user's resource ID and access or modify data they do not own.",
            businessImpact:
              "Cross-user data exposure or unauthorized data modification.",
            evidence:
              "req.params resource ID used in a database lookup without verifying req.user ownership.",
            fixedSnippet:
              "Pass userId to the service lookup:\n  const resource = await service.findByIdAndUserId(req.params.id, req.user.id);\n  if (!resource) return response.fail(res, 'Not found or access denied', [], 404);",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 3 — Admin-only actions guarded only by role string comparison
// --------------------------------------------------------------------------
// Catch places where role check is done ad-hoc in controller/service instead
// of through the restrictTo() middleware.
const ADHOC_ROLE_RE = /req\.user\.role\s*[!=]=\s*['"`]Admin['"`]/;

function checkAdHocRoleChecks(content, filePath) {
  if (
    !filePath.endsWith(".controller.js") &&
    !filePath.endsWith(".service.js")
  )
    return [];
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (ADHOC_ROLE_RE.test(line)) {
      findings.push(
        finding({
          title: "Ad-hoc role check in business logic instead of middleware",
          severity: "medium",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: `${filePath}`,
          owaspApiCategories: ["API5"],
          exploitNarrative:
            "Scattered role checks are easy to miss when adding new paths and can be bypassed via indirect invocation.",
          businessImpact:
            "Privilege escalation if the guard is omitted on related endpoints.",
          evidence:
            "req.user.role compared to a hardcoded string inside controller/service logic.",
          fixedSnippet:
            "Centralise the check using restrictTo middleware on the route:\n  router.delete('/:id', validateAuth, restrictTo('Admin'), controller.delete);",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 4 — JWT token taken from query string instead of Authorization header
// --------------------------------------------------------------------------
const QUERY_TOKEN_RE = /req\.query\.(token|jwt|auth|access_token)\b/i;

function checkTokenInQueryString(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (QUERY_TOKEN_RE.test(line)) {
      findings.push(
        finding({
          title: "JWT or auth token read from URL query parameter",
          severity: "medium",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          owaspWebCategories: ["A01", "A07"],
          owaspApiCategories: ["API2"],
          exploitNarrative:
            "Tokens in query strings appear in server logs, referer headers, and browser history, enabling harvesting attacks.",
          businessImpact: "Token leakage leading to session hijacking.",
          evidence: "req.query property used to extract authentication token.",
          fixedSnippet:
            "Read from the Authorization header only:\n  const token = req.headers['authorization']?.replace('Bearer ', '');\n  // or from req.headers['x-auth-token']",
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
 * Run all access control checks on one source file.
 *
 * @param {string} filePath - Absolute path to the file.
 * @returns {object[]} Array of raw finding objects (un-normalized).
 */
function checkFile(filePath) {
  let content;
  try {
    content = fs.readFileSync(filePath, "utf8");
  } catch {
    return [];
  }

  return [
    ...checkUnprotectedRoutes(content, filePath),
    ...checkMissingOwnershipCheck(content, filePath),
    ...checkAdHocRoleChecks(content, filePath),
    ...checkTokenInQueryString(content, filePath),
  ];
}

module.exports = {
  checkFile,
  // Exported for unit testing
  checkUnprotectedRoutes,
  checkMissingOwnershipCheck,
  checkAdHocRoleChecks,
  checkTokenInQueryString,
};
