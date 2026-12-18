<?php

namespace App\Actions;

use App\Models\Examination;
use App\Models\ExaminationPhoto;
use App\Support\TemporaryPhotos;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Intervention\Image\ImageManager;

/**
 * Turns an uploaded file into a stored examination photo: re-encoded as JPEG with
 * the orientation applied and all metadata (including GPS) removed, scaled down
 * to a sensible size, with a thumbnail. Files go to the private disk only.
 */
class StoreExaminationPhoto
{
    public const MAX_DIMENSION = 2560;

    public const THUMB_DIMENSION = 480;

    /** @var list<string> Files written by this instance, so a failed save can remove them. */
    public array $writtenPaths = [];

    /**
     * @param  array{folder_id: ?int, notes: ?string, sort_order: int, original_name: ?string, annotations?: ?array<string, mixed>}  $attributes
     */
    public function handle(string $temporaryPath, Examination $examination, array $attributes): ExaminationPhoto
    {
        $disk = Storage::disk('local');
        $images = ImageManager::gd(autoOrientation: true, decodeAnimation: false, strip: true);

        $image = $images->read(TemporaryPhotos::disk()->get($temporaryPath));
        $image->scaleDown(self::MAX_DIMENSION, self::MAX_DIMENSION);
        $full = (string) $image->toJpeg(85);
        $width = $image->width();
        $height = $image->height();

        $image->scaleDown(self::THUMB_DIMENSION, self::THUMB_DIMENSION);
        $thumb = (string) $image->toJpeg(75);

        $name = Str::uuid().'.jpg';
        $path = "photos/{$examination->id}/{$name}";
        $thumbPath = "photos/{$examination->id}/thumbs/{$name}";

        $disk->put($path, $full);
        $this->writtenPaths[] = $path;
        $disk->put($thumbPath, $thumb);
        $this->writtenPaths[] = $thumbPath;

        return $examination->photos()->create([
            'folder_id' => $attributes['folder_id'],
            'path' => $path,
            'thumb_path' => $thumbPath,
            'original_name' => $attributes['original_name'],
            'mime' => 'image/jpeg',
            'size' => strlen($full),
            'width' => $width,
            'height' => $height,
            'notes' => $attributes['notes'],
            'annotations' => $attributes['annotations'] ?? null,
            'sort_order' => $attributes['sort_order'],
        ]);
    }
}
