"use strict";

/**
 * openapi-config.js
 *
 * OpenAPI artifact path and configuration utility.
 * Centralises all path resolution logic for the OpenAPI generation workflow
 * so that generate-openapi.js and check-openapi-drift.js can share a single
 * authoritative source without duplicating path computation.
 */

const fs = require("fs");
const path = require("path");
const config = require("../../src/config/security-audit.config");

const ROOT_DIR = path.resolve(__dirname, "../..");

/** Absolute path to the generated OpenAPI artifact. */
const OPENAPI_OUTPUT_PATH = path.join(
  config.openapi.outputDir,
  config.openapi.outputFile
);

/** Absolute path to the drift-contract reference document. */
const DRIFT_CONTRACT_PATH = config.contracts.openApiSync;

/**
 * Base OpenAPI document skeleton.
 * Rules in generate-openapi.js replace/extend the paths and components.
 */
const OPENAPI_BASE = {
  openapi: "3.0.3",
  info: {
    title: "Backend Core API",
    version: "1.0.0",
    description: "Auto-generated OpenAPI specification from route inventory.",
  },
  servers: [{ url: "http://localhost:3000", description: "Local" }],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
      },
    },
  },
  paths: {},
};

/**
 * Return the absolute output path for the OpenAPI artifact.
 * @returns {string}
 */
function getOutputPath() {
  return OPENAPI_OUTPUT_PATH;
}

/**
 * Return the absolute path to the drift contract document.
 * @returns {string}
 */
function getDriftContractPath() {
  return DRIFT_CONTRACT_PATH;
}

/**
 * Check whether the OpenAPI artifact currently exists on disk.
 * @returns {boolean}
 */
function artifactExists() {
  return fs.existsSync(OPENAPI_OUTPUT_PATH);
}

/**
 * Read and parse the existing OpenAPI artifact from disk.
 * @returns {object} Parsed OpenAPI document.
 * @throws {Error} If the artifact does not exist or is not valid JSON.
 */
function readArtifact() {
  if (!artifactExists()) {
    throw new Error(`OpenAPI artifact not found at: ${OPENAPI_OUTPUT_PATH}`);
  }
  return JSON.parse(fs.readFileSync(OPENAPI_OUTPUT_PATH, "utf8"));
}

/**
 * Write the OpenAPI artifact to the configured output path.
 * Creates the directory if it does not exist.
 *
 * @param {object} doc - OpenAPI document object.
 */
function writeArtifact(doc) {
  fs.mkdirSync(path.dirname(OPENAPI_OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OPENAPI_OUTPUT_PATH, JSON.stringify(doc, null, 2), "utf8");
}

/**
 * Return a fresh copy of the base OpenAPI skeleton, ready for population.
 * @returns {object}
 */
function getBaseDocument() {
  return JSON.parse(JSON.stringify(OPENAPI_BASE));
}

/**
 * Return a human-readable summary of the current OpenAPI config.
 * @returns {object}
 */
function getSummary() {
  return {
    outputPath: OPENAPI_OUTPUT_PATH,
    driftContractPath: DRIFT_CONTRACT_PATH,
    artifactExists: artifactExists(),
    openApiVersion: OPENAPI_BASE.openapi,
  };
}

module.exports = {
  OPENAPI_OUTPUT_PATH,
  DRIFT_CONTRACT_PATH,
  OPENAPI_BASE,
  ROOT_DIR,
  getOutputPath,
  getDriftContractPath,
  artifactExists,
  readArtifact,
  writeArtifact,
  getBaseDocument,
  getSummary,
};
