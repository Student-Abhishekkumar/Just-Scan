import { describe, expect, it } from '@jest/globals';
import { isNewer, parseReleaseTag } from '../src/services/appUpdateVersion';

describe('parseReleaseTag', () => {
  it('parses production tags', () => {
    expect(parseReleaseTag('v1.0.0')).toEqual({ version: [1, 0, 0], build: 0 });
    expect(parseReleaseTag('v2.3.1')).toEqual({ version: [2, 3, 1], build: 0 });
  });
  it('parses test tags', () => {
    expect(parseReleaseTag('v1.0.0-test.3')).toEqual({ version: [1, 0, 0], build: 3 });
  });
  it('rejects malformed tags', () => {
    expect(parseReleaseTag('release-1')).toBeNull();
    expect(parseReleaseTag('v1.0')).toBeNull();
    expect(parseReleaseTag('')).toBeNull();
  });
});

describe('isNewer', () => {
  it('detects newer test builds of the same version', () => {
    expect(isNewer({ version: [1, 0, 0], build: 4 }, '1.0.0', 3)).toBe(true);
    expect(isNewer({ version: [1, 0, 0], build: 3 }, '1.0.0', 3)).toBe(false);
    expect(isNewer({ version: [1, 0, 0], build: 2 }, '1.0.0', 3)).toBe(false);
  });
  it('treats production as newer than any test build', () => {
    expect(isNewer({ version: [1, 0, 0], build: 0 }, '1.0.0', 3)).toBe(true);
    expect(isNewer({ version: [1, 0, 0], build: 0 }, '1.0.0', 0)).toBe(false);
  });
  it('compares semver first', () => {
    expect(isNewer({ version: [1, 1, 0], build: 0 }, '1.0.0', 3)).toBe(true);
    expect(isNewer({ version: [0, 9, 9], build: 99 }, '1.0.0', 0)).toBe(false);
  });
});
