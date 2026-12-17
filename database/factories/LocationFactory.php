<?php

namespace Database\Factories;

use App\Models\Location;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Location>
 */
class LocationFactory extends Factory
{
    public function definition(): array
    {
        return [
            'name' => 'SD '.fake()->unique()->numberBetween(1, 999).' '.fake()->city(),
            'address' => fake()->optional()->streetAddress(),
        ];
    }
}
