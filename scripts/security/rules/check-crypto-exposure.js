"use strict";

/**
 * check-crypto-exposure.js
 *
 * Detects cryptographic failures and sensitive-data exposure risks.
 *
 * OWASP Web:  A02:2021 - Cryptographic Failures
 *             A07:2021 - Identification and Authentication Failures
 * OWASP API:  API2:2023 - Broken Authentication
 *
 * Rules:
 *   1. Hardcoded secrets / passwords / keys in source
 *   2. JWT signed with a weak or static secret literal
 *   3. JWT created without an expiry (expiresIn missing)
 *   4. Password compared with == instead of bcrypt.compare
 *   5. Sensitive fields (password, secret, token) returned in API responses
 *   6. Use of deprecated/weak hashing (MD5, SHA1)
 *   7. process.env secret accessed without fallback guard (accidental undefined signing key)
 */

const fs = require("fs");

function lines(content) {
  return content.split("\n");
}

function finding(overrides) {
  return {
    owaspWebCategories: ["A02"],
    owaspApiCategories: ["API2"],
    status: "open",
    ...overrides,
  };
}

// --------------------------------------------------------------------------
// Rule 1 — Hardcoded credentials / API keys in source
// --------------------------------------------------------------------------
// Matches: password = "...", secret: "...", apiKey = "abc123..."
const HARDCODED_SECRET_RE =
  /(?:password|passwd|secret|apiKey|api_key|accessKey|access_key|authToken|auth_token)\s*[:=]\s*['"`][^'"`\s]{4,}['"`]/i;
// Exclude obvious placeholder values
const PLACEHOLDER_RE = /process\.env|<[A-Z_]+>|your[-_]|placeholder|changeme|example/i;

function checkHardcodedSecrets(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (HARDCODED_SECRET_RE.test(line) && !PLACEHOLDER_RE.test(line)) {
      findings.push(
        finding({
          title: "Hardcoded credential or secret value in source code",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          owaspWebCategories: ["A02", "A05"],
          exploitNarrative:
            "An attacker with repository read access (e.g., via a leaked commit or CI log) can extract the credential and impersonate the service.",
          businessImpact:
            "Full authentication bypass or third-party service compromise.",
          evidence:
            "Credential-bearing identifier assigned a quoted string literal not sourced from process.env.",
          fixedSnippet:
            "Move the secret to an environment variable:\n  const secret = process.env.SECRET_KEY;\n  if (!secret) throw new Error('SECRET_KEY not configured');",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 2 — JWT signed with a hardcoded string secret
// --------------------------------------------------------------------------
const JWT_SIGN_RE = /jwt\.sign\s*\([^)]*,\s*['"`][^'"`]{1,}['"`]/;

function checkHardcodedJwtSecret(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (JWT_SIGN_RE.test(line) && !PLACEHOLDER_RE.test(line)) {
      findings.push(
        finding({
          title: "JWT signed with hardcoded secret string",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          owaspWebCategories: ["A02", "A07"],
          exploitNarrative:
            "Any attacker who reads the source can forge valid JWTs for any user ID.",
          businessImpact: "Authentication bypass, privilege escalation.",
          evidence: "jwt.sign() second argument is a quoted literal string.",
          fixedSnippet:
            "Use an environment variable:\n  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 3 — JWT created without expiresIn
// --------------------------------------------------------------------------
const JWT_SIGN_NOEXP_RE = /jwt\.sign\s*\(/;
const JWT_EXPIRESIN_RE = /expiresIn/;

function checkJwtWithoutExpiry(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (JWT_SIGN_NOEXP_RE.test(line)) {
      // Check the statement spanning up to 5 lines for expiresIn
      const stmt = src.slice(idx, idx + 5).join("\n");
      if (!JWT_EXPIRESIN_RE.test(stmt)) {
        findings.push(
          finding({
            title: "JWT created without expiry (expiresIn missing)",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A07"],
            exploitNarrative:
              "A stolen non-expiring token grants indefinite access with no revocation path.",
            businessImpact:
              "Persistent account takeover after single token compromise.",
            evidence:
              "jwt.sign() call found with no expiresIn option in the options argument.",
            fixedSnippet:
              "Always include an expiry:\n  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 4 — Password compared with == instead of bcrypt.compare
// --------------------------------------------------------------------------
const PLAIN_PASS_CMP_RE = /password\s*[!=]=+\s*req\.|req\.\w+\.password\s*[!=]=+/;

function checkPlainPasswordComparison(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (PLAIN_PASS_CMP_RE.test(line)) {
      findings.push(
        finding({
          title: "Password compared using equality operator instead of bcrypt",
          severity: "critical",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          owaspWebCategories: ["A02", "A07"],
          exploitNarrative:
            "Plain-text comparison leaks password via timing attacks and has no hash cost to slow brute-force.",
          businessImpact:
            "Credential harvesting enabling account takeover at scale.",
          evidence:
            "Equality operator (== or ===) used to compare a password field with a request value.",
          fixedSnippet:
            "Use bcrypt:\n  const isMatch = await bcrypt.compare(plainPassword, storedHash);\n  if (!isMatch) throw { statusCode: 401, message: 'Invalid credentials' };",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 5 — Sensitive fields leaking in response
// --------------------------------------------------------------------------
// Detect cases where objects that likely contain password/token are sent to res.json
// without explicit field exclusion.
const SENSITIVE_OBJECT_RE = /\b(user|account|profile)\b.*password|password.*\b(user|account|profile)\b/i;
const RES_JSON_RE = /res\.(json|send)\s*\(/;
const EXCLUDE_RE = /exclude\s*.*password|password.*undefined|delete\s+\w+\.password|omit/i;

function checkSensitiveDataInResponse(content, filePath) {
  if (
    !filePath.endsWith(".controller.js") &&
    !filePath.endsWith(".service.js")
  )
    return [];
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (RES_JSON_RE.test(line)) {
      const ctx = src.slice(Math.max(0, idx - 10), idx + 2).join("\n");
      if (
        /\buser\b/.test(ctx) &&
        !EXCLUDE_RE.test(ctx) &&
        !/attributes\s*:\s*\{/.test(ctx)
      ) {
        findings.push(
          finding({
            title: "User object may be returned in response without excluding sensitive fields",
            severity: "high",
            filePath,
            lineStart: idx + 1,
            lineEnd: idx + 1,
            affectedComponent: filePath,
            owaspWebCategories: ["A02"],
            exploitNarrative:
              "If the user record carries a password hash or token, it will be serialized into the response and exposed to the client.",
            businessImpact:
              "Password hash exposure enables offline cracking attacks.",
            evidence:
              "res.json/send called within a block referencing 'user' with no explicit field exclusion detected.",
            fixedSnippet:
              "Explicitly strip sensitive fields before responding:\n  user.password = undefined;\n  return response.success(res, 'Success', { user });",
          })
        );
      }
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 6 — Weak hashing algorithms (MD5, SHA1)
// --------------------------------------------------------------------------
const WEAK_HASH_RE = /createHash\s*\(\s*['"`](md5|sha1|sha-1)['"`]\)/i;

function checkWeakHashing(content, filePath) {
  const src = lines(content);
  const findings = [];

  src.forEach((line, idx) => {
    if (WEAK_HASH_RE.test(line)) {
      findings.push(
        finding({
          title: "Weak hashing algorithm (MD5 or SHA1) used",
          severity: "high",
          filePath,
          lineStart: idx + 1,
          lineEnd: idx + 1,
          affectedComponent: filePath,
          exploitNarrative:
            "MD5 and SHA1 are cryptographically broken; preimage and collision attacks are computationally feasible.",
          businessImpact:
            "Integrity bypass if used for checksums; credential cracking if used for password storage.",
          evidence: "crypto.createHash called with 'md5' or 'sha1'.",
          fixedSnippet:
            "Use SHA-256 or stronger for non-password hashing:\n  crypto.createHash('sha256').update(data).digest('hex');\n  // For passwords: use bcrypt.hash() instead.",
        })
      );
    }
  });
  return findings;
}

// --------------------------------------------------------------------------
// Rule 7 — JWT_SECRET used without existence check (undefined signing key)
// --------------------------------------------------------------------------
const JWT_ENV_RE = /process\.env\.JWT_SECRET/;
const ENV_GUARD_RE = /if\s*\(!?\s*process\.env\.JWT_SECRET|JWT_SECRET\s*\|\|/;

function checkJwtSecretGuard(content, filePath) {
  if (!content.includes("JWT_SECRET")) return [];
  // Only flag the config / entry files where the secret is first read
  if (!filePath.endsWith(".config.js") && !filePath.endsWith("index.js")) {
    return [];
  }
  if (!JWT_ENV_RE.test(content)) return [];
  if (ENV_GUARD_RE.test(content)) return [];

  const src = lines(content);
  const lineNum =
    src.findIndex((l) => JWT_ENV_RE.test(l)) + 1;

  return [
    finding({
      title: "JWT_SECRET used without startup existence check",
      severity: "medium",
      filePath,
      lineStart: lineNum,
      lineEnd: lineNum,
      affectedComponent: filePath,
      owaspWebCategories: ["A02", "A05"],
      exploitNarrative:
        "If JWT_SECRET is undefined the jsonwebtoken library signs tokens with 'undefined' as the secret, making every token trivially forgeable.",
      businessImpact: "Authentication bypass for all token-protected routes.",
      evidence:
        "process.env.JWT_SECRET referenced without a startup guard that fails fast when the env var is absent.",
      fixedSnippet:
        "Validate required environment variables at startup:\n  if (!process.env.JWT_SECRET) {\n    throw new Error('FATAL: JWT_SECRET env var is not set');\n  }",
    }),
  ];
}

// --------------------------------------------------------------------------
// Public API
// --------------------------------------------------------------------------

/**
 * Run all cryptographic and sensitive-data exposure checks on one source file.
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
    ...checkHardcodedSecrets(content, filePath),
    ...checkHardcodedJwtSecret(content, filePath),
    ...checkJwtWithoutExpiry(content, filePath),
    ...checkPlainPasswordComparison(content, filePath),
    ...checkSensitiveDataInResponse(content, filePath),
    ...checkWeakHashing(content, filePath),
    ...checkJwtSecretGuard(content, filePath),
  ];
}

module.exports = {
  checkFile,
  checkHardcodedSecrets,
  checkHardcodedJwtSecret,
  checkJwtWithoutExpiry,
  checkPlainPasswordComparison,
  checkSensitiveDataInResponse,
  checkWeakHashing,
  checkJwtSecretGuard,
};
