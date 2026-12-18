<?php

namespace App\Http\Requests;

use App\Support\PhotoAnnotations;
use Illuminate\Foundation\Http\FormRequest;

class UpdatePhotoAnnotationsRequest extends FormRequest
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
        return PhotoAnnotations::rules('annotations');
    }

    public function attributes(): array
    {
        return ['annotations' => 'coretan'];
    }
}
