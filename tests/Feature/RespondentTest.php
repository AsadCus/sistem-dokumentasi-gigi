<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RespondentTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-17 10:00:00');
        $this->actingAs(User::factory()->admin()->create());
    }

    public function test_guests_are_redirected_to_login(): void
    {
        auth()->logout();

        $this->get('/respondents')->assertRedirect('/login');
    }

    public function test_index_filters_by_search_location_and_gender(): void
    {
        $slb = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        $ahmad = Respondent::factory()->for($slb)->create(['name' => 'Ahmad', 'gender' => 'L']);
        $siti = Respondent::factory()->for($slb)->create(['name' => 'Siti', 'gender' => 'P']);
        Respondent::factory()->create(['name' => 'Ahmad Lain', 'gender' => 'L']);
        Examination::factory()->count(2)->for($ahmad)->create();

        $this->get("/respondents?search=ahmad&location={$slb->id}&gender=L")
            ->assertInertia(fn (Assert $page) => $page
                ->component('respondents/index')
                ->has('respondents.data', 1)
                ->where('respondents.data.0.code', $ahmad->fresh()->code)
                ->where('respondents.data.0.location.name', 'SLBN 2 Makassar')
                ->where('respondents.data.0.examinations_count', 2)
                ->where('filters.location', $slb->id)
                ->where('filters.gender', 'L')
                ->has('locations', 2));

        $this->get('/respondents?search='.$siti->fresh()->code)
            ->assertInertia(fn (Assert $page) => $page->has('respondents.data', 1)->where('respondents.data.0.name', 'Siti'));
    }

    public function test_index_sorts_by_location_name(): void
    {
        Respondent::factory()->for(Location::factory()->create(['name' => 'Zeta']))->create();
        Respondent::factory()->for(Location::factory()->create(['name' => 'Alfa']))->create();

        $this->get('/respondents?sort=location&direction=asc')
            ->assertInertia(fn (Assert $page) => $page->where('respondents.data.0.location.name', 'Alfa'));
    }

    public function test_a_respondent_can_be_created_with_an_existing_location(): void
    {
        $location = Location::factory()->create();

        $response = $this->post('/respondents', [
            'name' => 'Ahmad',
            'gender' => 'L',
            'birth_date' => '2016-12-20',
            'location_id' => $location->id,
        ]);

        $respondent = Respondent::firstOrFail();
        $response->assertRedirect("/respondents/{$respondent->id}")->assertSessionHas('success', "Responden {$respondent->code} ditambahkan.");
        $this->assertSame(Respondent::formatCode($respondent->id), $respondent->code);
        $this->assertSame($location->id, $respondent->location_id);
        $this->assertSame(9, $respondent->ageOn());
    }

    public function test_typing_a_new_location_creates_it_and_reuses_a_matching_one(): void
    {
        $existing = Location::factory()->create(['name' => 'SLBN 2 Makassar']);

        $this->post('/respondents', [
            'name' => 'Baru', 'gender' => 'P', 'birth_date' => '2015-01-01', 'location_name' => 'SD Inpres Antang',
        ])->assertSessionHasNoErrors();
        $this->post('/respondents', [
            'name' => 'Sama', 'gender' => 'P', 'birth_date' => '2015-01-01', 'location_name' => '  slbn 2 makassar ',
        ])->assertSessionHasNoErrors();

        $this->assertDatabaseHas('locations', ['name' => 'SD Inpres Antang']);
        $this->assertSame(2, Location::count());
        $this->assertSame($existing->id, Respondent::where('name', 'Sama')->value('location_id'));
    }

    public function test_required_fields_are_validated_in_indonesian(): void
    {
        $this->post('/respondents', ['birth_date' => '2030-01-01'])
            ->assertSessionHasErrors([
                'name' => 'Nama wajib diisi.',
                'gender' => 'Jenis kelamin wajib diisi.',
                'location_id' => 'Lokasi wajib diisi.',
                'birth_date',
            ]);
    }

    public function test_show_lists_examinations_with_age_and_php_data_points(): void
    {
        $respondent = Respondent::factory()->create(['birth_date' => '2016-12-20']);
        $withFolders = Examination::factory()->withoutScore()->for($respondent)->create(['examined_at' => '2026-12-17']);
        ExaminationFolder::factory()->for($withFolders)->create(['name' => 'pre', 'php_score' => 2.1]);
        ExaminationFolder::factory()->for($withFolders)->create(['name' => 'post', 'php_score' => 0.8, 'sort_order' => 1]);
        Examination::factory()->for($respondent)->create(['examined_at' => '2026-12-25', 'php_score' => 1.2]);

        $this->get("/respondents/{$respondent->id}")
            ->assertInertia(fn (Assert $page) => $page
                ->component('respondents/show')
                ->where('respondent.code', $respondent->fresh()->code)
                ->has('examinations', 2)
                ->where('examinations.0.examined_at', '2026-12-25')
                ->where('examinations.0.age', 10)
                ->where('examinations.0.php.0.label', null)
                ->where('examinations.0.php.0.category', 'Baik')
                ->where('examinations.1.age', 9)
                ->where('examinations.1.folders_count', 2)
                ->where('examinations.1.php.0.label', 'pre')
                ->where('examinations.1.php.0.category', 'Sedang')
                ->where('examinations.1.php.1.label', 'post'));
    }

    public function test_a_respondent_can_be_updated_and_soft_deleted(): void
    {
        $respondent = Respondent::factory()->create();

        $this->get("/respondents/{$respondent->id}/edit")
            ->assertInertia(fn (Assert $page) => $page->component('respondents/edit')->where('respondent.id', $respondent->id));

        $this->put("/respondents/{$respondent->id}", [
            'name' => 'Nama Baru',
            'gender' => 'P',
            'birth_date' => '2014-05-05',
            'location_id' => $respondent->location_id,
            'notes' => 'Kelas 4',
        ])->assertRedirect("/respondents/{$respondent->id}");
        $this->assertSame('Nama Baru', $respondent->fresh()->name);

        $this->delete("/respondents/{$respondent->id}")->assertRedirect('/respondents');
        $this->assertSoftDeleted($respondent);
        $this->get("/respondents/{$respondent->id}")->assertNotFound();
    }
}
