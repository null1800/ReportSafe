import { describe, it, expect } from 'vitest';
import { signOfficerJwt, verifyOfficerJwt, signTotpSetupToken, verifyTotpSetupToken } from './jwt.js';

describe('Officer JWT', () => {
  const secret = 'test_jwt_secret_must_be_at_least_32_characters_long';

  it('signs and verifies a valid officer token', async () => {
    const token = await signOfficerJwt(
      {
        sub: 'officer-123',
        role: 'supervisor',
        stationId: 'station-456',
        badgeNumber: 'ZP-001',
      },
      3600,
      secret
    );

    const decoded = await verifyOfficerJwt(token, secret);
    expect(decoded).not.toBeNull();
    expect(decoded?.sub).toBe('officer-123');
    expect(decoded?.role).toBe('supervisor');
    expect(decoded?.stationId).toBe('station-456');
    expect(decoded?.badgeNumber).toBe('ZP-001');
  });

  it('rejects tokens signed with a different secret', async () => {
    const token = await signOfficerJwt(
      {
        sub: 'officer-123',
        role: 'officer',
        stationId: 'station-456',
        badgeNumber: 'ZP-001',
      },
      3600,
      secret
    );

    expect(await verifyOfficerJwt(token, 'wrong_secret_key_that_is_also_long_enough')).toBeNull();
  });

  it('rejects expired tokens', async () => {
    const token = await signOfficerJwt(
      {
        sub: 'officer-123',
        role: 'officer',
        stationId: 'station-456',
        badgeNumber: 'ZP-001',
      },
      -10,
      secret
    );

    expect(await verifyOfficerJwt(token, secret)).toBeNull();
  });

  it('rejects tampered tokens', async () => {
    const token = await signOfficerJwt(
      {
        sub: 'officer-123',
        role: 'officer',
        stationId: 'station-456',
        badgeNumber: 'ZP-001',
      },
      3600,
      secret
    );

    const parts = token.split('.');
    const tampered = `${parts[0]}.${parts[1]}.tamperedsignature`;
    expect(await verifyOfficerJwt(tampered, secret)).toBeNull();
  });

  it('signs and verifies a valid TOTP setup token', async () => {
    const officerId = 'officer-999';
    const pendingSecret = 'JBSWY3DPEHPK3PXP';
    const token = await signTotpSetupToken(officerId, pendingSecret, 600, secret);

    const verifiedSecret = await verifyTotpSetupToken(token, officerId, secret);
    expect(verifiedSecret).toBe(pendingSecret);
  });

  it('rejects TOTP setup token for a different officer or expired', async () => {
    const officerId = 'officer-999';
    const pendingSecret = 'JBSWY3DPEHPK3PXP';
    const token = await signTotpSetupToken(officerId, pendingSecret, 600, secret);

    expect(await verifyTotpSetupToken(token, 'other-officer', secret)).toBeNull();
    expect(await verifyTotpSetupToken(token, officerId, 'wrong-secret-long-enough-32-chars-ok')).toBeNull();

    const expiredToken = await signTotpSetupToken(officerId, pendingSecret, -10, secret);
    expect(await verifyTotpSetupToken(expiredToken, officerId, secret)).toBeNull();
  });
});
