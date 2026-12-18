<?php

namespace App\Http\Requests;

use App\Models\ExaminationFolder;
use App\Support\PhotoAnnotations;
use App\Support\TemporaryPhotos;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

/**
 * A whole examination as sent by the input form. Folders arrive as a flat list with
 * client-side keys (`key`, `parent_key`); photos reference a folder by key and a
 * temporary upload by token.
 */
class StoreExaminationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'respondent_id' => ['nullable', 'integer', Rule::exists('respondents', 'id')->withoutTrashed()],
            'respondent' => ['required', 'array'],
            ...RespondentRequest::fieldRules('respondent.'),
            'examined_at' => ['required', 'date', 'before_or_equal:today'],
            'php_score' => ['nullable', 'numeric', 'min:0', 'max:5', 'decimal:0,2'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'folders' => ['array', 'max:50'],
            'folders.*.key' => ['required', 'string', 'max:50', 'distinct'],
            'folders.*.parent_key' => ['nullable', 'string', 'max:50'],
            'folders.*.name' => ['required', 'string', 'max:100'],
            'folders.*.php_score' => ['nullable', 'numeric', 'min:0', 'max:5', 'decimal:0,2'],
            'photos' => ['array', 'max:100'],
            'photos.*.token' => ['required', 'uuid', 'distinct'],
            'photos.*.folder_key' => ['nullable', 'string', 'max:50'],
            'photos.*.notes' => ['nullable', 'string', 'max:1000'],
            'photos.*.original_name' => ['nullable', 'string', 'max:255'],
            ...PhotoAnnotations::rules('photos.*.annotations'),
        ];
    }

    public function attributes(): array
    {
        return [
            ...RespondentRequest::fieldAttributes('respondent.'),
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

            if (TemporaryPhotos::path($this->user(), $photo['token']) === null) {
                $validator->errors()->add("photos.{$index}.token", 'Foto belum selesai diunggah atau sudah kedaluwarsa. Hapus lalu unggah ulang foto ini.');
            }
        }
    }
}
