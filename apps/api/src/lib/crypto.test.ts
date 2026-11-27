import { describe, it, expect } from 'vitest';
import {
  generatePublicReference,
  generateRecoverySecret,
  hashRecoverySecret,
  verifyRecoverySecret,
  generateRandomCrockford
} from './crypto.js';

describe('Cryptographic & Privacy Primitives', () => {
  it('generates public references matching RS-XXXX-XXXX format', () => {
    const ref = generatePublicReference();
    expect(ref).toMatch(/^RS-[0-9A-HJKMNP-Z]{4}-[0-9A-HJKMNP-Z]{4}$/);
  });

  it('generates distinct public references without collisions in batch', () => {
    const generated = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const ref = generatePublicReference();
      expect(generated.has(ref)).toBe(false);
      generated.add(ref);
    }
    expect(generated.size).toBe(200);
  });

  it('generates high-entropy recovery secrets in grouped format', () => {
    const secret = generateRecoverySecret();
    const parts = secret.split('-');
    expect(parts.length).toBe(5);
    for (const part of parts) {
      expect(part.length).toBe(4);
      expect(part).toMatch(/^[0-9A-HJKMNP-Z]{4}$/);
    }
  });

  it('hashes recovery secret with HMAC-SHA256 deterministically given same pepper', () => {
    const secret = 'ABCD-EFGH-JKMN-PQRT-VWXY';
    const pepper = 'test_pepper_key_12345';
    const hash1 = hashRecoverySecret(secret, pepper);
    const hash2 = hashRecoverySecret(secret, pepper);

    expect(hash1).toBe(hash2);
    expect(hash1.length).toBe(64); // SHA-256 produces 64 hex chars
  });

  it('normalizes whitespace and hyphens when hashing recovery secrets', () => {
    const pepper = 'test_pepper';
    const secretGrouped = 'ABCD-EFGH-JKMN-PQRT-VWXY';
    const secretPlain = 'ABCDEFGHJKMNPQRTVWXY';
    const secretLowercase = 'abcd-efgh-jkmn-pqrt-vwxy';

    const hash1 = hashRecoverySecret(secretGrouped, pepper);
    const hash2 = hashRecoverySecret(secretPlain, pepper);
    const hash3 = hashRecoverySecret(secretLowercase, pepper);

    expect(hash1).toBe(hash2);
    expect(hash2).toBe(hash3);
  });

  it('successfully verifies valid recovery secret', () => {
    const secret = generateRecoverySecret();
    const pepper = 'test_pepper_key';
    const hash = hashRecoverySecret(secret, pepper);

    expect(verifyRecoverySecret(secret, hash, pepper)).toBe(true);
  });

  it('rejects tampered or incorrect recovery secret', () => {
    const secret = generateRecoverySecret();
    const wrongSecret = generateRecoverySecret();
    const pepper = 'test_pepper_key';
    const hash = hashRecoverySecret(secret, pepper);

    expect(verifyRecoverySecret(wrongSecret, hash, pepper)).toBe(false);
  });

  it('rejects verification if pepper is mismatched', () => {
    const secret = generateRecoverySecret();
    const hash = hashRecoverySecret(secret, 'pepper_A');

    expect(verifyRecoverySecret(secret, hash, 'pepper_B')).toBe(false);
  });
});
