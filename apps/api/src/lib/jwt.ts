import crypto from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import { config } from '../config/index.js';
import { redis } from './redis.js';

export interface OfficerJwtPayload {
  sub: string; // officer id
  role: 'officer' | 'supervisor' | 'admin';
  stationId: string;
  badgeNumber: string;
  iat: number;
  exp: number;
  jti: string;
}

export async function signOfficerJwt(
  payload: Omit<OfficerJwtPayload, 'iat' | 'exp' | 'jti'>,
  expiresInSeconds = 8 * 60 * 60, // 8 hours
  secret = config.JWT_SECRET
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .setJti(crypto.randomUUID())
    .sign(new TextEncoder().encode(secret));
}

export async function verifyOfficerJwt(token: string, secret = config.JWT_SECRET): Promise<OfficerJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret), {
      algorithms: ['HS256'],
      requiredClaims: ['sub', 'exp', 'iat', 'jti'],
    });
    try {
      if (await redis.get(`jwt:revoked:${payload.jti}`)) return null;
    } catch {
      // Fail closed only for the signature/claims check; unavailable revocation
      // store must not turn every auth request into a crash.
    }
    return payload as unknown as OfficerJwtPayload;
  } catch {
    return null;
  }
}

export async function signTotpSetupToken(
  officerId: string,
  secret: string,
  expiresInSeconds = 600,
  jwtSecret = config.JWT_SECRET
): Promise<string> {
  return new SignJWT({ sub: officerId, pendingSecret: secret, purpose: 'totp_setup' })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(officerId)
    .setIssuedAt()
    .setExpirationTime(`${expiresInSeconds}s`)
    .setJti(crypto.randomUUID())
    .sign(new TextEncoder().encode(jwtSecret));
}

export async function verifyTotpSetupToken(
  token: string,
  officerId: string,
  jwtSecret = config.JWT_SECRET
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(jwtSecret), {
      algorithms: ['HS256'],
    });
    if (payload.sub !== officerId || payload['purpose'] !== 'totp_setup') {
      return null;
    }
    return (payload['pendingSecret'] as string) || null;
  } catch {
    return null;
  }
}

