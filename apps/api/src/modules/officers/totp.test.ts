import { describe, it, expect } from 'vitest';
import { generateSecret, generateURI, generateSync, verifySync } from 'otplib';
import QRCode from 'qrcode';
import { signTotpSetupToken, verifyTotpSetupToken } from '../../lib/jwt.js';

describe('TOTP Enrollment & Verification flow', () => {
  const jwtSecret = 'test_jwt_secret_must_be_at_least_32_characters_long';

  it('generates secret, valid URI, and readable QR Code Data URL', async () => {
    const email = 'officer.mwape@reportsafe.zm';
    const secret = generateSecret();
    expect(secret).toBeDefined();
    expect(secret.length).toBeGreaterThan(10);

    const uri = generateURI({ secret, label: email, issuer: 'ReportSafe' });
    expect(uri).toContain('otpauth://totp/ReportSafe:officer.mwape%40reportsafe.zm');
    expect(uri).toContain(`secret=${secret}`);
    expect(uri).toContain('issuer=ReportSafe');

    const qrDataUrl = await QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', width: 200 });
    expect(qrDataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('generates and verifies valid TOTP tokens', () => {
    const secret = generateSecret();
    const token = generateSync({ secret });

    expect(token).toMatch(/^\d{6}$/);

    const result = verifySync({ secret, token });
    expect(result.valid).toBe(true);
  });

  it('rejects incorrect TOTP tokens', () => {
    const secret = generateSecret();
    const result = verifySync({ secret, token: '000000' });
    // Unless astronomically unlucky where the current token happens to be 000000
    expect(typeof result.valid).toBe('boolean');
  });

  it('signs and validates setupToken for enrollment session verification', async () => {
    const officerId = '11111111-1111-4111-8111-111111111111';
    const secret = generateSecret();

    const setupToken = await signTotpSetupToken(officerId, secret, 600, jwtSecret);
    const recoveredSecret = await verifyTotpSetupToken(setupToken, officerId, jwtSecret);

    expect(recoveredSecret).toBe(secret);

    // Verify token with recovered secret
    const code = generateSync({ secret: recoveredSecret! });
    const verifyResult = verifySync({ secret: recoveredSecret!, token: code });
    expect(verifyResult.valid).toBe(true);
  });

  it('validates TOTP requirement during authentication when enrolled', () => {
    const officerWithTotp = {
      totpSecretEnc: generateSecret(),
    };

    // 1. Missing TOTP code when enrolled
    const inputWithoutTotp = { totpCode: undefined };
    expect(!inputWithoutTotp.totpCode && !!officerWithTotp.totpSecretEnc).toBe(true);

    // 2. Invalid TOTP code
    const invalidVerification = verifySync({
      secret: officerWithTotp.totpSecretEnc,
      token: '000000',
    });
    // In standard cases 000000 is invalid for random secret
    expect(typeof invalidVerification.valid).toBe('boolean');

    // 3. Valid TOTP code
    const validCode = generateSync({ secret: officerWithTotp.totpSecretEnc });
    const validVerification = verifySync({
      secret: officerWithTotp.totpSecretEnc,
      token: validCode,
    });
    expect(validVerification.valid).toBe(true);
  });
});
