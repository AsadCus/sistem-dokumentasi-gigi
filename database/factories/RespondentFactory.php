<?php

namespace Database\Factories;

use App\Enums\Gender;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Respondent>
 */
class RespondentFactory extends Factory
{
    public function definition(): array
    {
        $gender = fake()->randomElement(Gender::cases());

        return [
            'name' => fake()->firstName($gender === Gender::Male ? 'male' : 'female'),
            'gender' => $gender,
            'birth_date' => fake()->dateTimeBetween('-15 years', '-6 years'),
            'location_id' => Location::factory(),
            'notes' => null,
            'created_by' => User::factory(),
        ];
    }
}
