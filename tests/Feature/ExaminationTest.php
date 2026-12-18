<?php

namespace Tests\Feature;

use App\Enums\PhpCategory;
use App\Models\Examination;
use App\Models\ExaminationPhoto;
use App\Models\Respondent;
use App\Models\User;
use App\Support\TemporaryPhotos;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ExaminationTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');
        Carbon::setTestNow('2026-12-17 10:00:00');
        $this->researcher = User::factory()->create();
        $this->actingAs($this->researcher);
    }

    private function upload(?User $user = null): string
    {
        return $this->actingAs($user ?? $this->researcher)
            ->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->image('IMG_0001.jpg', 3000, 2000)])
            ->assertCreated()
            ->json('token');
    }

    /**
     * @return array<string, mixed>
     */
    private function newRespondentPayload(array $overrides = []): array
    {
        return [
            'respondent_id' => null,
            'respondent' => [
                'name' => 'Ahmad', 'gender' => 'L', 'birth_date' => '2016-12-20',
                'location_id' => null, 'location_name' => 'SD Inpres Antang', 'notes' => null,
            ],
            'examined_at' => '2026-12-17',
            'php_score' => null,
            'notes' => 'Pemeriksaan pertama',
            'folders' => [],
            'photos' => [],
            ...$overrides,
        ];
    }

    public function test_photo_uploads_are_stored_privately_and_only_accept_images(): void
    {
        $token = $this->upload();

        Storage::disk('local')->assertExists("tmp-photos/{$this->researcher->id}/{$token}");

        $this->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->create('scan.pdf', 100, 'application/pdf')])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('photo');

        auth()->logout();
        $this->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->image('a.jpg')])->assertUnauthorized();
    }

    public function test_an_examination_with_nested_folders_and_photos_is_saved_in_one_request(): void
    {
        $pre = $this->upload();
        $sub = $this->upload();
        $root = $this->upload();

        $this->post('/examinations', $this->newRespondentPayload([
            'php_score' => '4.5',
            'folders' => [
                ['key' => 'f1', 'parent_key' => null, 'name' => 'pre', 'php_score' => '2.1'],
                ['key' => 'f2', 'parent_key' => null, 'name' => 'post', 'php_score' => '0.8'],
                ['key' => 'f3', 'parent_key' => 'f1', 'name' => 'rahang atas', 'php_score' => '3.0'],
            ],
            'photos' => [
                ['token' => $pre, 'folder_key' => 'f1', 'notes' => 'gigi depan', 'original_name' => 'IMG_0001.jpg'],
                ['token' => $sub, 'folder_key' => 'f3', 'notes' => null],
                ['token' => $root, 'folder_key' => null, 'notes' => 'kontrol'],
            ],
        ]))->assertSessionHasNoErrors()->assertRedirect('/examinations/'.Examination::sole()->id)->assertSessionHas('created', true);

        $examination = Examination::with(['folders', 'photos', 'respondent.location'])->firstOrFail();
        $this->assertSame('Ahmad', $examination->respondent->name);
        $this->assertSame('SD Inpres Antang', $examination->respondent->location->name);
        $this->assertSame($this->researcher->id, $examination->respondent->created_by);
        $this->assertNull($examination->php_score, 'With folders the PHP Index belongs to the folders.');

        $preFolder = $examination->folders->firstWhere('name', 'pre');
        $subFolder = $examination->folders->firstWhere('name', 'rahang atas');
        $this->assertSame(PhpCategory::Fair, $preFolder->php_category);
        $this->assertSame($preFolder->id, $subFolder->parent_id);
        $this->assertSame(2, $subFolder->depth);
        $this->assertNull($subFolder->php_score);
        $this->assertSame([2.1, 0.8], $examination->phpScores()->all());

        $this->assertSame($preFolder->id, $examination->photos->firstWhere('notes', 'gigi depan')->folder_id);
        $this->assertNull($examination->photos->firstWhere('notes', 'kontrol')->folder_id);

        $photo = $examination->photos->first();
        Storage::disk('local')->assertExists([$photo->path, $photo->thumb_path]);
        $this->assertSame([2560, 1707], [$photo->width, $photo->height], 'Large photos are scaled down.');
        Storage::disk('local')->assertMissing("tmp-photos/{$this->researcher->id}/{$pre}");
    }

    public function test_stored_photos_have_no_exif_metadata(): void
    {
        // A JPEG with an EXIF block (where phones keep GPS coordinates) inserted after the SOI marker.
        $jpeg = UploadedFile::fake()->image('a.jpg', 800, 600)->getContent();
        $exif = "Exif\0\0MM\0*\0\0\0\x08GPS-LATITUDE-SECRET";
        $withExif = substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2);
        $this->assertStringContainsString('GPS-LATITUDE-SECRET', $withExif);

        $token = $this->postJson('/photo-uploads', ['photo' => UploadedFile::fake()->createWithContent('gps.jpg', $withExif)])
            ->assertCreated()
            ->json('token');
        $this->post('/examinations', $this->newRespondentPayload(['photos' => [['token' => $token]]]))->assertSessionHasNoErrors();

        $photo = ExaminationPhoto::firstOrFail();
        foreach ([$photo->path, $photo->thumb_path] as $path) {
            $stored = Storage::disk('local')->get($path);
            $this->assertStringNotContainsString('GPS-LATITUDE-SECRET', $stored);
            $this->assertStringNotContainsString('Exif', $stored);
        }
    }

    public function test_without_folders_the_php_index_is_stored_on_the_examination(): void
    {
        $this->post('/examinations', $this->newRespondentPayload(['php_score' => '1.2', 'photos' => [['token' => $this->upload()]]]))
            ->assertSessionHasNoErrors();

        $examination = Examination::firstOrFail();
        $this->assertSame(PhpCategory::Good, $examination->php_category);
        $this->assertCount(1, $examination->photos);
    }

    public function test_an_existing_respondent_is_reused_and_updated(): void
    {
        $respondent = Respondent::factory()->create(['created_by' => $this->researcher->id, 'notes' => null]);

        $this->post('/examinations', $this->newRespondentPayload([
            'respondent_id' => $respondent->id,
            'respondent' => [
                'name' => $respondent->name, 'gender' => $respondent->gender->value,
                'birth_date' => $respondent->birth_date->toDateString(),
                'location_id' => $respondent->location_id, 'location_name' => null, 'notes' => 'Kelas 4',
            ],
        ]))->assertSessionHasNoErrors();

        $this->assertSame(1, Respondent::count());
        $this->assertSame('Kelas 4', $respondent->fresh()->notes);
        $this->assertSame($respondent->id, Examination::firstOrFail()->respondent_id);
    }

    public function test_researchers_cannot_add_examinations_to_other_researchers_respondents(): void
    {
        $others = Respondent::factory()->create();

        $this->post('/examinations', $this->newRespondentPayload([
            'respondent_id' => $others->id,
            'respondent' => [
                'name' => 'Diubah', 'gender' => 'L', 'birth_date' => '2015-01-01',
                'location_id' => $others->location_id, 'location_name' => null, 'notes' => null,
            ],
        ]))->assertForbidden();

        $this->assertSame(0, Examination::count());
        $this->assertNotSame('Diubah', $others->fresh()->name);
    }

    public function test_folders_deeper_than_three_levels_are_rejected(): void
    {
        $this->post('/examinations', $this->newRespondentPayload([
            'folders' => [
                ['key' => 'a', 'parent_key' => null, 'name' => '1'],
                ['key' => 'b', 'parent_key' => 'a', 'name' => '2'],
                ['key' => 'c', 'parent_key' => 'b', 'name' => '3'],
                ['key' => 'd', 'parent_key' => 'c', 'name' => '4'],
            ],
        ]))->assertSessionHasErrors(['folders.3.parent_key' => 'Folder hanya bisa bertingkat sampai 3 level.']);

        $this->post('/examinations', $this->newRespondentPayload([
            'folders' => [['key' => 'a', 'parent_key' => 'missing', 'name' => '1']],
        ]))->assertSessionHasErrors(['folders.0.parent_key' => 'Folder induk tidak ditemukan.']);

        $this->assertSame(0, Examination::count());
    }

    public function test_photos_uploaded_by_another_user_cannot_be_attached(): void
    {
        $someoneElsesUpload = $this->upload(User::factory()->create());

        $this->actingAs($this->researcher)
            ->post('/examinations', $this->newRespondentPayload(['photos' => [['token' => $someoneElsesUpload]]]))
            ->assertSessionHasErrors('photos.0.token');

        $this->assertSame(0, Examination::count());
        $this->assertSame(0, Respondent::count(), 'Nothing is saved when validation fails.');
    }

    public function test_the_examination_page_shows_the_folder_tree(): void
    {
        $this->post('/examinations', $this->newRespondentPayload([
            'folders' => [
                ['key' => 'f1', 'parent_key' => null, 'name' => 'pre', 'php_score' => '2.1'],
                ['key' => 'f2', 'parent_key' => 'f1', 'name' => 'detail'],
            ],
            'photos' => [['token' => $this->upload(), 'folder_key' => 'f2', 'notes' => 'gigi depan']],
        ]));

        $this->get('/examinations/'.Examination::sole()->id)->assertInertia(fn (Assert $page) => $page
            ->component('examinations/show')
            ->where('examination.age', 9)
            ->where('respondent.name', 'Ahmad')
            ->where('folders.0.name', 'pre')
            ->where('folders.0.php_category', 'Sedang')
            ->where('folders.0.children.0.name', 'detail')
            ->where('folders.0.children.0.photos.0.notes', 'gigi depan')
            ->has('photos', 0));
    }

    public function test_photos_are_only_served_to_users_who_may_see_the_examination(): void
    {
        $this->post('/examinations', $this->newRespondentPayload(['photos' => [['token' => $this->upload()]]]));
        $photo = ExaminationPhoto::firstOrFail();

        $this->get("/photos/{$photo->id}")->assertOk()->assertHeader('Content-Type', 'image/jpeg');
        $this->get("/photos/{$photo->id}/thumb")->assertOk();

        $this->actingAs(User::factory()->create())->get("/photos/{$photo->id}")->assertForbidden();
        $this->actingAs(User::factory()->admin()->create())->get("/photos/{$photo->id}")->assertOk();

        auth()->logout();
        $this->get("/photos/{$photo->id}")->assertRedirect('/login');
    }

    public function test_respondent_options_include_previous_examination_dates_for_the_duplicate_warning(): void
    {
        $mine = Respondent::factory()->create(['name' => 'Ahmad', 'created_by' => $this->researcher->id]);
        Examination::factory()->for($mine)->create(['examined_at' => '2026-12-10']);
        Respondent::factory()->create(['name' => 'Ahmad Lain']);

        $this->getJson('/respondents/options?search=ahmad')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.examination_dates', ['2026-12-10']);
    }

    public function test_the_create_page_can_preselect_one_of_the_users_respondents(): void
    {
        $mine = Respondent::factory()->create(['created_by' => $this->researcher->id]);
        $others = Respondent::factory()->create();

        $this->get("/examinations/create?respondent={$mine->id}")
            ->assertInertia(fn (Assert $page) => $page->component('examinations/create')->where('respondent.id', $mine->id)->where('maxFolderDepth', 3));

        $this->get("/examinations/create?respondent={$others->id}")
            ->assertInertia(fn (Assert $page) => $page->where('respondent', null));
    }

    public function test_abandoned_temporary_uploads_are_pruned(): void
    {
        $old = $this->upload();
        $fresh = $this->upload();
        $disk = Storage::disk('local');
        touch($disk->path(TemporaryPhotos::path($this->researcher, $old)), now()->subDays(2)->getTimestamp());

        $this->artisan('photos:prune-temporary')->assertSuccessful();

        $this->assertNull(TemporaryPhotos::path($this->researcher, $old));
        $this->assertNotNull(TemporaryPhotos::path($this->researcher, $fresh));
    }
}
