/**
 * units.test.ts
 *
 * Unit tests for formatting utility functions used throughout the UI.
 */
import { describe, expect, it } from 'vitest';
import { formatCurrencyEur, formatTemp, formatWind } from './units';

describe('formatTemp', () => {
  it('formats Celsius in metric mode', () => {
    expect(formatTemp(20, 'metric')).toBe('20.0°C');
  });

  it('converts to Fahrenheit in nautical mode', () => {
    expect(formatTemp(0, 'nautical')).toBe('32.0°F');
    expect(formatTemp(100, 'nautical')).toBe('212.0°F');
  });

  it('returns "—" for null', () => {
    expect(formatTemp(null, 'metric')).toBe('—');
  });

  it('returns "—" for undefined', () => {
    expect(formatTemp(undefined, 'metric')).toBe('—');
  });
});

describe('formatWind', () => {
  it('converts km/h to meters per second in metric mode', () => {
    expect(formatWind(36, 'metric')).toBe('10.0 m/s');
  });

  it('converts to knots in nautical mode', () => {
    // 36 km/h * 0.539957 ≈ 19.4 kn
    expect(formatWind(36, 'nautical')).toMatch(/19\.\d kn/);
  });

  it('returns "—" for null', () => {
    expect(formatWind(null, 'metric')).toBe('—');
  });

  it('returns "—" for undefined', () => {
    expect(formatWind(undefined, 'nautical')).toBe('—');
  });
});

describe('formatCurrencyEur', () => {
  it('formats integer amounts as EUR', () => {
    const result = formatCurrencyEur(4500);
    // Should contain €, 4 and 500 regardless of locale grouping separator
    expect(result).toMatch(/€/);
    expect(result).toMatch(/4.?500/);
  });

  it('formats zero as €0', () => {
    const result = formatCurrencyEur(0);
    expect(result).toMatch(/€/);
    expect(result).toMatch(/0/);
  });

  it('rounds to no decimal places', () => {
    const result = formatCurrencyEur(1234.99);
    expect(result).not.toMatch(/\.\d{2}/);
  });
});
