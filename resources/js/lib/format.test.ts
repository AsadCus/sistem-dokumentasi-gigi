import { describe, expect, it } from 'vitest';
import { ageOn, formatDate, formatScore } from './format';

describe('formatDate', () => {
    it('formats Y-m-d as dd/mm/yyyy', () => {
        expect(formatDate('2026-12-17')).toBe('17/12/2026');
    });

    it('ignores a time part', () => {
        expect(formatDate('2026-12-17T08:00:00')).toBe('17/12/2026');
    });

    it('shows a dash for empty values', () => {
        expect(formatDate(null)).toBe('-');
        expect(formatDate('')).toBe('-');
    });
});

describe('ageOn', () => {
    it('counts whole years and matches the server rule around birthdays', () => {
        expect(ageOn('2016-12-20', '2026-12-17')).toBe(9);
        expect(ageOn('2016-12-20', '2026-12-20')).toBe(10);
        expect(ageOn('2016-12-20', '2026-12-25')).toBe(10);
    });

    it('returns null for missing dates or a birth date after the given date', () => {
        expect(ageOn('', '2026-12-17')).toBeNull();
        expect(ageOn('2027-01-01', '2026-12-17')).toBeNull();
    });
});

describe('formatScore', () => {
    it('uses an Indonesian decimal comma', () => {
        expect(formatScore('2.10')).toBe('2,1');
        expect(formatScore(0)).toBe('0,0');
    });

    it('shows a dash when there is no score', () => {
        expect(formatScore(null)).toBe('-');
    });
});
