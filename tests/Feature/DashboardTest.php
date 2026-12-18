<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\ExaminationFolder;
use App\Models\ExaminationPhoto;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_guests_are_redirected_to_the_login_page(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_the_summary_counts_only_the_users_own_data(): void
    {
        Carbon::setTestNow('2026-12-18 10:00:00');
        $researcher = User::factory()->create();
        $respondent = Respondent::factory()->create(['created_by' => $researcher->id]);
        $thisMonth = Examination::factory()->for($respondent)->create(['examined_at' => '2026-12-10']);
        Examination::factory()->for($respondent)->create(['examined_at' => '2026-11-20']);
        ExaminationPhoto::factory()->count(3)->for($thisMonth)->create();

        $someoneElses = Examination::factory()->create();
        ExaminationPhoto::factory()->for($someoneElses)->create();

        $this->actingAs($researcher)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->component('dashboard')
            ->where('stats.respondents', 1)
            ->where('stats.examinations', 2)
            ->where('stats.examinations_this_month', 1)
            ->where('stats.photos', 3)
            ->where('stats.locations', 1));

        $this->actingAs(User::factory()->admin()->create())->get('/dashboard')
            ->assertInertia(fn (Assert $page) => $page->where('stats.examinations', 3)->where('stats.photos', 4));
    }

    public function test_php_statistics_use_one_data_point_per_first_level_folder_or_examination(): void
    {
        $researcher = User::factory()->create();
        $respondent = Respondent::factory()->create(['created_by' => $researcher->id]);

        $withFolders = Examination::factory()->withoutScore()->for($respondent)->create();
        $pre = ExaminationFolder::factory()->for($withFolders)->create(['php_score' => 2.0]);
        ExaminationFolder::factory()->for($withFolders)->create(['php_score' => 1.0]);
        ExaminationFolder::factory()->childOf($pre)->create();
        Examination::factory()->for($respondent)->create(['php_score' => 3.6]);
        Examination::factory()->withoutScore()->for($respondent)->create();
        Examination::factory()->for($respondent)->create(['php_score' => 4.0])->delete();

        $this->actingAs($researcher)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('php.data_points', 3)
            ->where('php.average', 2.2)
            ->where('php.average_category', 'Sedang')
            ->where('php.categories.1.label', 'Baik')
            ->where('php.categories.1.count', 1)
            ->where('php.categories.2.count', 1)
            ->where('php.categories.3.count', 1));
    }

    public function test_an_empty_account_has_no_average(): void
    {
        $this->actingAs(User::factory()->create())->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->where('stats.examinations', 0)
            ->where('php.average', null)
            ->where('php.data_points', 0)
            ->has('recent', 0));
    }

    public function test_recent_examinations_are_the_latest_recorded_first(): void
    {
        $researcher = User::factory()->create();
        $respondent = Respondent::factory()->create(['created_by' => $researcher->id, 'name' => 'Ahmad']);
        foreach (range(1, 7) as $day) {
            Carbon::setTestNow("2026-12-{$day} 09:00:00");
            Examination::factory()->for($respondent)->create(['examined_at' => "2026-12-0{$day}"]);
        }
        Carbon::setTestNow();

        $this->actingAs($researcher)->get('/dashboard')->assertInertia(fn (Assert $page) => $page
            ->has('recent', 5)
            ->where('recent.0.examined_at', '2026-12-07')
            ->where('recent.0.respondent.name', 'Ahmad'));
    }
}
