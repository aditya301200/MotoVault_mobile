// src/config/env.ts
import Constants from 'expo-constants';

const extra = Constants.expoConfig?.extra ?? {};

export const APP_ENV: 'production' | 'test' =
  process.env.EXPO_PUBLIC_APP_ENV === 'production' || extra.appEnv === 'production'
    ? 'production'
    : 'test';

export const IS_PROD = APP_ENV === 'production';

// UI actions (Add, Edit, Delete, Excel Import) are enabled in BOTH Test and Prod
export const ALLOW_WRITES = true;

// Only Prod pushes mutations to Supabase; Test keeps all edits in local sandbox storage
export const SYNC_WRITES_TO_CLOUD = IS_PROD;

export const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';

// Host a small JSON file on GitHub (e.g., raw.githubusercontent.com/aditya301200/motovault/main/mobile-release.json)
export const UPDATE_MANIFEST_URL =
  process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL ||
  'https://raw.githubusercontent.com/aditya301200/MotoVault_mobile/main/mobile-release.json';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  (extra.supabaseUrl as string) ||
  '';

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  (extra.supabasePublishableKey as string) ||
  '';

export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ||
  (extra.googleWebClientId as string) ||
  '';

export function validateEnv(): string[] {
  const missing: string[] = [];
  if (!SUPABASE_URL) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!SUPABASE_PUBLISHABLE_KEY) missing.push('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY');
  if (!GOOGLE_WEB_CLIENT_ID) missing.push('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID');
  return missing;
}