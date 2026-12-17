import { describe, expect, it } from 'vitest';
import { phpCategory } from './php-index';

describe('phpCategory', () => {
    it('matches the server ranges', () => {
        expect(phpCategory('0')).toBe('Sangat Baik');
        expect(phpCategory('1.7')).toBe('Baik');
        expect(phpCategory('1.8')).toBe('Sedang');
        expect(phpCategory('2.1')).toBe('Sedang');
        expect(phpCategory('3.5')).toBe('Buruk');
    });

    it('returns null for empty or out-of-range scores', () => {
        expect(phpCategory('')).toBeNull();
        expect(phpCategory('6')).toBeNull();
        expect(phpCategory('abc')).toBeNull();
    });
});
