import { describe, expect, it } from 'vitest';
import { addPoint, clampPoint, hasStrokes, svgPoints } from './annotations';

describe('annotations', () => {
    it('keeps points inside the photo and rounds them', () => {
        expect(clampPoint(-0.2, 1.4)).toEqual([0, 1]);
        expect(clampPoint(0.123456, 0.5)).toEqual([0.1235, 0.5]);
    });

    it('skips points that are too close to the previous one', () => {
        const start = addPoint([], [0.5, 0.5], 0.01);
        expect(addPoint(start, [0.505, 0.5], 0.01)).toBe(start);
        expect(addPoint(start, [0.52, 0.5], 0.01)).toEqual([
            [0.5, 0.5],
            [0.52, 0.5],
        ]);
    });

    it('scales points to the rendered image size', () => {
        expect(
            svgPoints(
                {
                    color: '#ef4444',
                    size: 0.008,
                    points: [
                        [0.5, 0.25],
                        [1, 1],
                    ],
                },
                800,
                600,
            ),
        ).toBe('400,150 800,600');
    });

    it('treats a drawing without strokes as no markings', () => {
        expect(hasStrokes(null)).toBe(false);
        expect(hasStrokes({ strokes: [] })).toBe(false);
        expect(hasStrokes({ strokes: [{ color: '#ef4444', size: 0.008, points: [[0, 0]] }] })).toBe(true);
    });
});
