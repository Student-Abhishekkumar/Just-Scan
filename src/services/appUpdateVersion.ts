/** Pure version helpers for the update check. No native imports. */

/** Increment for every test build (v1.0.0-test.<n>); 0 = production. */
export const CURRENT_BUILD_NUMBER = 12;

export type Semver = [number, number, number];

export function parseReleaseTag(tag: string): { version: Semver; build: number } | null {
  const m = /^v(\d+)\.(\d+)\.(\d+)(?:-test\.(\d+))?$/.exec(tag.trim());
  if (!m) return null;
  return {
    version: [Number(m[1]), Number(m[2]), Number(m[3])],
    build: m[4] ? Number(m[4]) : 0,
  };
}

function compareSemver(a: Semver, b: Semver): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/**
 * Is `candidate` newer than the running build?
 * Production (build 0) of the same version counts as newer
 * than any test build of that version.
 */
export function isNewer(
  candidate: { version: Semver; build: number },
  currentVersion: string,
  currentBuild: number,
): boolean {
  const cur = currentVersion.split('.').map((n) => Number.parseInt(n, 10) || 0) as Semver;
  const cmp = compareSemver(candidate.version, cur);
  if (cmp !== 0) return cmp > 0;
  if (candidate.build === 0 && currentBuild > 0) return true;
  return candidate.build > currentBuild;
}
