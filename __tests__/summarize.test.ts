import { describe, expect, it } from '@jest/globals';
import { summarizeText } from '../src/services/summarize';

describe('summarizeText', () => {
  it('returns short text unchanged', () => {
    expect(summarizeText('Hello world.')).toBe('Hello world.');
  });
  it('returns empty for empty text', () => {
    expect(summarizeText('')).toBe('');
    expect(summarizeText('   ')).toBe('');
  });
  it('prefers sentences with frequent keywords', () => {
    const text = [
      'The cat sat quietly on the warm mat in the sun.',
      'Dogs barked loudly at the passing train near the station.',
      'The cat slept beside the warm mat all afternoon long.',
      'A bicycle leaned against the station fence nearby.',
      'The warm mat dried slowly in the afternoon sun outside.',
      'Passing trains shook the station windows every hour.',
    ].join(' ');
    const summary = summarizeText(text, 2);
    expect(summary).toContain('cat');
    expect(summary).toContain('warm mat');
    expect(summary.length).toBeLessThan(text.length);
  });
});
