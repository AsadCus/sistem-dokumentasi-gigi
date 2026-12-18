<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesExaminationContent;
use App\Models\Examination;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * The complete new state of an examination from the edit form. Existing folders and photos are
 * referenced by id and must belong to this examination; anything left out is removed.
 */
class UpdateExaminationRequest extends FormRequest
{
    use ValidatesExaminationContent;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        /** @var Examination $examination */
        $examination = $this->route('examination');

        return [
            ...$this->contentRules(),
            'folders.*.id' => ['nullable', 'integer', 'distinct', Rule::exists('examination_folders', 'id')->where('examination_id', $examination->id)],
            'photos.*.id' => ['nullable', 'integer', 'distinct', Rule::exists('examination_photos', 'id')->where('examination_id', $examination->id)],
            'photos.*.token' => ['nullable', 'required_without:photos.*.id', 'uuid', 'distinct'],
        ];
    }

    public function attributes(): array
    {
        return $this->contentAttributes();
    }
}
