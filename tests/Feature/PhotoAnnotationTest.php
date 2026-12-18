<?php

namespace Tests\Feature;

use App\Models\ExaminationPhoto;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Intervention\Image\ImageManager;
use Tests\TestCase;

class PhotoAnnotationTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    /** A thick red diagonal across the middle of the photo. */
    private const RED_STROKE = ['color' => '#ef4444', 'size' => 0.016, 'points' => [[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]]];

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        Carbon::setTestNow('2026-12-17 10:00:00');
        $this->researcher = User::factory()->create();
        $this->actingAs($this->researcher);
    }

    /**
     * Saves an examination with one white photo through the real form flow.
     *
     * @param  array<string, mixed>|null  $annotations
     */
    private function examinationWithPhoto(?array $annotations = null): ExaminationPhoto
    {
        $white = ImageManager::gd()->create(800, 600)->fill('#ffffff')->toJpeg(95);
        $token = $this->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->createWithContent('white.jpg', (string) $white)])->json('token');

        $this->post('/examinations', [
            'respondent' => ['name' => 'Ahmad', 'gender' => 'L', 'birth_date' => '2016-12-20', 'location_name' => 'SD Inpres Antang'],
            'examined_at' => '2026-12-17',
            'photos' => [['token' => $token, 'annotations' => $annotations]],
        ])->assertSessionHasNoErrors();

        return ExaminationPhoto::firstOrFail();
    }

    public function test_markings_drawn_in_the_form_are_saved_with_the_photo(): void
    {
        $photo = $this->examinationWithPhoto(['strokes' => [self::RED_STROKE]]);

        $this->assertSame('#ef4444', $photo->annotations['strokes'][0]['color']);
        $this->assertSame([[0.2, 0.5], [0.5, 0.5], [0.8, 0.5]], $photo->annotations['strokes'][0]['points']);
    }

    public function test_an_empty_drawing_is_stored_as_no_markings(): void
    {
        $this->assertNull($this->examinationWithPhoto(['strokes' => []])->annotations);
    }

    public function test_markings_can_be_changed_and_cleared_later(): void
    {
        $photo = $this->examinationWithPhoto();

        $this->putJson("/photos/{$photo->id}/annotations", ['annotations' => ['strokes' => [self::RED_STROKE]]])
            ->assertOk()
            ->assertJsonPath('annotations.strokes.0.color', '#ef4444');
        $this->assertCount(1, $photo->fresh()->annotations['strokes']);

        $this->putJson("/photos/{$photo->id}/annotations", ['annotations' => ['strokes' => []]])->assertOk();
        $this->assertNull($photo->fresh()->annotations);
    }

    public function test_only_preset_colours_sizes_and_points_inside_the_photo_are_accepted(): void
    {
        $photo = $this->examinationWithPhoto();
        $stroke = fn (array $overrides) => ['annotations' => ['strokes' => [[...self::RED_STROKE, ...$overrides]]]];

        $this->putJson("/photos/{$photo->id}/annotations", $stroke(['color' => '#123456']))->assertJsonValidationErrors('annotations.strokes.0.color');
        $this->putJson("/photos/{$photo->id}/annotations", $stroke(['size' => 0.5]))->assertJsonValidationErrors('annotations.strokes.0.size');
        $this->putJson("/photos/{$photo->id}/annotations", $stroke(['points' => [[1.5, 0.2]]]))->assertJsonValidationErrors('annotations.strokes.0.points.0.0');
        $this->putJson("/photos/{$photo->id}/annotations", $stroke(['points' => [[0.1]]]))->assertJsonValidationErrors('annotations.strokes.0.points.0');

        $this->assertNull($photo->fresh()->annotations);
    }

    public function test_only_users_who_may_change_the_examination_can_mark_its_photos(): void
    {
        $photo = $this->examinationWithPhoto();
        $payload = ['annotations' => ['strokes' => [self::RED_STROKE]]];

        $this->actingAs(User::factory()->create())->putJson("/photos/{$photo->id}/annotations", $payload)->assertForbidden();
        $this->actingAs(User::factory()->create())->get("/photos/{$photo->id}/download")->assertForbidden();
        $this->assertNull($photo->fresh()->annotations);

        $this->actingAs(User::factory()->admin()->create())->putJson("/photos/{$photo->id}/annotations", $payload)->assertOk();
    }

    public function test_the_download_has_the_markings_drawn_in_and_the_original_is_untouched(): void
    {
        $photo = $this->examinationWithPhoto(['strokes' => [self::RED_STROKE]]);
        $original = Storage::disk('local')->get($photo->path);

        $response = $this->get("/photos/{$photo->id}/download")
            ->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg')
            ->assertDownload(strtolower($photo->examination->respondent->fresh()->code)."-ahmad-2026-12-17-foto-{$photo->id}.jpg");

        $image = ImageManager::gd()->read($response->getContent());
        [$red, $green, $blue] = $image->pickColor(400, 300)->toArray();
        $this->assertGreaterThan(200, $red, 'The stroke is drawn where it was marked.');
        $this->assertLessThan(120, $green);
        $this->assertLessThan(120, $blue);
        [$red, $green, $blue] = $image->pickColor(400, 100)->toArray();
        $this->assertGreaterThan(240, min($red, $green, $blue), 'Away from the stroke the photo is unchanged.');

        $this->assertSame($original, Storage::disk('local')->get($photo->path), 'The stored original is never altered.');
    }

    public function test_photo_data_includes_markings_and_download_links(): void
    {
        $photo = $this->examinationWithPhoto(['strokes' => [self::RED_STROKE]]);

        $this->get("/examinations/{$photo->examination_id}")->assertInertia(fn ($page) => $page
            ->where('photos.0.annotations.strokes.0.color', '#ef4444')
            ->where('photos.0.download_url', route('photos.download', $photo))
            ->where('photos.0.annotations_url', route('photos.annotations.update', $photo)));
    }
}
