<?php

namespace App\Http\Resources;

use App\Models\Respondent;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Respondent
 */
class RespondentResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'name' => $this->name,
            'gender' => $this->gender->value,
            'gender_label' => $this->gender->label(),
            'birth_date' => $this->birth_date->toDateString(),
            'age' => $this->ageOn(),
            'location' => ['id' => $this->location->id, 'name' => $this->location->name],
            'notes' => $this->notes,
            'created_by' => $this->whenLoaded('creator', fn () => $this->creator ? ['id' => $this->creator->id, 'name' => $this->creator->name] : null),
        ];
    }
}
