<?php

namespace App\Actions;

use App\Models\ExaminationPhoto;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\Geometry\Factories\CircleFactory;
use Intervention\Image\Geometry\Factories\LineFactory;
use Intervention\Image\ImageManager;

/**
 * Produces the downloadable JPEG of a photo with its markings drawn in. The stored original
 * is only read, never changed.
 */
class RenderAnnotatedPhoto
{
    public function handle(ExaminationPhoto $photo): string
    {
        $image = ImageManager::gd()->read(Storage::disk('local')->get($photo->path));
        $width = $image->width();
        $height = $image->height();

        foreach ($photo->annotations['strokes'] ?? [] as $stroke) {
            $thickness = max(1, (int) round($stroke['size'] * $width));
            $points = array_map(fn (array $point) => [(int) round($point[0] * $width), (int) round($point[1] * $height)], $stroke['points']);

            foreach ($points as $index => [$x, $y]) {
                // Round dots at every point give round line caps and joins.
                $image->drawCircle($x, $y, function (CircleFactory $circle) use ($stroke, $thickness) {
                    $circle->diameter($thickness);
                    $circle->background($stroke['color']);
                });

                if ($index > 0) {
                    [$fromX, $fromY] = $points[$index - 1];
                    $image->drawLine(function (LineFactory $line) use ($stroke, $thickness, $fromX, $fromY, $x, $y) {
                        $line->from($fromX, $fromY);
                        $line->to($x, $y);
                        $line->color($stroke['color']);
                        $line->width($thickness);
                    });
                }
            }
        }

        return (string) $image->toJpeg(90);
    }
}
