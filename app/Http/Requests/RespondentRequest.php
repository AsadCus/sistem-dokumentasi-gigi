<?php

namespace App\Http\Requests;

use App\Actions\ResolveLocation;
use App\Enums\Gender;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RespondentRequest extends FormRequest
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
        return self::fieldRules();
    }

    /**
     * Respondent field rules, optionally nested under a prefix (e.g. "respondent.") when the
     * respondent is saved as part of another form.
     *
     * @return array<string, mixed>
     */
    public static function fieldRules(string $prefix = ''): array
    {
        return [
            $prefix.'name' => ['required', 'string', 'max:255'],
            $prefix.'gender' => ['required', Rule::enum(Gender::class)],
            $prefix.'birth_date' => ['required', 'date', 'before_or_equal:today'],
            // Either an existing location, or a new name typed into the select.
            $prefix.'location_id' => ['nullable', 'required_without:'.$prefix.'location_name', 'integer', 'exists:locations,id'],
            $prefix.'location_name' => ['nullable', 'required_without:'.$prefix.'location_id', 'string', 'max:255'],
            $prefix.'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function attributes(): array
    {
        return self::fieldAttributes();
    }

    /**
     * @return array<string, string>
     */
    public static function fieldAttributes(string $prefix = ''): array
    {
        return [
            $prefix.'name' => 'nama',
            $prefix.'gender' => 'jenis kelamin',
            $prefix.'birth_date' => 'tanggal lahir',
            $prefix.'location_id' => 'lokasi',
            $prefix.'location_name' => 'lokasi',
            $prefix.'notes' => 'catatan',
        ];
    }

    /**
     * Validated data ready for the respondents table, with a new location created if needed.
     *
     * @return array<string, mixed>
     */
    public function respondentData(): array
    {
        $data = $this->validated();

        $data['location_id'] = ResolveLocation::handle($data['location_id'] ?? null, $data['location_name'] ?? null);
        unset($data['location_name']);

        return $data;
    }
}
