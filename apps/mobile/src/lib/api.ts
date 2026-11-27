/**
 * API client singleton for the mobile app.
 *
 * Base URL is read from EXPO_PUBLIC_API_URL.
 * Set EXPO_PUBLIC_API_URL to the Fastify API origin. The shared client adds /api/v1.
 */
import { createCitizenClient } from '@reportsafe/api-client';
import * as SecureStore from 'expo-secure-store';

const BASE_URL =
  process.env['EXPO_PUBLIC_API_URL'] ?? 'http://localhost:3001';

export const citizenClient = createCitizenClient({
  baseUrl: BASE_URL,
  timeoutMs: 20_000,
});

// Officer token helpers — used by the dashboard only, but kept here so
// the api-client package stays dependency-free from the dashboard.
const OFFICER_TOKEN_KEY = 'officer_jwt';

export async function saveOfficerToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(OFFICER_TOKEN_KEY, token);
}

export async function getOfficerToken(): Promise<string | null> {
  return SecureStore.getItemAsync(OFFICER_TOKEN_KEY);
}

export async function clearOfficerToken(): Promise<void> {
  await SecureStore.deleteItemAsync(OFFICER_TOKEN_KEY);
}
