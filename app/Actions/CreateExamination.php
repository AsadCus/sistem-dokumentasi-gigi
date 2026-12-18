<?php

namespace App\Actions;

use App\Models\Examination;
use App\Models\Respondent;
use App\Models\User;
use App\Support\PhotoAnnotations;
use App\Support\TemporaryPhotos;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use LogicException;
use Throwable;

/**
 * Saves a complete examination in one transaction: the respondent (new, or an
 * existing one with updated details), the examination, its folder tree and its photos.
 * If anything fails, nothing is saved and no photo files are left behind.
 */
class CreateExamination
{
    /**
     * @param  array<string, mixed>  $data  validated StoreExaminationRequest data
     */
    public function handle(User $user, array $data): Examination
    {
        $photos = new StoreExaminationPhoto;

        try {
            $examination = DB::transaction(function () use ($user, $data, $photos) {
                $respondent = $this->saveRespondent($user, $data);
                $folders = $data['folders'] ?? [];

                $examination = $respondent->examinations()->create([
                    'examined_at' => $data['examined_at'],
                    // With folders, the PHP Index belongs to the first-level folders instead.
                    'php_score' => $folders === [] ? ($data['php_score'] ?? null) : null,
                    'notes' => $data['notes'] ?? null,
                    'created_by' => $user->id,
                ]);

                $folderIds = $this->createFolders($examination, $folders);

                foreach ($data['photos'] ?? [] as $order => $photo) {
                    $photos->handle(TemporaryPhotos::path($user, $photo['token']), $examination, [
                        'folder_id' => isset($photo['folder_key']) ? $folderIds[$photo['folder_key']] : null,
                        'notes' => $photo['notes'] ?? null,
                        'sort_order' => $order,
                        'original_name' => $photo['original_name'] ?? null,
                        'annotations' => PhotoAnnotations::normalize($photo['annotations'] ?? null),
                    ]);
                }

                return $examination;
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($photos->writtenPaths);

            throw $exception;
        }

        foreach ($data['photos'] ?? [] as $photo) {
            TemporaryPhotos::delete($user, $photo['token']);
        }

        return $examination;
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function saveRespondent(User $user, array $data): Respondent
    {
        $details = $data['respondent'];
        $details['location_id'] = ResolveLocation::handle($details['location_id'] ?? null, $details['location_name'] ?? null);
        unset($details['location_name']);

        if (! empty($data['respondent_id'])) {
            $respondent = Respondent::findOrFail($data['respondent_id']);
            Gate::forUser($user)->authorize('update', $respondent);
            $respondent->update($details);

            return $respondent;
        }

        return Respondent::create([...$details, 'created_by' => $user->id]);
    }

    /**
     * Creates folders parents-first. Each folder's sort order is its position in the list.
     *
     * @param  list<array{key: string, parent_key: ?string, name: string, php_score?: ?string}>  $folders
     * @return array<string, int> folder key => folder id
     */
    private function createFolders(Examination $examination, array $folders): array
    {
        $ids = [];
        $pending = $folders;

        while ($pending !== []) {
            $remaining = count($pending);

            foreach ($pending as $index => $folder) {
                $parentKey = $folder['parent_key'] ?? null;

                if ($parentKey !== null && ! isset($ids[$parentKey])) {
                    continue;
                }

                $ids[$folder['key']] = $examination->folders()->create([
                    'parent_id' => $parentKey !== null ? $ids[$parentKey] : null,
                    'name' => $folder['name'],
                    'php_score' => $folder['php_score'] ?? null,
                    'sort_order' => array_search($folder, $folders, true),
                ])->id;

                unset($pending[$index]);
            }

            if (count($pending) === $remaining) {
                throw new LogicException('Folder tree has a missing or circular parent.');
            }
        }

        return $ids;
    }
}
