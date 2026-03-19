"use strict";

/**
 * discover-scope.js
 *
 * Repository file inventory and route discovery utility.
 *
 * Provides two main capabilities:
 *   1. collectSourceFiles(roots) — walk the given directories and return
 *      all .js files (absolute paths).
 *   2. collectRouteFiles(roots)  — filter the file list to route definition
 *      files only (named *.route.js or routes/**).
 *   3. discoverRoutes(routeFiles) — parse router method calls from a route
 *      file to build a lightweight route inventory.
 */

const fs = require("fs");
const path = require("path");
const config = require("../../src/config/security-audit.config");

const ROOT_DIR = path.resolve(__dirname, "../..");

/**
 * Recursively collect all files matching the predicate under `dir`.
 *
 * @param {string}   dir
 * @param {function} predicate - (filePath: string) => boolean
 * @returns {string[]} Absolute file paths.
 */
function walkDir(dir, predicate) {
  const results = [];
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return results;

  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkDir(full, predicate));
    } else if (stat.isFile() && predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

/**
 * Collect all `.js` source files under the configured `includeRoots`.
 *
 * @param {string[]} [roots] - Override the roots from config.
 * @returns {string[]} Sorted list of absolute paths.
 */
function collectSourceFiles(roots) {
  const dirs = (roots || config.scope.includeRoots).map((r) =>
    path.isAbsolute(r) ? r : path.join(ROOT_DIR, r)
  );
  const files = [];
  for (const dir of dirs) {
    files.push(...walkDir(dir, (f) => f.endsWith(".js")));
  }
  return files.sort();
}

/**
 * Filter the source file list to route definition files.
 * Matches:
 *   - Files named `*.route.js`
 *   - Files inside a `routes/` directory segment
 *
 * @param {string[]} [roots] - Override the roots from config.
 * @returns {string[]} Sorted list of route file paths.
 */
function collectRouteFiles(roots) {
  const all = collectSourceFiles(roots);
  return all.filter(
    (f) =>
      f.endsWith(".route.js") ||
      f.split(path.sep).includes("routes")
  );
}

/**
 * A lightweight route entry parsed from a route file.
 * @typedef {{ method: string, rawPath: string, filePath: string, lineNumber: number }} RouteEntry
 */

/**
 * Parse a route file line-by-line to extract HTTP method + path combinations.
 * Supports Express-style calls: router.get/post/put/patch/delete/use(...)
 *
 * @param {string} filePath - Absolute path to a route file.
 * @returns {RouteEntry[]}
 */
function discoverRoutes(filePath) {
  if (!fs.existsSync(filePath)) return [];

  const lines = fs.readFileSync(filePath, "utf8").split("\n");
  // Matches: router.METHOD('path') or router.METHOD("path")
  const ROUTE_RE = /\brouter\.(get|post|put|patch|delete|use)\s*\(\s*['"`]([^'"`]+)['"`]/i;

  const routes = [];
  lines.forEach((line, index) => {
    const match = ROUTE_RE.exec(line);
    if (match) {
      routes.push({
        method: match[1].toUpperCase(),
        rawPath: match[2],
        filePath,
        lineNumber: index + 1,
      });
    }
  });
  return routes;
}

/**
 * High-level helper: collect all route files and parse route entries from each.
 *
 * @param {string[]} [roots]
 * @returns {{ file: string, routes: RouteEntry[] }[]}
 */
function buildRouteInventory(roots) {
  const routeFiles = collectRouteFiles(roots);
  return routeFiles.map((file) => ({
    file: path.relative(ROOT_DIR, file),
    routes: discoverRoutes(file),
  }));
}

/**
 * Return a summary of the current scope.
 *
 * @param {string[]} [roots]
 * @returns {{ totalFiles: number, routeFiles: number, roots: string[] }}
 */
function getScopeSummary(roots) {
  const allFiles = collectSourceFiles(roots);
  const routeFiles = collectRouteFiles(roots);
  return {
    totalFiles: allFiles.length,
    routeFiles: routeFiles.length,
    roots: (roots || config.scope.includeRoots),
  };
}

module.exports = {
  walkDir,
  collectSourceFiles,
  collectRouteFiles,
  discoverRoutes,
  buildRouteInventory,
  getScopeSummary,
  ROOT_DIR,
};
