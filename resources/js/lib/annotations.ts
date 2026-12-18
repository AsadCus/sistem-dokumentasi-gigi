/**
 * Free-hand markings on a photo. Points are relative to the image (0 to 1) and `size` is the stroke
 * width as a fraction of the image width, so markings fit any rendering size. Mirrors App\Support\PhotoAnnotations.
 */

export type Point = [number, number];

export type Stroke = {
    color: string;
    size: number;
    points: Point[];
};

export type Annotations = {
    strokes: Stroke[];
};

/** Preset colours: one tap, no colour picker. */
export const COLORS = [
    { value: '#ef4444', label: 'Merah' },
    { value: '#facc15', label: 'Kuning' },
    { value: '#22c55e', label: 'Hijau' },
    { value: '#3b82f6', label: 'Biru' },
    { value: '#111827', label: 'Hitam' },
    { value: '#ffffff', label: 'Putih' },
] as const;

export const SIZES = [
    { value: 0.004, label: 'Tipis' },
    { value: 0.008, label: 'Sedang' },
    { value: 0.016, label: 'Tebal' },
] as const;

export function hasStrokes(annotations: Annotations | null | undefined): annotations is Annotations {
    return Boolean(annotations && annotations.strokes.length > 0);
}

/** Keeps a point inside the photo and rounds it, which keeps stored strokes small. */
export function clampPoint(x: number, y: number): Point {
    const clamp = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;

    return [clamp(x), clamp(y)];
}

/**
 * Adds a point to a stroke being drawn unless it is closer than `minDistance` to the last one,
 * so a slow finger does not produce thousands of nearly identical points.
 */
export function addPoint(points: Point[], point: Point, minDistance: number): Point[] {
    const last = points[points.length - 1];

    if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < minDistance) {
        return points;
    }

    return [...points, point];
}

/** SVG `points` attribute for a stroke on an image of the given size. */
export function svgPoints(stroke: Stroke, width: number, height: number): string {
    return stroke.points.map(([x, y]) => `${x * width},${y * height}`).join(' ');
}
