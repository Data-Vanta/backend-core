"use strict";

/**
 * check-injection.js
 *
 * Detects injection-risk patterns in the Node.js/Express backend.
 *
 * OWASP Web:  A03:2021 - Injection
 * OWASP API:  API10:2023 - Unsafe Consumption of APIs
 *
 * Rules:
 *   1. Raw user input interpolated into Sequelize raw queries (SQL injection)
 *   2. Template-literal SQL construction (SQL injection)
 *   3. eval() / new Function() with user-controlled data (code injection)
 *   4. child_process exec/execSync with user input (command injection)
 *   5. res.send/res.json returning req.body properties without sanitization (XSS reflection)
 *   6. Missing input validation — routes that have no Joi/validate middleware
 */

const fs = require("fs");

function lines(content) {
  return content.split("\n");
}

function finding(overrides) {
  return {
    owaspWebCategories: ["A03"],
    owaspApiCategories: ["API10"],
    status: "open",
    ...overrides,
  };
}

// --------------------------------------------------------------------------
// Rule 1 — Sequelize raw query with string concatenation / interpolation
// --------------------------------------------------------------------------
// Matches sequelize.query(`...${req.` or sequelize.query("..." + req.
const RAW_QUERY_RE = /sequelize\.query\s*\(\s*[`"'].*\$\{req\.|sequelize\.query\s*\(\s*.*\+\s*req\./s;
const RAW_QUERY_SIMPLE = /sequelize\.query\s*\([^)]*req\.(body|params|query)/;

function checkRawQueries(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (RAW_QUERY_SIMPLE.test(line)) {
      findings.push(
        finding({
          title: "User input interpolated into Sequelize raw SQL query",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "An attacker can inject SQL clauses via user-controlled request fields to bypass filters, dump data, or corrupt records.",
          businessImpact:
            "Full database compromise: data exfiltration, authentication bypass, or destructive writes.",
          evidence:
            "req.body/params/query value found inside sequelize.query() call without parameterization.",
          fixedSnippet:
            "Use parameterized replacements:\n  await sequelize.query('SELECT * FROM users WHERE id = :id', {\n    replacements: { id: req.params.id },\n    type: QueryTypes.SELECT\n  });",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 2 — Template-literal SQL string construction
// --------------------------------------------------------------------------
const SQL_KEYWORDS_RE = /\b(SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)\b/i;
const TEMPLATE_REQ_RE = /`[^`]*\$\{req\.(body|params|query)/;

function checkTemplateSql(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (TEMPLATE_REQ_RE.test(line) && SQL_KEYWORDS_RE.test(line)) {
      findings.push(
        finding({
          title: "SQL string built via template literal with user input",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "Template literals embedding req.* directly into SQL let an attacker inject arbitrary SQL statements.",
          businessImpact: "SQL injection — data breach or data manipulation.",
          evidence:
            "Template literal containing req.body/params/query used in a SQL keyword context.",
          fixedSnippet:
            "Replace with an ORM model method or parameterized query:\n  await Model.findAll({ where: { column: req.params.value } });",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 3 — eval / new Function with request data
// --------------------------------------------------------------------------
const EVAL_RE = /\beval\s*\(|new\s+Function\s*\(/;
const NEARBY_REQ_RE = /req\.(body|params|query)/;

function checkEvalUsage(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (EVAL_RE.test(line)) {
      // Check surrounding context for request data proximity
      const ctx = src.slice(Math.max(0, idx - 2), idx + 3).join("\n");
      const isUserControlled = NEARBY_REQ_RE.test(ctx);
      findings.push(
        finding({
          title: isUserControlled
            ? "eval() called with user-controlled data (code injection)"
            : "eval() or new Function() usage detected (high-risk pattern)",
          severity: isUserControlled ? "critical" : "high",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "eval() with attacker-controlled input allows arbitrary JavaScript execution on the server.",
          businessImpact:
            "Remote code execution, full server compromise.",
          evidence: isUserControlled
            ? "eval() found adjacent to req.body/params/query usage."
            : "eval() or new Function() found; verify whether user input can reach it.",
          fixedSnippet:
            "Remove eval(). Use JSON.parse() for data parsing or a safe expression library.",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 4 — child_process.exec / execSync called with user input
// --------------------------------------------------------------------------
const EXEC_RE = /\b(exec|execSync|spawn|spawnSync)\s*\(/;
const EXEC_USER_RE = /\b(exec|execSync|spawn|spawnSync)\s*\([^)]*req\.(body|params|query)/;

function checkCommandInjection(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (EXEC_USER_RE.test(line)) {
      findings.push(
        finding({
          title: "child_process exec called with user-controlled input (command injection)",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "Passing unsanitized req.* values to exec/spawn allows an attacker to inject shell metacharacters and run arbitrary OS commands.",
          businessImpact:
            "Full host compromise, data exfiltration, pivot to internal network.",
          evidence:
            "req.body/params/query value found inside exec/execSync/spawn call.",
          fixedSnippet:
            "Use spawn with an argument array (never shell: true) and validate input with an allowlist:\n  const { spawn } = require('child_process');\n  spawn('tool', [allowedArg], { shell: false });",
        })
      );
    } else if (EXEC_RE.test(line) && /shell:\s*true/.test(line)) {
      findings.push(
        finding({
          title: "child_process spawn called with shell: true",
          severity: "high",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "shell: true passes the command through /bin/sh, enabling injection if any argument is even partially user-controlled.",
          businessImpact:
            "Potential OS command injection.",
          evidence: "spawn() or exec() with shell: true detected in source.",
          fixedSnippet:
            "Set shell: false (the default) and pass arguments as an array:\n  spawn('tool', [arg1, arg2], { shell: false });",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 5 — res.send / res.json reflecting raw user input (XSS)
// --------------------------------------------------------------------------
// Targets cases where req.body properties are sent back directly in the
// response without sanitization (reflected response XSS over JSON is low risk
// for APIs but signals missing output encoding discipline).
const REFLECT_RE = /res\.(send|json)\s*\([^)]*req\.(body|params|query)/;

function checkReflectedInput(content, filePath) {
  if (
    !filePath.endsWith(".controller.js") &&
    !filePath.endsWith(".route.js")
  )
    return [];
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (REFLECT_RE.test(line)) {
      findings.push(
        finding({
          title: "Raw user input reflected directly in HTTP response",
          severity: "medium",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "Reflecting unsanitized input enables stored or reflected injection payloads to reach downstream consumers.",
          businessImpact:
            "Potential XSS in browser clients consuming this API or stored injection.",
          evidence:
            "req.body/params/query value passed directly into res.send() or res.json().",
          fixedSnippet:
            "Return only validated, schema-projected data; never echo raw input:\n  return response.success(res, 'OK', { id: createdEntity.id });",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 6 — Route with no validation middleware (missing Joi guard)
// --------------------------------------------------------------------------
const VALIDATE_MW_RE = /validate\b|validateBody|validateQuery|validateParams|joiValidate/i;
const FILE_UPLOAD_GUARD_RE = /upload|fileUpload|uploadMiddleware|multer/i;
const GLOBAL_VALIDATE_USE_RE = /router\.use\s*\([\s\S]{0,120}?\bvalidate\s*\(/i;

function lineFromIndex(content, index) {
  return content.slice(0, index).split("\n").length;
}

function extractMutatingRouteBlocks(content) {
  const routes = [];
  const routeBlockRe = /router\.(post|put|patch)\s*\(([\s\S]*?)\)\s*;/g;
  let match;
  while ((match = routeBlockRe.exec(content)) !== null) {
    const full = match[0];
    const pathMatch = full.match(/router\.\w+\s*\(\s*['"`]([^'"`]+)['"`]/);
    routes.push({
      block: full,
      path: pathMatch ? pathMatch[1] : null,
      index: match.index,
    });
  }
  return routes;
}

function checkMissingValidationMiddleware(content, filePath) {
  if (!filePath.endsWith(".route.js")) return [];
  const findings = [];
  const mutatingRoutes = extractMutatingRouteBlocks(content);
  const hasGlobalValidate = GLOBAL_VALIDATE_USE_RE.test(content);

  if (mutatingRoutes.length === 0) {
    return findings;
  }

  for (const route of mutatingRoutes) {
    const hasValidation = VALIDATE_MW_RE.test(route.block) || hasGlobalValidate;
    const hasUploadGuard = FILE_UPLOAD_GUARD_RE.test(route.block);

    if (hasValidation || hasUploadGuard) {
      continue;
    }

    const line = lineFromIndex(content, route.index);
    findings.push(
      finding({
        title: "No input validation middleware registered in route file",
        severity: "medium",
        filePath,
        lineStart: line,
        lineEnd: line,
        affectedComponent: `route:${filePath}`,
        owaspWebCategories: ["A03"],
        owaspApiCategories: [],
        exploitNarrative:
          "Without boundary validation, attackers can send unexpected types, oversized payloads, or missing fields that cause downstream errors or logic bypasses.",
        businessImpact:
          "Unvalidated input can cause data corruption or unexpected application state.",
        evidence:
          "A mutating route (POST/PUT/PATCH) is registered without validate/Joi middleware or equivalent request guard.",
        fixedSnippet:
          "Import and wire the schema validation middleware:\n  const { validate } = require('../../middlewares/validate');\n  const schema = require('./route.validation');\n  router.post('/', validateAuth, validate(schema.create), controller.create);",
      })
    );
  }

  return findings;
}

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------

/**
 * Run all injection checks on one source file.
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
    ...checkRawQueries(content, filePath),
    ...checkTemplateSql(content, filePath),
    ...checkEvalUsage(content, filePath),
    ...checkCommandInjection(content, filePath),
    ...checkReflectedInput(content, filePath),
    ...checkMissingValidationMiddleware(content, filePath),
  ];
}

module.exports = {
  checkFile,
  checkRawQueries,
  checkTemplateSql,
  checkEvalUsage,
  checkCommandInjection,
  checkReflectedInput,
  checkMissingValidationMiddleware,
};
