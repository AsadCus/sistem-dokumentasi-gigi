<?php

namespace Database\Seeders;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\Geometry\Factories\EllipseFactory;
use Intervention\Image\ImageManager;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed a local development database with an admin, a researcher and sample research data.
     * Sample photos are generated placeholder images, not real examination photos.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->error('The demo seeder never runs in production. Create the first admin with: php artisan users:create-admin');

            return;
        }

        $admin = User::factory()->admin()->create([
            'name' => 'Admin',
            'email' => 'test@example.com',
        ]);
        $researcher = User::factory()->create([
            'name' => 'Peneliti',
            'email' => 'peneliti@example.com',
        ]);

        $locations = Location::factory()->count(3)->create();

        // The researcher recorded the first two locations, the admin the third.
        $locations->each(function (Location $location, int $index) use ($admin, $researcher) {
            $user = $index < 2 ? $researcher : $admin;

            Respondent::factory()->count(5)->for($location)->create(['created_by' => $user->id])
                ->each(function (Respondent $respondent) use ($user) {
                    // A check-up with pre/post folders, then a control visit without folders.
                    $first = Examination::factory()->withoutScore()->for($respondent)
                        ->create(['created_by' => $user->id, 'examined_at' => now()->subWeeks(2)]);

                    foreach (ExaminationFolder::SUGGESTED_NAMES as $order => $name) {
                        $folder = ExaminationFolder::factory()->for($first)
                            ->create(['name' => $name, 'sort_order' => $order]);
                        ExaminationPhoto::factory()->count(2)->for($first)->create(['folder_id' => $folder->id])
                            ->each(fn (ExaminationPhoto $photo) => $this->writePlaceholderImage($photo));
                    }

                    $control = Examination::factory()->for($respondent)
                        ->create(['created_by' => $user->id, 'examined_at' => now()->subDay()]);
                    $this->writePlaceholderImage(ExaminationPhoto::factory()->for($control)->create(['notes' => 'kontrol']));
                });
        });
    }

    /** Writes a simple generated image (and thumbnail) to the photo's paths on the private disk. */
    private function writePlaceholderImage(ExaminationPhoto $photo): void
    {
        $image = ImageManager::gd()->create(1200, 900)->fill(sprintf('#%02x%02x%02x', random_int(200, 245), random_int(150, 200), random_int(190, 230)));

        foreach (range(1, 18) as $tooth) {
            $image->drawEllipse(120 + ($tooth % 9) * 120, $tooth <= 9 ? 330 : 570, function (EllipseFactory $ellipse) {
                $ellipse->size(100, 180);
                $ellipse->background(sprintf('#%02x%02x%02x', random_int(235, 255), random_int(235, 255), random_int(235, 255)));
                $ellipse->border(sprintf('#%02x%02x%02x', random_int(120, 170), random_int(60, 110), random_int(150, 200)), 6);
            });
        }

        $photo->update(['path' => "photos/{$photo->examination_id}/{$photo->id}.jpg", 'thumb_path' => "photos/{$photo->examination_id}/thumbs/{$photo->id}.jpg", 'width' => 1200, 'height' => 900]);
        Storage::disk('local')->put($photo->path, (string) $image->toJpeg(80));
        Storage::disk('local')->put($photo->thumb_path, (string) $image->scaleDown(480, 480)->toJpeg(70));
    }
}
