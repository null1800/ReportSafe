/**
 * Officer API client singleton.
 * Uses the same origin by default (proxied by Vite locally and Caddy in production).
 * VITE_API_URL can override the API origin when the API is hosted separately.
 */
import { createOfficerClient } from '@reportsafe/api-client';

export const BASE_URL = import.meta.env['VITE_API_URL'] ?? '';

const TOKEN_KEY = 'officer_jwt';
const OFFICER_KEY = 'current_officer';

export interface Officer {
  id?: string;
  name: string;
  email: string;
  role: 'SYSTEM_ADMIN' | 'PROVINCIAL_COMMANDER' | 'DISTRICT_COMMANDER' | 'STATION_SUPERVISOR' | 'INVESTIGATING_OFFICER' | 'AUDITOR' | 'officer' | 'supervisor' | 'admin';
  station?: string;
  hasTotp?: boolean;
}

const EMPTY_OFFICER: Officer = {
  name: 'Officer',
  email: '',
  role: 'INVESTIGATING_OFFICER',
  station: '',
  hasTotp: false,
};

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function saveToken(token: string): void {
  sessionStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(OFFICER_KEY);
}

export function isAuthenticated(): boolean {
  return !!getToken();
}

export function saveCurrentOfficer(officer: Officer): void {
  sessionStorage.setItem(OFFICER_KEY, JSON.stringify(officer));
}

export function getCurrentOfficer(): Officer {
  const stored = sessionStorage.getItem(OFFICER_KEY);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return EMPTY_OFFICER;
    }
  }
  return EMPTY_OFFICER;
}

export function saveLoginOfficer(officer: { id: string; name: string; email: string; role: Officer['role']; stationId: string | null; hasTotp?: boolean }): void {
  saveCurrentOfficer({ id: officer.id, name: officer.name, email: officer.email, role: officer.role, station: officer.stationId ?? '', hasTotp: officer.hasTotp });
}

export function updateOfficerTotpStatus(hasTotp: boolean): void {
  const current = getCurrentOfficer();
  saveCurrentOfficer({ ...current, hasTotp });
}

export const officerClient = createOfficerClient({
  baseUrl: BASE_URL,
  getAuthToken: getToken,
  timeoutMs: 20_000,
});
