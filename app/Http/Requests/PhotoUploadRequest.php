<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class PhotoUploadRequest extends FormRequest
{
    /** Photos are compressed in the browser first; this is only a safety limit. */
    public const MAX_KILOBYTES = 15360;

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
            'photo' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.self::MAX_KILOBYTES],
        ];
    }

    public function attributes(): array
    {
        return ['photo' => 'foto'];
    }

    public function messages(): array
    {
        return [
            'photo.mimes' => 'Foto harus berformat JPG, PNG, atau WEBP. Foto HEIC dari iPhone perlu diubah ke JPG terlebih dahulu.',
        ];
    }
}
