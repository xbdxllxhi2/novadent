import { describe, expect, it } from 'vitest';
import {
  ageFromBirthDate,
  formatDate,
  formatMoney,
  formatPhone,
  normalizePhone,
  isWithin,
  localDays,
  parseDateLike,
  timeZoneLabel,
  toIsoDate,
} from './formats';

describe('formatMoney', () => {
  it('rounds to integers, groups thousands and appends the unit', () => {
    const fr = formatMoney(24750, 'fr-MR', 'MRU');
    expect(fr.replace(/[\s  ]/g, '')).toBe('24750MRU');
    expect(formatMoney(999.6, 'en-MR', 'MRU').replace(/[\s  ]/g, '')).toBe('1,000MRU');
  });

  it('uses Latin digits in Arabic', () => {
    const ar = formatMoney(1500, 'ar-MR-u-nu-latn', 'أ.م');
    expect(/1[ \s.,]?500/.test(ar)).toBe(true);
    expect(/[٠-٩]/.test(ar)).toBe(false);
  });
});

describe('phone helpers', () => {
  it('formats E.164 and local numbers', () => {
    expect(formatPhone('+22245251010')).toBe('+222 45 25 10 10');
    expect(formatPhone('45251010')).toBe('+222 45 25 10 10');
    expect(formatPhone('123')).toBe('123');
  });

  it('normalizes to E.164 or rejects', () => {
    expect(normalizePhone('45 25 10 10')).toBe('+22245251010');
    expect(normalizePhone('+222 45251010')).toBe('+22245251010');
    expect(normalizePhone('4525')).toBeNull();
  });
});

describe('dates', () => {
  it('parses YYYY-MM-DD as a local date', () => {
    const d = parseDateLike('2026-03-05')!;
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(2);
    expect(d.getDate()).toBe(5);
    expect(toIsoDate(d)).toBe('2026-03-05');
  });

  it('formats with the locale and returns empty for bad input', () => {
    expect(formatDate('2026-03-05', 'en-MR', 'short')).toContain('2026');
    expect(formatDate('2026-12-04', 'fr-MR', 'short')).toMatch(/^ven. 4 déc. 2026$/);
    expect(formatDate('2026-12-04', 'fr-MR', 'birth')).toBe('4 décembre 2026');
    expect(formatDate('nope', 'fr-MR')).toBe('');
    expect(formatDate(null, 'fr-MR')).toBe('');
  });

  it('always gives times their timezone', () => {
    const at = (offset: number) => ({ getTimezoneOffset: () => offset }) as Date;
    expect([0, -60, 180, -330].map((o) => timeZoneLabel(at(o)))).toEqual([
      'GMT+0',
      'GMT+1',
      'GMT-3',
      'GMT+5:30',
    ]);
    expect(formatDate(new Date(2026, 2, 5, 9, 5), 'fr-MR', 'time')).toMatch(/^09:05 .?GMT[+-]\d/);
    expect(formatDate('2026-03-05', 'fr-MR', 'short')).not.toContain('GMT');
  });

  it('turns local days into the instants that bound them', () => {
    const day = localDays(new Date(2026, 2, 5, 15, 30));
    expect(day.from).toBe(new Date(2026, 2, 5).toISOString());
    expect(day.to).toBe(new Date(2026, 2, 6).toISOString());
    expect(isWithin(new Date(2026, 2, 5, 23, 59).toISOString(), day)).toBe(true);
    expect(isWithin(new Date(2026, 2, 6).toISOString(), day)).toBe(false);
  });

  it('computes age', () => {
    expect(ageFromBirthDate('2000-06-15', new Date(2026, 5, 14))).toBe(25);
    expect(ageFromBirthDate('2000-06-15', new Date(2026, 5, 15))).toBe(26);
    expect(ageFromBirthDate(null)).toBeNull();
  });
});
