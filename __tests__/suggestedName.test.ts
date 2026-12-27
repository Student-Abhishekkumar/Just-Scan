import { describe, expect, it } from '@jest/globals';
import {
  defaultDocumentName,
  isValidName,
  sanitizeName,
  suggestNameFromText,
} from '../src/services/suggestedName';

describe('sanitizeName', () => {
  it('removes invalid characters and collapses whitespace', () => {
    expect(sanitizeName('A/B: C*D')).toBe('A B C D');
  });
  it('trims surrounding whitespace', () => {
    expect(sanitizeName('  Receipt  ')).toBe('Receipt');
  });
});

describe('isValidName', () => {
  it('rejects empty and invalid names', () => {
    expect(isValidName('')).toBe(false);
    expect(isValidName('   ')).toBe(false);
    expect(isValidName('a/b')).toBe(false);
    expect(isValidName('My Document')).toBe(true);
  });
});

describe('suggestNameFromText', () => {
  const now = new Date(2026, 11, 25);
  it('uses the first meaningful OCR line', () => {
    expect(suggestNameFromText('\n\n  Invoice #42\nTotal due', now)).toBe('Invoice #42');
  });
  it('falls back to a dated scan name without text', () => {
    expect(suggestNameFromText('', now)).toBe('Scan 2026-12-25');
    expect(suggestNameFromText(null, now)).toBe('Scan 2026-12-25');
  });
  it('keeps Devanagari text', () => {
    expect(suggestNameFromText('रसीद संख्या १२३\nकुल राशि', now)).toBe('रसीद संख्या १२३');
  });
});

describe('defaultDocumentName', () => {
  it('formats the date', () => {
    expect(defaultDocumentName(new Date(2026, 0, 5))).toBe('Scan 2026-01-05');
  });
});
