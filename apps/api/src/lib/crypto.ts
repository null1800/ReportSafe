import crypto from 'node:crypto';
import { config } from '../config/index.js';

// Crockford Base32 alphabet (excludes I, L, O, U to avoid human reading ambiguity)
const CROCKFORD_CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * Generate a random Crockford Base32 string of given length using crypto.randomBytes
 */
export function generateRandomCrockford(length: number): string {
  const bytes = crypto.randomBytes(length);
  let result = '';
  for (let i = 0; i < length; i++) {
    result += CROCKFORD_CHARS[bytes[i]! % CROCKFORD_CHARS.length];
  }
  return result;
}

/**
 * Generate a human-readable, non-secret public reference.
 * Example format: RS-7K4M-92QX
 */
export function generatePublicReference(): string {
  const p1 = generateRandomCrockford(4);
  const p2 = generateRandomCrockford(4);
  return `RS-${p1}-${p2}`;
}

/**
 * Generate a high-entropy recovery secret (~100 bits of CSPRNG entropy).
 * Formatted as 4 groups of 4 Crockford characters: XXXX-XXXX-XXXX-XXXX (80+ to 100+ bits).
 * 16 Crockford Base32 chars = 16 * 5 bits = 80 bits.
 * For full 100 bits, 20 Crockford Base32 chars = 20 * 5 = 100 bits (5 groups of 4: XXXX-XXXX-XXXX-XXXX-XXXX).
 */
export function generateRecoverySecret(): string {
  const raw = generateRandomCrockford(20);
  return `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}-${raw.slice(16, 20)}`;
}

/**
 * Hash a citizen recovery secret using HMAC-SHA256 with the server pepper.
 * Fast, constant-entropy cryptographic hash as per Threat Model Decision 002.
 */
export function hashRecoverySecret(secret: string, pepper = config.RECOVERY_PEPPER): string {
  // Normalize by stripping hyphens and whitespace, uppercase
  const normalized = secret.replace(/[\s-]/g, '').toUpperCase();
  return crypto.createHmac('sha256', pepper).update(normalized).digest('hex');
}

/**
 * Verify a presented recovery secret against the stored HMAC-SHA256 hash
 * using timing-safe constant-time comparison to thwart timing attacks.
 */
export function verifyRecoverySecret(secret: string, storedHash: string, pepper = config.RECOVERY_PEPPER): boolean {
  try {
    const computedHash = hashRecoverySecret(secret, pepper);
    const bufA = Buffer.from(computedHash, 'hex');
    const bufB = Buffer.from(storedHash, 'hex');

    if (bufA.length !== bufB.length) {
      return false;
    }

    return crypto.timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}
