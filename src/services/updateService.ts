// src/services/updateService.ts
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Platform } from 'react-native';
import { APP_VERSION, IS_PROD, UPDATE_MANIFEST_URL } from '../config/env';

export interface AppUpdateInfo {
  latestVersion: string;
  apkUrl: string;
  sizeBytes: number;
  sizeMB: string;
  releaseNotes: string;
  hasUpdate: boolean;
}

export interface DownloadProgressState {
  percent: number;
  downloadedMB: string;
  totalMB: string;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split('.').map(Number);
  const pb = b.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const na = pa[i] || 0;
    const nb = pb[i] || 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export async function checkForAppUpdate(): Promise<AppUpdateInfo> {
  const res = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`);
  if (res.status === 404) {
    return {
      latestVersion: APP_VERSION,
      apkUrl: '',
      sizeBytes: 0,
      sizeMB: '0.0',
      releaseNotes: 'No remote update feed configured yet.',
      hasUpdate: false,
    };
  }
  if (!res.ok) {
    throw new Error(`Could not check updates (HTTP ${res.status})`);
  }
  const manifest = await res.json();
  const channel = IS_PROD ? manifest.prod : manifest.test;

  const latestVersion: string = channel?.version || APP_VERSION;
  const apkUrl: string = channel?.apkUrl || '';
  const releaseNotes: string = channel?.notes || 'Bug fixes and improvements.';
  let sizeBytes: number = Number(channel?.sizeBytes || 0);

  // If sizeBytes isn't hardcoded in JSON, fetch Content-Length from the APK URL
  if (!sizeBytes && apkUrl) {
    try {
      const head = await fetch(apkUrl, { method: 'HEAD' });
      const len = head.headers.get('content-length');
      if (len) sizeBytes = Number(len);
    } catch {
      // Fallback if HEAD is blocked
    }
  }

  const sizeMB = sizeBytes > 0 ? (sizeBytes / (1024 * 1024)).toFixed(1) : 'Unknown';
  const hasUpdate = Boolean(apkUrl) && compareSemver(latestVersion, APP_VERSION) > 0;

  return {
    latestVersion,
    apkUrl,
    sizeBytes,
    sizeMB,
    releaseNotes,
    hasUpdate,
  };
}

export async function downloadAndInstallApk(
  apkUrl: string,
  expectedSizeBytes: number,
  onProgress: (state: DownloadProgressState) => void
): Promise<void> {
  if (Platform.OS !== 'android') {
    throw new Error('In-app APK updates are only supported on Android.');
  }

  const fileUri = `${FileSystem.cacheDirectory}MotoVault_update.apk`;
  await FileSystem.deleteAsync(fileUri, { idempotent: true });

  const downloadResumable = FileSystem.createDownloadResumable(
    apkUrl,
    fileUri,
    {},
    (progress) => {
      const total =
        progress.totalBytesExpectedToWrite > 0
          ? progress.totalBytesExpectedToWrite
          : expectedSizeBytes;
      const downloadedMB = (progress.totalBytesWritten / (1024 * 1024)).toFixed(1);
      const totalMB = total > 0 ? (total / (1024 * 1024)).toFixed(1) : '?';
      const percent =
        total > 0 ? Math.min(100, Math.round((progress.totalBytesWritten / total) * 100)) : 0;

      onProgress({ percent, downloadedMB, totalMB });
    }
  );

  const result = await downloadResumable.downloadAsync();
  if (!result?.uri) {
    throw new Error('APK download failed.');
  }

  const contentUri = await FileSystem.getContentUriAsync(result.uri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
}