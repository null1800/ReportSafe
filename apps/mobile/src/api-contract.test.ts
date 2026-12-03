import { describe, expect, it } from '@jest/globals';
import { SubmitReportBodySchema, OfficerLoginBodySchema } from '@reportsafe/api-client';

describe('Mobile API client contracts', () => {
  it('validates a complete anonymous report submission', () => {
    expect(SubmitReportBodySchema.parse({
      category: 'theft',
      description: 'A bicycle was taken outside the market.',
      areaCode: 'MATERO',
      exactLocation: {
        latitude: -15.3875,
        longitude: 28.3228,
        accuracyMeters: 12,
        capturedAt: '2026-12-03T10:00:00.000Z',
      },
    })).toMatchObject({ areaCode: 'MATERO' });
  });

  it('validates optional TOTP enrollment input', () => {
    expect(OfficerLoginBodySchema.parse({
      email: 'officer@example.com',
      password: 'password',
    }).totpCode).toBeUndefined();

    expect(() => OfficerLoginBodySchema.parse({
      email: 'officer@example.com',
      password: 'password',
      totpCode: 'abc123',
    })).toThrow();
  });
});
