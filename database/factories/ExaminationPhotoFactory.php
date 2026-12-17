<?php

namespace Database\Factories;

use App\Models\Examination;
use App\Models\ExaminationPhoto;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ExaminationPhoto>
 */
class ExaminationPhotoFactory extends Factory
{
    public function definition(): array
    {
        $name = fake()->uuid();

        return [
            'examination_id' => Examination::factory(),
            'folder_id' => null,
            'path' => "photos/{$name}.jpg",
            'thumb_path' => "photos/thumbs/{$name}.jpg",
            'original_name' => 'IMG_'.fake()->numerify('####').'.jpg',
            'mime' => 'image/jpeg',
            'size' => fake()->numberBetween(300_000, 2_000_000),
            'width' => 1600,
            'height' => 1200,
            'notes' => fake()->optional()->sentence(3),
            'sort_order' => 0,
        ];
    }
}
