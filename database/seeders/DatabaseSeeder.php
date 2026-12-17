<?php

namespace Database\Seeders;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed a local development database with one user and sample research data.
     * Sample photo rows point at files that do not exist; they are for UI work only.
     */
    public function run(): void
    {
        $user = User::factory()->create([
            'name' => 'Test User',
            'email' => 'test@example.com',
        ]);

        $locations = Location::factory()->count(3)->create();

        $locations->each(function (Location $location) use ($user) {
            Respondent::factory()->count(5)->for($location)->create()
                ->each(function (Respondent $respondent) use ($user) {
                    // A check-up with pre/post folders, then a control visit without folders.
                    $first = Examination::factory()->withoutScore()->for($respondent)
                        ->create(['created_by' => $user->id, 'examined_at' => now()->subWeeks(2)]);

                    foreach (ExaminationFolder::SUGGESTED_NAMES as $order => $name) {
                        $folder = ExaminationFolder::factory()->for($first)
                            ->create(['name' => $name, 'sort_order' => $order]);
                        ExaminationPhoto::factory()->count(2)->for($first)->create(['folder_id' => $folder->id]);
                    }

                    $control = Examination::factory()->for($respondent)
                        ->create(['created_by' => $user->id, 'examined_at' => now()->subDay()]);
                    ExaminationPhoto::factory()->for($control)->create(['notes' => 'kontrol']);
                });
        });
    }
}
