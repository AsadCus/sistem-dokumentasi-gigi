<?php

namespace Database\Factories;

use App\Models\Examination;
use App\Models\Respondent;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Examination>
 */
class ExaminationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'respondent_id' => Respondent::factory(),
            'examined_at' => fake()->dateTimeBetween('-6 months'),
            'php_score' => fake()->randomFloat(1, 0, 5),
            'notes' => null,
        ];
    }

    public function withoutScore(): static
    {
        return $this->state(fn () => ['php_score' => null]);
    }
}
