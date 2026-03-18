/**
 * Secure Symmetric Encryption/Decryption Module 
 * * This module provides two-way AES-256-GCM authenticated encryption to safely lock 
 * and unlock sensitive strings (like database passwords).
 * @requires process.env.CONNECTOR_ENCRYPTION_KEY
 * Both functions absolutely require this environment variable to act as the "Master Key." 
 * If it is missing, the system crashes; if it is changed, old data cannot be unlocked.
 * * --- ENCRYPTOR (encryptSecret) ---
 * @input  {string} plaintext - The raw, readable string to be secured.
 * @process Fetches the Master Key, generates a random Initialization Vector (IV), 
 * scrambles the text, and mathematically generates a tamper-evident seal (tag).
 * @output {Object} - A lockbox containing 4 base64-encoded strings:
 * { 
 * encrypted:  // The scrambled string
 * iv:         // The random variable used for scrambling
 * tag:        // The digital seal to prove it hasn't been tampered with
 * keyVersion: // 'v1' label
 * }
 * * --- DECRYPTOR (decryptSecret) ---
 * @input  {Object} payload - The lockbox object containing { encrypted, iv, tag }.
 * @process Fetches the Master Key, verifies the digital seal (tag) to ensure the 
 * data wasn't corrupted or maliciously altered, and unscrambles the string.
 * @output {string} - The original readable plaintext string.
 */
const crypto = require('crypto');

function getConfigKey() {
  const raw = process.env.CONNECTOR_ENCRYPTION_KEY;
  if (!raw) {
    throw { statusCode: 500, message: 'CONNECTOR_ENCRYPTION_KEY is not configured' };
  }

  // If the provided key is already 32-byte base64, use it directly.
  try {
    const b = Buffer.from(raw, 'base64');
    if (b.length === 32) return b;
  } catch (_) {
    // Ignore and derive key below.
  }

  // Derive a 32-byte key from arbitrary-length secret input.
  return crypto.createHash('sha256').update(raw).digest();
}

function encryptSecret(plaintext) {
  const key = getConfigKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    encrypted: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    keyVersion: 'v1',
  };
}

function decryptSecret({ encrypted, iv, tag }) {
  const key = getConfigKey();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64'));
  decipher.setAuthTag(Buffer.from(tag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encrypted, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

module.exports = {
  encryptSecret,
  decryptSecret,
};
