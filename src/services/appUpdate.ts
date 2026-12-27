import Constants from 'expo-constants';
import * as Application from 'expo-application';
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
 * - Checks at most once every 6 hours, silently: offline/private
 *   repo/no newer release all result in "no update" (never an
 *   error banner, never blocks the app).
 * - A published release newer than the running build shows a
 *   dismissible banner on the home screen; tapping Download
 *   opens the APK asset URL in the browser for manual install
 *   (Android cannot silently install APKs).
 * - Requires the release to be *published* (drafts are invisible
 *   to the API) and reachable without auth: while the repo is
 *   private the GitHub API returns 401 and the check quietly
 *   does nothing. Making releases public (explicit decision)
 *   or switching to EAS Updates is required for phones to see it.
 */

const REPO = 'Student-Abhishekkumar/Just-Scan';
const API_URL = `https://api.github.com/repos/${REPO}/releases/latest`;
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
const LAST_CHECK_KEY = 'update_last_check_ms';
const DISMISSED_KEY = 'update_dismissed_tag';

export interface UpdateInfo {
  tag: string;
  version: string;
  buildNumber: number;
  downloadUrl: string;
  htmlUrl: string;
}

export { CURRENT_BUILD_NUMBER, isNewer, parseReleaseTag } from '@/services/appUpdateVersion';

export function currentVersion(): string {
  return Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? '0.0.0';
}

/**
 * Checks GitHub for a newer published release.
 * Returns update info or null (no update / check failed /
 * throttled / user already dismissed this tag).
 */
export async function checkForUpdate(): Promise<UpdateInfo | null> {
  try {
    const now = Date.now();
    const last = Number((await getSetting(LAST_CHECK_KEY)) ?? 0);
    if (now - last < CHECK_INTERVAL_MS) {
      return null;
    }
    await setSetting(LAST_CHECK_KEY, String(now));

    const res = await fetch(API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'JustScan-Updater',
      },
      signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined,
    });
    if (!res.ok) {
      return null;
    }
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      assets?: { name: string; browser_download_url: string }[];
    };
    const tag = data.tag_name ?? '';
    const parsed = parseReleaseTag(tag);
    if (!parsed || !data.html_url) {
      return null;
    }
    const dismissed = await getSetting(DISMISSED_KEY);
    if (dismissed === tag) {
      return null;
    }
    if (!isNewer(parsed, currentVersion(), CURRENT_BUILD_NUMBER)) {
      return null;
    }
    const apk = (data.assets ?? []).find((a) => a.name.toLowerCase().endsWith('.apk'));
    return {
      tag,
      version: parsed.version.join('.'),
      buildNumber: parsed.build,
      downloadUrl: apk?.browser_download_url ?? data.html_url,
      htmlUrl: data.html_url,
    };
  } catch {
    return null;
  }
}

export async function dismissUpdate(tag: string): Promise<void> {
  await setSetting(DISMISSED_KEY, tag).catch(() => undefined);
}

export async function openUpdateDownload(url: string): Promise<void> {
  await Linking.openURL(url);
}
