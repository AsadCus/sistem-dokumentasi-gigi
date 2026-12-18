<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesExaminationContent;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * A whole new examination as sent by the input form, including its respondent (new or existing).
 */
class StoreExaminationRequest extends FormRequest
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
        return [
            'respondent_id' => ['nullable', 'integer', Rule::exists('respondents', 'id')->withoutTrashed()],
            'respondent' => ['required', 'array'],
            ...RespondentRequest::fieldRules('respondent.'),
            ...$this->contentRules(),
            'photos.*.token' => ['required', 'uuid', 'distinct'],
        ];
    }

    public function attributes(): array
    {
        return [
            ...RespondentRequest::fieldAttributes('respondent.'),
            ...$this->contentAttributes(),
        ];
    }
}
