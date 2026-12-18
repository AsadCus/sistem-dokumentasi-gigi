<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AnalysisTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    private Location $slb;

    private Location $sd;

    protected function setUp(): void
    {
        parent::setUp();

        $this->researcher = User::factory()->create();
        $this->slb = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        $this->sd = Location::factory()->create(['name' => 'SD Inpres Antang']);
        $this->actingAs($this->researcher);
    }

    private function examination(Location $location, string $date, ?float $score): Examination
    {
        $respondent = Respondent::factory()->for($location)->create(['created_by' => $this->researcher->id]);

        return Examination::factory()->for($respondent)->create(['examined_at' => $date, 'php_score' => $score]);
    }

    public function test_locations_are_compared_by_average_php_highest_first(): void
    {
        $this->examination($this->slb, '2026-10-05', 1.0);
        $withFolders = $this->examination($this->slb, '2026-10-06', null);
        ExaminationFolder::factory()->for($withFolders)->create(['php_score' => 2.0]);
        ExaminationFolder::factory()->for($withFolders)->create(['php_score' => 3.0]);
        $this->examination($this->sd, '2026-12-01', 4.0);
        $this->examination($this->sd, '2026-12-02', null);

        $this->get('/analysis')->assertInertia(fn (Assert $page) => $page
            ->component('analysis')
            ->where('summary.examinations', 4)
            ->where('summary.data_points', 4)
            ->where('summary.average', 2.5)
            ->where('byLocation.0.location', 'SD Inpres Antang')
            ->where('byLocation.0.average', 4)
            ->where('byLocation.0.categories.buruk', 1)
            ->where('byLocation.1.location', 'SLBN 2 Makassar')
            ->where('byLocation.1.data_points', 3)
            ->where('byLocation.1.average', 2)
            ->where('byLocation.1.categories.baik', 1)
            ->where('byLocation.1.categories.sedang', 2));
    }

    public function test_months_run_from_first_to_last_examination_without_gaps(): void
    {
        $this->examination($this->slb, '2026-10-05', 1.0);
        $this->examination($this->slb, '2026-10-20', 2.0);
        $this->examination($this->sd, '2026-12-01', null);

        $this->get('/analysis')->assertInertia(fn (Assert $page) => $page
            ->has('byMonth', 3)
            ->where('byMonth.0.month', '2026-10')
            ->where('byMonth.0.label', 'Okt 2026')
            ->where('byMonth.0.examinations', 2)
            ->where('byMonth.0.average', 1.5)
            ->where('byMonth.1.month', '2026-11')
            ->where('byMonth.1.examinations', 0)
            ->where('byMonth.1.average', null)
            ->where('byMonth.2.examinations', 1)
            ->where('byMonth.2.data_points', 0));
    }

    public function test_filters_narrow_every_chart(): void
    {
        $this->examination($this->slb, '2026-10-05', 1.0);
        $this->examination($this->sd, '2026-12-01', 4.0);

        $this->get("/analysis?location={$this->slb->id}")->assertInertia(fn (Assert $page) => $page
            ->where('summary.data_points', 1)
            ->has('byLocation', 1)
            ->where('filters.location', $this->slb->id));

        $this->get('/analysis?from=2026-11-01&to=2026-12-31')->assertInertia(fn (Assert $page) => $page
            ->where('summary.examinations', 1)
            ->where('byLocation.0.location', 'SD Inpres Antang')
            ->has('byMonth', 1));
    }

    public function test_researchers_only_see_their_own_data_and_only_admins_filter_by_researcher(): void
    {
        $this->examination($this->slb, '2026-10-05', 1.0);
        $other = User::factory()->create();
        Examination::factory()->for(Respondent::factory()->for($this->sd)->state(['created_by' => $other->id]))->create(['php_score' => 4.5]);

        $this->get("/analysis?researcher={$other->id}")->assertInertia(fn (Assert $page) => $page
            ->where('summary.data_points', 1)
            ->where('summary.average', 1)
            ->where('filters.researcher', null)
            ->where('researchers', []));

        $this->actingAs(User::factory()->admin()->create())->get("/analysis?researcher={$other->id}")->assertInertia(fn (Assert $page) => $page
            ->where('summary.data_points', 1)
            ->where('summary.average', 4.5)
            ->has('researchers', 3));
    }

    public function test_without_data_the_page_shows_empty_results(): void
    {
        $this->get('/analysis')->assertInertia(fn (Assert $page) => $page
            ->where('summary.examinations', 0)
            ->where('summary.average', null)
            ->has('byLocation', 0)
            ->has('byMonth', 0));
    }
}
