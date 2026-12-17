<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class StorageDataTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow('2026-12-17 10:00:00');
        $this->researcher = User::factory()->create();
        $this->actingAs($this->researcher);
    }

    private function examinationFor(array $respondent = [], array $examination = []): Examination
    {
        return Examination::factory()
            ->for(Respondent::factory()->state(['created_by' => $this->researcher->id, ...$respondent]))
            ->create($examination);
    }

    public function test_researchers_only_see_examinations_of_their_respondents(): void
    {
        $mine = $this->examinationFor(['name' => 'Ahmad']);
        Examination::factory()->create();

        $this->get('/examinations')->assertInertia(fn (Assert $page) => $page
            ->component('examinations/index')
            ->has('examinations.data', 1)
            ->where('examinations.data.0.id', $mine->id)
            ->where('examinations.data.0.respondent.name', 'Ahmad')
            ->where('researchers', []));
    }

    public function test_rows_show_php_data_points_counts_and_a_cover_photo(): void
    {
        $examination = $this->examinationFor([], ['php_score' => null]);
        ExaminationFolder::factory()->for($examination)->create(['name' => 'pre', 'php_score' => 2.1]);
        $photo = ExaminationPhoto::factory()->for($examination)->create(['sort_order' => 0]);
        ExaminationPhoto::factory()->for($examination)->create(['sort_order' => 1]);

        $this->get('/examinations')->assertInertia(fn (Assert $page) => $page
            ->where('examinations.data.0.php.0.label', 'pre')
            ->where('examinations.data.0.php.0.category', 'Sedang')
            ->where('examinations.data.0.photos_count', 2)
            ->where('examinations.data.0.folders_count', 1)
            ->where('examinations.data.0.cover_url', route('photos.show', [$photo->id, 'thumb'])));
    }

    public function test_filters_by_search_location_date_range_and_category(): void
    {
        $slb = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        $ahmad = $this->examinationFor(['name' => 'Ahmad', 'location_id' => $slb->id], ['examined_at' => '2026-12-10', 'php_score' => 2.1]);
        $budi = $this->examinationFor(['name' => 'Budi'], ['examined_at' => '2026-11-01', 'php_score' => 0.5]);
        $withFolder = $this->examinationFor(['name' => 'Citra'], ['examined_at' => '2026-12-12', 'php_score' => null]);
        ExaminationFolder::factory()->for($withFolder)->create(['php_score' => 3.0]);

        $ids = fn (string $query) => collect($this->get("/examinations?{$query}")->viewData('page')['props']['examinations']['data'])->pluck('id')->all();

        $this->assertSame([$ahmad->id], $ids('search=ahm'));
        $this->assertSame([$ahmad->id], $ids("location={$slb->id}"));
        $this->assertSame([$withFolder->id, $ahmad->id], $ids('from=2026-12-01&to=2026-12-31'));
        $this->assertSame([$withFolder->id, $ahmad->id], $ids('category=sedang'), 'A first-level folder score counts too.');
        $this->assertSame([$budi->id], $ids('category=baik'));
    }

    public function test_sorting_by_respondent_name(): void
    {
        $this->examinationFor(['name' => 'Zaki']);
        $this->examinationFor(['name' => 'Ahmad']);

        $this->get('/examinations?sort=respondent&direction=asc')
            ->assertInertia(fn (Assert $page) => $page->where('examinations.data.0.respondent.name', 'Ahmad'));
    }

    public function test_only_admins_can_filter_by_researcher(): void
    {
        $other = User::factory()->create();
        Examination::factory()->for(Respondent::factory()->state(['created_by' => $other->id]))->create();
        $this->examinationFor();

        $this->get("/examinations?researcher={$other->id}")
            ->assertInertia(fn (Assert $page) => $page->has('examinations.data', 1)->where('filters.researcher', null));

        $this->actingAs(User::factory()->admin()->create())->get("/examinations?researcher={$other->id}")
            ->assertInertia(fn (Assert $page) => $page->has('examinations.data', 1)->has('researchers', 3));
    }

    public function test_the_selected_examination_is_loaded_for_the_side_panel_only_if_visible(): void
    {
        $mine = $this->examinationFor(['name' => 'Ahmad']);
        $others = Examination::factory()->create();

        $this->get("/examinations?selected={$mine->id}")
            ->assertInertia(fn (Assert $page) => $page->where('selected.examination.id', $mine->id)->where('selected.respondent.name', 'Ahmad'));

        $this->get("/examinations?selected={$others->id}")->assertInertia(fn (Assert $page) => $page->where('selected', null));
    }

    public function test_examinations_can_be_deleted_one_or_many_but_only_ones_the_user_may_see(): void
    {
        $first = $this->examinationFor();
        $second = $this->examinationFor();
        $third = $this->examinationFor();
        $others = Examination::factory()->create();

        $this->delete("/examinations/{$first->id}")->assertRedirect('/examinations');
        $this->assertSoftDeleted($first);

        $this->delete('/examinations', ['ids' => [$second->id, $others->id]])->assertForbidden();
        $this->assertNotSoftDeleted($second);
        $this->assertNotSoftDeleted($others);

        $this->delete('/examinations', ['ids' => [$second->id, $third->id]])->assertSessionHas('success', '2 pemeriksaan dihapus.');
        $this->assertSoftDeleted($second);
        $this->assertSoftDeleted($third);

        $this->delete("/examinations/{$others->id}")->assertForbidden();
    }

    public function test_photos_of_deleted_examinations_are_no_longer_served(): void
    {
        $examination = $this->examinationFor();
        $photo = ExaminationPhoto::factory()->for($examination)->create();
        $examination->delete();

        $this->get("/photos/{$photo->id}")->assertNotFound();
    }
}
