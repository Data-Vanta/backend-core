"use strict";

/**
 * Remediation catalog keyed by finding title.
 *
 * Each entry describes how to build a safer replacement snippet while keeping
 * the original business behavior intact.
 */

const CATALOG = {
  "Route registered without authentication middleware": {
    template: ({ snippet }) => {
      const routeLine = firstNonEmptyLine(snippet) || "router.get('/path', controller.handler);";
      return routeLine.replace(/controller\./, "validateAuth, controller.");
    },
    behaviorPreservationNote:
      "The endpoint path and controller stay unchanged; only an authentication gate is inserted before handler execution.",
    nativeControlUsed: true,
  },

  "Object retrieved by ID with no user-ownership verification": {
    template: ({ snippet }) => {
      const subject = extractLookupSubject(snippet) || "resource";
      return [
        `const ${subject} = await service.findByIdAndUserId(req.params.id, req.user.id);`,
        `if (!${subject}) {`,
        "  return response.fail(res, 'Not found or access denied', [], 404);",
        "}",
      ].join("\n");
    },
    behaviorPreservationNote:
      "The same resource lookup still occurs, but it is scoped to the authenticated user so only authorized records are returned.",
    nativeControlUsed: true,
  },

  "Ad-hoc role check in business logic instead of middleware": {
    template: ({ snippet }) => {
      const routeLine = firstNonEmptyLine(snippet) || "router.delete('/:id', controller.remove);";
      return routeLine.replace(/controller\./, "validateAuth, restrictTo('Admin'), controller.");
    },
    behaviorPreservationNote:
      "Authorization remains enforced for the same operation, but the guard moves to route middleware so every code path is consistently protected.",
    nativeControlUsed: true,
  },

  "JWT or auth token read from URL query parameter": {
    template: () => [
      "const authHeader = req.headers['authorization'];",
      "const token = authHeader?.startsWith('Bearer ')",
      "  ? authHeader.slice('Bearer '.length)",
      "  : req.headers['x-auth-token'];",
    ].join("\n"),
    behaviorPreservationNote:
      "The request still accepts the same JWT, but it is read from headers instead of URLs so tokens no longer leak through logs, referrers, or browser history.",
    nativeControlUsed: true,
  },

  "User input interpolated into Sequelize raw SQL query": {
    template: ({ snippet }) => buildParameterizedQueryPatch(snippet),
    behaviorPreservationNote:
      "The query intent stays the same, but user input is bound through Sequelize replacements instead of string interpolation.",
    nativeControlUsed: true,
  },

  "SQL string built via template literal with user input": {
    template: ({ snippet }) => buildParameterizedQueryPatch(snippet),
    behaviorPreservationNote:
      "The same SQL operation is executed, but variables are parameterized so attacker input cannot change the query structure.",
    nativeControlUsed: true,
  },

  "eval() called with user-controlled data (code injection)": {
    template: () => [
      "const parsedValue = JSON.parse(req.body.payload);",
      "// continue processing parsedValue without dynamic code execution",
    ].join("\n"),
    behaviorPreservationNote:
      "The payload is still parsed and processed, but dynamic code execution is replaced with structured data parsing.",
    nativeControlUsed: true,
  },

  "eval() or new Function() usage detected (high-risk pattern)": {
    template: ({ snippet }) => snippet,
    behaviorPreservationNote:
      "Preserve existing logic by replacing dynamic execution with an explicit allowlisted mapping or structured parser matching the current supported operations.",
    nativeControlUsed: true,
  },

  "child_process exec called with user-controlled input (command injection)": {
    template: () => [
      "const { spawn } = require('child_process');",
      "const args = [validatedArg];",
      "spawn('tool-name', args, { shell: false });",
    ].join("\n"),
    behaviorPreservationNote:
      "The same external tool can still be executed, but arguments are passed as a validated array with shell expansion disabled.",
    nativeControlUsed: true,
  },

  "child_process spawn called with shell: true": {
    template: () => "spawn('tool-name', [validatedArg], { shell: false });",
    behaviorPreservationNote:
      "The process invocation remains the same while removing shell parsing to prevent metacharacter injection.",
    nativeControlUsed: true,
  },

  "Raw user input reflected directly in HTTP response": {
    template: () => [
      "const responseBody = {",
      "  id: entity.id,",
      "  status: entity.status,",
      "};",
      "return response.success(res, 'Success', responseBody);",
    ].join("\n"),
    behaviorPreservationNote:
      "The API still returns the business-relevant result, but only validated fields are projected into the response body.",
    nativeControlUsed: true,
  },

  "No input validation middleware registered in route file": {
    template: () => [
      "const { validate } = require('../../middlewares/validate');",
      "const validation = require('./resource.validation');",
      "router.post('/', validateAuth, validate(validation.create), controller.create);",
    ].join("\n"),
    behaviorPreservationNote:
      "The same endpoint and handler remain in place; validation only rejects malformed requests before business logic executes.",
    nativeControlUsed: true,
  },

  "Hardcoded credential or secret value in source code": {
    template: ({ snippet }) => replaceLiteralWithEnv(snippet, "SECRET_VALUE"),
    behaviorPreservationNote:
      "The application still reads the same secret at runtime, but it is loaded from environment configuration instead of source control.",
    nativeControlUsed: true,
  },

  "JWT signed with hardcoded secret string": {
    template: ({ snippet }) => replaceJwtSecret(snippet),
    behaviorPreservationNote:
      "JWT signing behavior stays the same while moving the secret source to `process.env.JWT_SECRET`.",
    nativeControlUsed: true,
  },

  "JWT created without expiry (expiresIn missing)": {
    template: ({ snippet }) => addJwtExpiry(snippet),
    behaviorPreservationNote:
      "Tokens are still issued with the same claims, but now expire on a controlled schedule to limit replay windows.",
    nativeControlUsed: true,
  },

  "Password compared using equality operator instead of bcrypt": {
    template: () => [
      "const isMatch = await bcryptUtil.comparePassword(password, user.password);",
      "if (!isMatch) {",
      "  throw { statusCode: 401, message: 'Invalid credentials' };",
      "}",
    ].join("\n"),
    behaviorPreservationNote:
      "Login success and failure behavior remains identical, but password comparison is delegated to bcrypt so hashes are verified safely.",
    nativeControlUsed: true,
  },

  "User object may be returned in response without excluding sensitive fields": {
    template: () => [
      "const safeUser = { ...user, password: undefined, resetToken: undefined };",
      "return response.success(res, 'Success', safeUser);",
    ].join("\n"),
    behaviorPreservationNote:
      "The API still returns the user payload expected by clients, but sensitive authentication fields are stripped before serialization.",
    nativeControlUsed: true,
  },

  "Weak hashing algorithm (MD5 or SHA1) used": {
    template: () => "const digest = crypto.createHash('sha256').update(data).digest('hex');",
    behaviorPreservationNote:
      "The same integrity-style hashing flow is preserved while upgrading the digest algorithm to a modern standard.",
    nativeControlUsed: true,
  },

  "JWT_SECRET used without startup existence check": {
    template: () => [
      "if (!process.env.JWT_SECRET) {",
      "  throw new Error('FATAL: JWT_SECRET env var is not set');",
      "}",
    ].join("\n"),
    behaviorPreservationNote:
      "The service still uses the same signing secret, but startup now fails fast instead of silently issuing forgeable tokens.",
    nativeControlUsed: true,
  },

  "File upload configured without MIME type validation": {
    template: () => [
      "const fileFilter = (req, file, cb) => {",
      "  const allowedMimeTypes = ['text/csv', 'application/json'];",
      "  cb(null, allowedMimeTypes.includes(file.mimetype));",
      "};",
      "const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter });",
    ].join("\n"),
    behaviorPreservationNote:
      "Uploads still work for supported file types, but unexpected content types are rejected before the file is stored.",
    nativeControlUsed: true,
  },

  "File upload configured without a fileSize limit": {
    template: () => "const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter });",
    behaviorPreservationNote:
      "The same upload flow remains available, but a bounded file size prevents resource exhaustion without changing successful small uploads.",
    nativeControlUsed: true,
  },

  "Sensitive authentication route registered without rate limiting": {
    template: () => [
      "const rateLimit = require('express-rate-limit');",
      "const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10 });",
      "router.post('/signin', authLimiter, authController.signin);",
    ].join("\n"),
    behaviorPreservationNote:
      "The route still accepts legitimate authentication traffic, but repeated automated attempts are throttled using Express middleware.",
    nativeControlUsed: true,
  },

  "Outbound HTTP request to a user-controlled URL (potential SSRF)": {
    template: () => [
      "const targetUrl = new URL(req.body.targetUrl);",
      "if (!ALLOWED_HOSTS.includes(targetUrl.hostname)) {",
      "  throw { statusCode: 400, message: 'URL not permitted' };",
      "}",
      "await axios.get(targetUrl.toString());",
    ].join("\n"),
    behaviorPreservationNote:
      "The external request behavior is preserved for approved hosts, while attacker-controlled internal targets are rejected before the call is made.",
    nativeControlUsed: true,
  },

  "Mass/bulk operation performed without visible authentication check": {
    template: () => "router.post('/bulk-action', validateAuth, restrictTo('Admin'), controller.bulkAction);",
    behaviorPreservationNote:
      "The same bulk capability remains available to authorized operators, but anonymous or low-privilege callers can no longer trigger it.",
    nativeControlUsed: true,
  },

  "findAll() called without a limit — potential unbounded result set": {
    template: () => [
      "const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);",
      "const offset = parseInt(req.query.offset, 10) || 0;",
      "return await Model.findAll({ where: {}, limit, offset, order: [['createdAt', 'DESC']] });",
    ].join("\n"),
    behaviorPreservationNote:
      "Listing behavior remains the same for normal callers, but responses are paginated so single requests cannot exhaust memory or database capacity.",
    nativeControlUsed: true,
  },

  "Stack trace or internal error detail returned in HTTP response": {
    template: () => [
      "console.error(error);",
      "return response.fail(res, 'An unexpected error occurred.', [], 500);",
    ].join("\n"),
    behaviorPreservationNote:
      "The same failure path is preserved for clients, but internal diagnostics remain in server logs instead of being exposed in responses.",
    nativeControlUsed: true,
  },
};

function firstNonEmptyLine(snippet) {
  return (snippet || "").split("\n").find((line) => line.trim()) || "";
}

function extractLookupSubject(snippet) {
  const match = (snippet || "").match(/const\s+(\w+)\s*=\s*await/);
  return match ? match[1] : null;
}

function buildParameterizedQueryPatch(snippet) {
  const input = firstNonEmptyLine(snippet);
  const methodMatch = input.match(/sequelize\.query\(/);
  if (!methodMatch) {
    return [
      "await sequelize.query('SELECT * FROM table WHERE id = :id', {",
      "  replacements: { id: req.params.id },",
      "});",
    ].join("\n");
  }
  return [
    "await sequelize.query(sqlText, {",
    "  replacements: safeBindings,",
    "});",
  ].join("\n");
}

function replaceLiteralWithEnv(snippet, envName) {
  return (snippet || "")
    .replace(/(['"`])[^'"`]+\1/, `process.env.${envName}`)
    .trim() || `const secretValue = process.env.${envName};`;
}

function replaceJwtSecret(snippet) {
  const patched = (snippet || "").replace(/jwt\.sign\(([^,]+),\s*(['"`])[^'"`]+\2/, "jwt.sign($1, process.env.JWT_SECRET");
  return patched.trim() || "jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });";
}

function addJwtExpiry(snippet) {
  if ((snippet || "").includes("expiresIn")) {
    return snippet;
  }
  const trimmed = (snippet || "").trim();
  if (!trimmed) {
    return "jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });";
  }
  return trimmed.replace(/\)\s*;?$/, ", { expiresIn: '1d' });");
}

function resolveRemediationDefinition(title) {
  return CATALOG[title] || null;
}

module.exports = {
  CATALOG,
  resolveRemediationDefinition,
};