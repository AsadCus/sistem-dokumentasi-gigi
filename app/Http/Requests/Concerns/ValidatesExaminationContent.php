<?php

namespace App\Http\Requests\Concerns;

use App\Models\ExaminationFolder;
use App\Support\PhotoAnnotations;
use App\Support\TemporaryPhotos;
use Illuminate\Validation\Validator;

/**
 * The examination content shared by the create and edit forms: date, PHP Index, notes, and the
 * folder tree and photos. Folders arrive as a flat list with client-side keys (`key`, `parent_key`);
 * photos point at a folder by key and either at a temporary upload (`token`, new photos) or, when
 * editing, at an existing photo (`id`).
 */
trait ValidatesExaminationContent
{
    /**
     * @return array<string, mixed>
     */
    protected function contentRules(): array
    {
        return [
            'examined_at' => ['required', 'date', 'before_or_equal:today'],
            'php_score' => ['nullable', 'numeric', 'min:0', 'max:5', 'decimal:0,2'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'folders' => ['array', 'max:50'],
            'folders.*.key' => ['required', 'string', 'max:50', 'distinct'],
            'folders.*.parent_key' => ['nullable', 'string', 'max:50'],
            'folders.*.name' => ['required', 'string', 'max:100'],
            'folders.*.php_score' => ['nullable', 'numeric', 'min:0', 'max:5', 'decimal:0,2'],
            'photos' => ['array', 'max:100'],
            'photos.*.folder_key' => ['nullable', 'string', 'max:50'],
            'photos.*.notes' => ['nullable', 'string', 'max:1000'],
            'photos.*.original_name' => ['nullable', 'string', 'max:255'],
            ...PhotoAnnotations::rules('photos.*.annotations'),
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function contentAttributes(): array
    {
        return [
            'examined_at' => 'tanggal pemeriksaan',
            'php_score' => 'PHP Index',
            'notes' => 'catatan',
            'folders.*.name' => 'nama folder',
            'folders.*.php_score' => 'PHP Index folder',
            'photos.*.notes' => 'catatan foto',
        ];
    }

    /**
     * @return list<callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $this->validateFolderTree($validator);
                $this->validatePhotos($validator);
            },
        ];
    }

    private function validateFolderTree(Validator $validator): void
    {
        $folders = collect($this->input('folders', []));
        $parents = $folders->pluck('parent_key', 'key');

        foreach ($folders as $index => $folder) {
            $depth = 1;
            $parentKey = $folder['parent_key'] ?? null;

            while ($parentKey !== null) {
                if (! $parents->has($parentKey) || $depth > ExaminationFolder::MAX_DEPTH) {
                    break;
                }
                $depth++;
                $parentKey = $parents[$parentKey];
            }

            if ($parentKey !== null && ! $parents->has($parentKey)) {
                $validator->errors()->add("folders.{$index}.parent_key", 'Folder induk tidak ditemukan.');
            } elseif ($depth > ExaminationFolder::MAX_DEPTH) {
                $validator->errors()->add("folders.{$index}.parent_key", 'Folder hanya bisa bertingkat sampai '.ExaminationFolder::MAX_DEPTH.' level.');
            }
        }
    }

    private function validatePhotos(Validator $validator): void
    {
        $folderKeys = collect($this->input('folders', []))->pluck('key');

        foreach ($this->input('photos', []) as $index => $photo) {
            $folderKey = $photo['folder_key'] ?? null;

            if ($folderKey !== null && ! $folderKeys->contains($folderKey)) {
                $validator->errors()->add("photos.{$index}.folder_key", 'Folder untuk foto ini tidak ditemukan.');
            }

            // New photos must point at an upload of this user; existing photos (with an id) need no upload.
            if (empty($photo['id']) && TemporaryPhotos::path($this->user(), (string) ($photo['token'] ?? '')) === null) {
                $validator->errors()->add("photos.{$index}.token", 'Foto belum selesai diunggah atau sudah kedaluwarsa. Hapus lalu unggah ulang foto ini.');
            }
        }
    }
}
