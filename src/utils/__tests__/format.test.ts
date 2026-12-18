import { adjustPaceRange, extractHHmm, formatPace, formatWindDirection, getUvLevelLabel } from '../format';

describe('formatPace (SPEC §5.6)', () => {
  it('formats whole seconds as m:ss', () => {
    expect(formatPace(330)).toBe('5:30');
    expect(formatPace(300)).toBe('5:00');
    expect(formatPace(65)).toBe('1:05');
    expect(formatPace(3600)).toBe('60:00');
    expect(formatPace(6000)).toBe('100:00');
  });

  it('rounds fractional seconds before formatting', () => {
    expect(formatPace(329.6)).toBe('5:30');
    expect(formatPace(329.4)).toBe('5:29');
    expect(formatPace(59.5)).toBe('1:00');
  });

  it('returns --:-- for non-positive or non-finite input', () => {
    expect(formatPace(0)).toBe('--:--');
    expect(formatPace(-1)).toBe('--:--');
    expect(formatPace(Number.NaN)).toBe('--:--');
    expect(formatPace(Number.POSITIVE_INFINITY)).toBe('--:--');
    expect(formatPace(Number.NEGATIVE_INFINITY)).toBe('--:--');
  });
});

describe('adjustPaceRange (SPEC §5.6)', () => {
  it('computes min/max seconds with rounding and joins with an en dash (U+2013)', () => {
    const result = adjustPaceRange(330, [1, 3]);

    expect(result).toEqual({ minSec: 333, maxSec: 340, formattedRange: '5:33\u20135:40' });
    // 分隔符必须是 en dash，两侧无空格，不能是 ASCII hyphen。
    expect([...result.formattedRange][4]).toBe('\u2013');
    expect(result.formattedRange).not.toContain('-');
    expect(result.formattedRange).not.toContain(' ');
  });

  it('handles larger slowdown ranges', () => {
    expect(adjustPaceRange(360, [10, 15])).toEqual({
      minSec: 396,
      maxSec: 414,
      formattedRange: '6:36\u20136:54',
    });
    expect(adjustPaceRange(270, [3, 6])).toEqual({
      minSec: 278,
      maxSec: 286,
      formattedRange: '4:38\u20134:46',
    });
  });

  it('keeps the same pace for a [0, 0] range', () => {
    expect(adjustPaceRange(330, [0, 0])).toEqual({
      minSec: 330,
      maxSec: 330,
      formattedRange: '5:30\u20135:30',
    });
  });

  it('rounds the base pace via Math.round for each bound', () => {
    expect(adjustPaceRange(329.6, [0, 0])).toEqual({
      minSec: 330,
      maxSec: 330,
      formattedRange: '5:30\u20135:30',
    });
    expect(adjustPaceRange(300, [1, 3])).toEqual({
      minSec: 303,
      maxSec: 309,
      formattedRange: '5:03\u20135:09',
    });
  });

  it('returns the invalid placeholder for non-positive or non-finite base pace', () => {
    const invalid = { minSec: 0, maxSec: 0, formattedRange: '--:--' };

    expect(adjustPaceRange(0, [1, 3])).toEqual(invalid);
    expect(adjustPaceRange(-300, [1, 3])).toEqual(invalid);
    expect(adjustPaceRange(Number.NaN, [1, 3])).toEqual(invalid);
    expect(adjustPaceRange(Number.POSITIVE_INFINITY, [1, 3])).toEqual(invalid);
    expect(adjustPaceRange(Number.NEGATIVE_INFINITY, [1, 3])).toEqual(invalid);
  });
});

describe('formatWindDirection (SPEC §5.6)', () => {
  it('maps the 8 cardinal and intercardinal directions', () => {
    expect(formatWindDirection(0)).toBe('北风');
    expect(formatWindDirection(45)).toBe('东北风');
    expect(formatWindDirection(90)).toBe('东风');
    expect(formatWindDirection(135)).toBe('东南风');
    expect(formatWindDirection(180)).toBe('南风');
    expect(formatWindDirection(225)).toBe('西南风');
    expect(formatWindDirection(270)).toBe('西风');
    expect(formatWindDirection(315)).toBe('西北风');
  });

  it('wraps angles outside 0–359 and normalizes negative degrees', () => {
    expect(formatWindDirection(360)).toBe('北风');
    expect(formatWindDirection(720)).toBe('北风');
    expect(formatWindDirection(405)).toBe('东北风');
    expect(formatWindDirection(359)).toBe('北风');
    expect(formatWindDirection(-45)).toBe('西北风');
    expect(formatWindDirection(-90)).toBe('西风');
    expect(formatWindDirection(-180)).toBe('南风');
    expect(formatWindDirection(-225)).toBe('东南风');
    expect(formatWindDirection(-360)).toBe('北风');
  });

  it('rounds to the nearest of 8 sectors at the boundary', () => {
    // Math.round(deg / 45) % 8
    expect(formatWindDirection(22.4)).toBe('北风');
    expect(formatWindDirection(22.5)).toBe('东北风');
    expect(formatWindDirection(337.4)).toBe('西北风');
    expect(formatWindDirection(337.5)).toBe('北风');
    expect(formatWindDirection(112.4)).toBe('东风');
    expect(formatWindDirection(112.5)).toBe('东南风');
  });
});

describe('extractHHmm (SPEC §5.6 / ADR-003)', () => {
  it('extracts HH:mm from local ISO strings without Date/timezone conversion', () => {
    expect(extractHHmm('2026-12-18T07:32')).toBe('07:32');
    expect(extractHHmm('2026-12-18T23:59')).toBe('23:59');
    expect(extractHHmm('2026-01-01T00:00')).toBe('00:00');
  });

  it('ignores trailing seconds when present', () => {
    expect(extractHHmm('2026-12-18T07:32:45')).toBe('07:32');
    expect(extractHHmm('2026-12-18T07:32:45+08:00')).toBe('07:32');
  });

  it('returns --:-- when the string is shorter than 16 characters', () => {
    expect(extractHHmm('')).toBe('--:--');
    expect(extractHHmm('2026-12-18')).toBe('--:--');
    expect(extractHHmm('2026-12-18T07:3')).toBe('--:--');
    expect(extractHHmm('not-a-time')).toBe('--:--');
  });
});

describe('getUvLevelLabel (SPEC §5.5 / ADR-014)', () => {
  it('maps UV index to the unified 4-tier Chinese scale', () => {
    expect(getUvLevelLabel(0)).toBe('低');
    expect(getUvLevelLabel(2.9)).toBe('低');
    expect(getUvLevelLabel(3)).toBe('中等');
    expect(getUvLevelLabel(5.9)).toBe('中等');
    expect(getUvLevelLabel(6)).toBe('高');
    expect(getUvLevelLabel(7.9)).toBe('高');
    expect(getUvLevelLabel(8)).toBe('极高');
    expect(getUvLevelLabel(9.5)).toBe('极高');
    expect(getUvLevelLabel(12)).toBe('极高');
  });

  it('falls back to 低 for non-finite values', () => {
    expect(getUvLevelLabel(Number.NaN)).toBe('低');
    expect(getUvLevelLabel(Number.POSITIVE_INFINITY)).toBe('低');
  });
});
