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
        return [
            'name' => ['required', 'string', 'max:255'],
            'gender' => ['required', Rule::enum(Gender::class)],
            'birth_date' => ['required', 'date', 'before_or_equal:today'],
            // Either an existing location, or a new name typed into the select.
            'location_id' => ['nullable', 'required_without:location_name', 'integer', 'exists:locations,id'],
            'location_name' => ['nullable', 'required_without:location_id', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function attributes(): array
    {
        return [
            'name' => 'nama',
            'gender' => 'jenis kelamin',
            'birth_date' => 'tanggal lahir',
            'location_id' => 'lokasi',
            'location_name' => 'lokasi',
            'notes' => 'catatan',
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
