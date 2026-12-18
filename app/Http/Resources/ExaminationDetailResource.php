<?php

namespace App\Http\Resources;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

/**
 * An examination with its respondent, folder tree and photos, as shown on the detail
 * page and in the Storage Data side panel.
 *
 * @mixin Examination
 */
class ExaminationDetailResource extends JsonResource
{
    public static function loadRelations(Examination $examination): Examination
    {
        return $examination->load([
            'respondent.location:id,name',
            'creator:id,name',
            'folders' => fn ($folders) => $folders->orderBy('sort_order'),
            'photos' => fn ($photos) => $photos->orderBy('sort_order'),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $photosByFolder = $this->photos->groupBy(fn (ExaminationPhoto $photo) => $photo->folder_id ?? 'root');
        $foldersByParent = $this->folders->groupBy(fn (ExaminationFolder $folder) => $folder->parent_id ?? 'root');

        return [
            'examination' => [
                'id' => $this->id,
                'examined_at' => $this->examined_at->toDateString(),
                'age' => $this->respondentAge(),
                'php_score' => $this->php_score,
                'php_category' => $this->php_category?->label(),
                'notes' => $this->notes,
                'created_by' => $this->creator?->name,
                'photos_count' => $this->photos->count(),
                'folders_count' => $this->folders->count(),
            ],
            'respondent' => RespondentResource::make($this->respondent)->resolve(),
            'folders' => $this->folderTree($foldersByParent, $photosByFolder, 'root'),
            'photos' => self::photoData($photosByFolder->get('root', collect())),
        ];
    }

    /**
     * @param  Collection<int, ExaminationPhoto>  $photos
     * @return list<array<string, mixed>>
     */
    public static function photoData(Collection $photos): array
    {
        return $photos->map(fn (ExaminationPhoto $photo) => [
            'id' => $photo->id,
            'notes' => $photo->notes,
            'original_name' => $photo->original_name,
            'width' => $photo->width,
            'height' => $photo->height,
            'url' => route('photos.show', $photo),
            'thumb_url' => route('photos.show', [$photo, 'thumb']),
            'download_url' => route('photos.download', $photo),
            'annotations_url' => route('photos.annotations.update', $photo),
            'annotations' => $photo->annotations,
        ])->values()->all();
    }

    /**
     * @param  Collection<int|string, Collection<int, ExaminationFolder>>  $foldersByParent
     * @param  Collection<int|string, Collection<int, ExaminationPhoto>>  $photosByFolder
     * @return list<array<string, mixed>>
     */
    private function folderTree(Collection $foldersByParent, Collection $photosByFolder, int|string $parent): array
    {
        return $foldersByParent->get($parent, collect())->map(fn (ExaminationFolder $folder) => [
            'id' => $folder->id,
            'name' => $folder->name,
            'depth' => $folder->depth,
            'php_score' => $folder->php_score,
            'php_category' => $folder->php_category?->label(),
            'photos' => self::photoData($photosByFolder->get($folder->id, collect())),
            'children' => $this->folderTree($foldersByParent, $photosByFolder, $folder->id),
        ])->values()->all();
    }
}
