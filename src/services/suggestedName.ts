/**
 * Pure helpers for document names. No native calls — unit-testable.
 */

/** Characters that cannot appear in a display/file name. */
export const INVALID_NAME_CHARS = /[/\\:*?"<>|]/;

export function sanitizeName(raw: string): string {
  // Global replace (all occurrences); INVALID_NAME_CHARS stays
  // non-global so .test() in isValidName remains stateless.
  return raw.replace(/[/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function isValidName(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && !INVALID_NAME_CHARS.test(trimmed);
}

function fallbackName(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `Scan ${y}-${m}-${d}`;
}

/**
 * Proposes a document name from OCR text: first meaningful line,
 * sanitised and truncated. Falls back to a dated "Scan …" name.
 */
export function suggestNameFromText(text: string | null | undefined, now: Date = new Date()): string {
  if (text) {
    const lines = text
      .split(/\r?\n/)
      .map((l) => sanitizeName(l))
      .filter((l) => /[\p{L}\p{N}]/u.test(l) && l.length >= 3);
    const first = lines[0];
    if (first) {
      return first.length > 48 ? `${first.slice(0, 48).trimEnd()}...` : first;
    }
  }
  return fallbackName(now);
}

export function defaultDocumentName(now: Date = new Date()): string {
  return fallbackName(now);
}
