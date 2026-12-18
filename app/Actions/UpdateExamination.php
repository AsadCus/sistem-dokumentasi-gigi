<?php

namespace App\Actions;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\User;
use App\Support\PhotoAnnotations;
use App\Support\TemporaryPhotos;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use LogicException;
use Throwable;

/**
 * Brings an examination to the state sent by the edit form, in one transaction: its details,
 * its folder tree (kept folders by id, new ones created, the rest removed) and its photos (kept
 * photos moved, re-noted or re-ordered, new uploads stored, the rest deleted with their files).
 */
class UpdateExamination
{
    /**
     * @param  array<string, mixed>  $data  validated UpdateExaminationRequest data
     */
    public function handle(User $user, Examination $examination, array $data): Examination
    {
        $newPhotos = new StoreExaminationPhoto;
        $removedFiles = [];

        try {
            DB::transaction(function () use ($user, $examination, $data, $newPhotos, &$removedFiles) {
                $folders = $data['folders'] ?? [];

                $examination->update([
                    'examined_at' => $data['examined_at'],
                    'php_score' => $folders === [] ? ($data['php_score'] ?? null) : null,
                    'notes' => $data['notes'] ?? null,
                ]);

                $folderIds = $this->syncFolders($examination, $folders);

                $existingPhotos = $examination->photos()->get()->keyBy('id');
                $keptPhotoIds = [];

                foreach ($data['photos'] ?? [] as $order => $photo) {
                    $attributes = [
                        'folder_id' => isset($photo['folder_key']) ? $folderIds[$photo['folder_key']] : null,
                        'notes' => $photo['notes'] ?? null,
                        'sort_order' => $order,
                        'annotations' => PhotoAnnotations::normalize($photo['annotations'] ?? null),
                    ];

                    if (! empty($photo['id'])) {
                        $existingPhotos[$photo['id']]->update($attributes);
                        $keptPhotoIds[] = $photo['id'];
                    } else {
                        $newPhotos->handle(TemporaryPhotos::path($user, $photo['token']), $examination, [
                            ...$attributes,
                            'original_name' => $photo['original_name'] ?? null,
                        ]);
                    }
                }

                $existingPhotos->except($keptPhotoIds)->each(function (ExaminationPhoto $photo) use (&$removedFiles) {
                    array_push($removedFiles, ...array_filter([$photo->path, $photo->thumb_path]));
                    $photo->delete();
                });

                $examination->folders()->whereNotIn('id', array_values($folderIds))->get()->each->delete();
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($newPhotos->writtenPaths);

            throw $exception;
        }

        // Only once the change is committed: removed photos lose their files, used uploads are cleared.
        Storage::disk('local')->delete($removedFiles);
        foreach ($data['photos'] ?? [] as $photo) {
            if (empty($photo['id']) && isset($photo['token'])) {
                TemporaryPhotos::delete($user, $photo['token']);
            }
        }

        return $examination->refresh();
    }

    /**
     * Saves folders parents-first, with each folder's final depth worked out from the submitted
     * tree (a subfolder's depth changes when an ancestor moves, even if its own parent does not).
     *
     * @param  list<array{key: string, id?: ?int, parent_key?: ?string, name: string, php_score?: ?string}>  $folders
     * @return array<string, int> folder key => folder id
     */
    private function syncFolders(Examination $examination, array $folders): array
    {
        $existing = $examination->folders()->get()->keyBy('id');
        $ids = [];
        $depths = [];
        $pending = $folders;

        while ($pending !== []) {
            $remaining = count($pending);

            foreach ($pending as $index => $folder) {
                $parentKey = $folder['parent_key'] ?? null;

                if ($parentKey !== null && ! isset($ids[$parentKey])) {
                    continue;
                }

                $depths[$folder['key']] = $parentKey === null ? 1 : $depths[$parentKey] + 1;
                $attributes = [
                    'parent_id' => $parentKey === null ? null : $ids[$parentKey],
                    'name' => $folder['name'],
                    'php_score' => $folder['php_score'] ?? null,
                    'sort_order' => $index,
                ];

                if (! empty($folder['id'])) {
                    /** @var ExaminationFolder $model */
                    $model = $existing[$folder['id']];
                    $model->fill($attributes);
                    $model->depth = $depths[$folder['key']];
                    $model->save();
                } else {
                    $model = $examination->folders()->create($attributes);
                }

                $ids[$folder['key']] = $model->id;
                unset($pending[$index]);
            }

            if (count($pending) === $remaining) {
                throw new LogicException('Folder tree has a missing or circular parent.');
            }
        }

        return $ids;
    }
}
