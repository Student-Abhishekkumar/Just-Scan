import Constants from 'expo-constants';
import * as Application from 'expo-application';
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking } from 'react-native';

import { getSetting, setSetting } from '@/db/database';
import {
  CURRENT_BUILD_NUMBER,
  isNewer,
  parseReleaseTag,
} from '@/services/appUpdateVersion';

/**
 * In-app update check against GitHub Releases.
 *
 * - Automatic checks run at most once per hour, silently:
 *   offline/no newer release all result in "no update" (never an
 *   error banner, never blocks the app). A failed check does NOT
 *   start the throttle clock, so the next app open retries.
 * - Settings → "Check for updates" forces an immediate check
 *   (bypassing the throttle and any dismissal) and reports the
 *   result; a found update clears the throttle/dismissal so the
 *   home banner appears when navigating back.
 * - A published release newer than the running build shows a
 *   dismissible banner on the home screen; Download fetches the
 *   APK inside the app and Install opens the Android installer.
 * - Requires the release to be *published* (drafts are invisible
 *   to the API) and reachable without auth (public repo).
 */

const REPO = 'Student-Abhishekkumar/Just-Scan';
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;
const LAST_CHECK_KEY = 'update_last_check_ms';
const DISMISSED_KEY = 'update_dismissed_tag';

export interface UpdateInfo {
  tag: string;
  version: string;
  buildNumber: number;
  downloadUrl: string;
  htmlUrl: string;
  assetSize?: number;
}

export { CURRENT_BUILD_NUMBER, isNewer, parseReleaseTag } from '@/services/appUpdateVersion';

export function currentVersion(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

export type UpdateCheckResult =
  | { kind: 'update'; info: UpdateInfo }
  | { kind: 'latest' }
  | { kind: 'unavailable' };

async function fetchLatestRelease(): Promise<UpdateCheckResult> {
  const res = await fetch(API_URL, {
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'JustScan-Updater',
    },
    signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined,
  });
  if (!res.ok) {
    return { kind: 'unavailable' };
  }
  const data = (await res.json()) as {
    tag_name?: string;
    html_url?: string;
    assets?: { name: string; browser_download_url: string; size?: number }[];
  };
  const tag = data.tag_name ?? '';
  const parsed = parseReleaseTag(tag);
  if (!parsed || !data.html_url) {
    return { kind: 'unavailable' };
  }
  if (!isNewer(parsed, currentVersion(), CURRENT_BUILD_NUMBER)) {
    return { kind: 'latest' };
  }
  const apk = (data.assets ?? []).find((a) => a.name.toLowerCase().endsWith('.apk'));
  return {
    kind: 'update',
    info: {
      tag,
      version: parsed.version.join('.'),
      buildNumber: parsed.build,
      downloadUrl: apk?.browser_download_url ?? data.html_url,
      htmlUrl: data.html_url,
      assetSize: apk?.size,
    },
  };
}

/**
 * Automatic (silent) check. Returns update info or null (no
 * update / check failed / throttled / dismissed tag). The
 * throttle clock only starts after a successful response, so a
 * failed check retries on the next app open.
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  try {
    const now = Date.now();
    const last = Number((await getSetting(LAST_CHECK_KEY)) ?? 0);
    if (now - last < CHECK_INTERVAL_MS) {
      return null;
    }
    const result = await fetchLatestRelease();
    if (result.kind === 'unavailable') {
      return null;
    }
    await setSetting(LAST_CHECK_KEY, String(now)).catch(() => undefined);
    if (result.kind === 'latest') {
      return null;
    }
    const dismissed = await getSetting(DISMISSED_KEY);
    if (dismissed === result.info.tag) {
      return null;
    }
    return result.info;
  } catch {
    return null;
  }
}

/**
 * Manual check from Settings: bypasses the throttle and any
 * dismissal. When an update is found, clears the throttle clock
 * and dismissal so the home banner shows on return; when the
 * build is already latest, records the check time.
 */
export async function checkForUpdateNow(): Promise<UpdateCheckResult> {
  try {
    const result = await fetchLatestRelease();
    if (result.kind === 'update') {
      await setSetting(LAST_CHECK_KEY, '0').catch(() => undefined);
      await setSetting(DISMISSED_KEY, '').catch(() => undefined);
    } else if (result.kind === 'latest') {
      await setSetting(LAST_CHECK_KEY, String(Date.now())).catch(() => undefined);
    }
    return result;
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function dismissUpdate(tag: string): Promise<void> {
  await setSetting(DISMISSED_KEY, tag).catch(() => undefined);
}

/** Opens a URL in the browser. Kept only as a fallback path. */
export async function openUpdateDownload(url: string): Promise<void> {
  await Linking.openURL(url);
}

const UPDATE_FILE_NAME = 'justscan-update.apk';

function updateCacheFile(): File {
  return new File(Paths.cache, UPDATE_FILE_NAME);
}

/**
 * Downloads the update APK inside the app (with progress).
 * Returns a content:// URI usable by the installer intent.
 */
export async function downloadUpdateApk(
  info: UpdateInfo,
  onProgress: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<string> {
  const dest = updateCacheFile();
  if (dest.exists) {
    dest.delete();
  }
  const file = await File.downloadFileAsync(info.downloadUrl, dest, {
    idempotent: true,
    signal,
    onProgress: (data) => {
      if (data.totalBytes > 0) {
        onProgress(Math.min(1, data.bytesWritten / data.totalBytes));
      }
    },
  });
  if (info.assetSize && file.size !== info.assetSize) {
    throw new Error('Downloaded file is incomplete. Please try again.');
  }
  onProgress(1);
  return file.contentUri ?? file.uri;
}

/** Returns the content URI of a previously downloaded update APK, if present. */
export async function getDownloadedUpdateUri(): Promise<string | null> {
  const file = updateCacheFile();
  if (!file.exists || file.size < 1_000_000) {
    return null;
  }
  return file.contentUri ?? file.uri;
}

/**
 * Opens the Android system installer for a downloaded APK.
 * First use may require the user to allow installs from Just
 * Scan in Android Settings (system security requirement —
 * silent installs are not possible for normal apps).
 */
export async function installDownloadedApk(contentUri: string): Promise<void> {
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    type: 'application/vnd.android.package-archive',
    // FLAG_GRANT_READ_URI_PERMISSION
    flags: 1,
  });
}

/**
 * Opens Android's per-source "install unknown apps" settings for
 * Just Scan, where the user grants the install permission. Used
 * when the installer intent fails (permission not granted yet).
 */
export async function openInstallPermissionSettings(): Promise<void> {
  const packageId = Application.applicationId ?? 'com.studentabhishekkumar.justscan';
  await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.MANAGE_UNKNOWN_APP_SOURCES, {
    data: `package:${packageId}`,
  });
}
