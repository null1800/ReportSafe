import { describe, expect, it } from 'vitest';
import {
  OfficerLoginBodySchema,
  SubmitReportBodySchema,
  TotpSetupResponseSchema,
  TotpVerifyResponseSchema,
  OfficerProfileSchema,
} from '@reportsafe/api-client';

describe('Dashboard API client contracts', () => {
  it('accepts an officer password login with an optional TOTP code', () => {
    expect(OfficerLoginBodySchema.parse({
      email: 'officer@example.com',
      password: 'password',
      totpCode: '123456',
    })).toEqual({
      email: 'officer@example.com',
      password: 'password',
      totpCode: '123456',
    });
  });

  it('validates 2FA setup and verify response schemas', () => {
    const setup = TotpSetupResponseSchema.parse({
      secret: 'JBSWY3DPEHPK3PXP',
      otpauthUri: 'otpauth://totp/ReportSafe:officer%40reportsafe.zm?secret=JBSWY3DPEHPK3PXP&issuer=ReportSafe',
      qrCodeDataUrl: 'data:image/png;base64,12345',
      setupToken: 'jwt-token',
      expiresInSeconds: 600,
    });
    expect(setup.secret).toBe('JBSWY3DPEHPK3PXP');

    const verify = TotpVerifyResponseSchema.parse({
      success: true,
      message: 'Enrolled',
    });
    expect(verify.success).toBe(true);

    const profile = OfficerProfileSchema.parse({
      officer: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Officer Mwape',
        badgeNumber: 'ZP-1044',
        email: 'officer@reportsafe.zm',
        role: 'officer',
        stationId: null,
        active: true,
        hasTotp: true,
        createdAt: '2026-11-27T10:00:00.000Z',
      },
    });
    expect(profile.officer.hasTotp).toBe(true);
  });

  it('rejects malformed TOTP codes and incomplete reports', () => {
    expect(() => OfficerLoginBodySchema.parse({
      email: 'officer@example.com',
      password: 'password',
      totpCode: '123',
    })).toThrow();

    expect(() => SubmitReportBodySchema.parse({
      category: 'theft',
      description: 'Short',
      areaCode: 'MATERO',
    })).toThrow();
  });
});
