<?php

namespace Database\Factories;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ExaminationFolder>
 */
class ExaminationFolderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'examination_id' => Examination::factory()->withoutScore(),
            'parent_id' => null,
            'name' => fake()->randomElement(ExaminationFolder::SUGGESTED_NAMES),
            'php_score' => fake()->randomFloat(1, 0, 5),
            'sort_order' => 0,
        ];
    }

    public function childOf(ExaminationFolder $parent): static
    {
        return $this->state(fn () => [
            'examination_id' => $parent->examination_id,
            'parent_id' => $parent->id,
            'name' => fake()->word(),
        ]);
    }
}
