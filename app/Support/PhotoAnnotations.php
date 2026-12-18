<?php

namespace App\Support;

/**
 * Free-hand markings on a photo, stored as vector strokes in coordinates relative to the
 * image (0 to 1), so they fit any rendering size:
 *
 *     ['strokes' => [['color' => '#ef4444', 'size' => 0.008, 'points' => [[0.1, 0.2], [0.12, 0.21]]]]]
 *
 * `size` is the stroke width as a fraction of the image width. Colours and sizes are limited to
 * the presets offered in the editor; resources/js/lib/annotations.ts mirrors these values.
 */
final class PhotoAnnotations
{
    public const COLORS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#111827', '#ffffff'];

    public const SIZES = [0.004, 0.008, 0.016];

    public const MAX_STROKES = 300;

    public const MAX_POINTS_PER_STROKE = 2000;

    /**
     * Validation rules for an annotations value under the given key (e.g. "annotations" or "photos.*.annotations").
     *
     * @return array<string, mixed>
     */
    public static function rules(string $key): array
    {
        return [
            $key => ['nullable', 'array:strokes'],
            "{$key}.strokes" => ['array', 'max:'.self::MAX_STROKES],
            "{$key}.strokes.*" => ['array:color,size,points'],
            "{$key}.strokes.*.color" => ['required', 'string', 'in:'.implode(',', self::COLORS)],
            "{$key}.strokes.*.size" => ['required', 'numeric', 'in:'.implode(',', self::SIZES)],
            "{$key}.strokes.*.points" => ['required', 'array', 'min:1', 'max:'.self::MAX_POINTS_PER_STROKE],
            "{$key}.strokes.*.points.*" => ['array', 'size:2'],
            "{$key}.strokes.*.points.*.*" => ['numeric', 'between:0,1'],
        ];
    }

    /**
     * The value to store: null when there is nothing drawn, otherwise only the known keys.
     *
     * @param  array<string, mixed>|null  $annotations
     * @return array{strokes: list<array{color: string, size: float, points: list<array{0: float, 1: float}>}>}|null
     */
    public static function normalize(?array $annotations): ?array
    {
        $strokes = collect($annotations['strokes'] ?? [])
            ->map(fn (array $stroke) => [
                'color' => $stroke['color'],
                'size' => (float) $stroke['size'],
                'points' => array_map(fn (array $point) => [round((float) $point[0], 4), round((float) $point[1], 4)], $stroke['points']),
            ])
            ->values()
            ->all();

        return $strokes === [] ? null : ['strokes' => $strokes];
    }
}
