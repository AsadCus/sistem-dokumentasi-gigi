<?php

namespace Tests\Feature;

use App\Models\Examination;
use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Activitylog\Models\Activity;
use Tests\TestCase;

class DataOwnershipTest extends TestCase
{
    use RefreshDatabase;

    private User $researcher;

    private User $otherResearcher;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->researcher = User::factory()->create();
        $this->otherResearcher = User::factory()->create();
        $this->admin = User::factory()->admin()->create();
    }

    public function test_researchers_only_see_their_own_respondents(): void
    {
        $location = Location::factory()->create();
        Respondent::factory()->for($location)->create(['name' => 'Milik Saya', 'created_by' => $this->researcher->id]);
        Respondent::factory()->for($location)->create(['name' => 'Milik Lain', 'created_by' => $this->otherResearcher->id]);

        $this->actingAs($this->researcher)->get('/respondents')
            ->assertInertia(fn (Assert $page) => $page
                ->has('respondents.data', 1)
                ->where('respondents.data.0.name', 'Milik Saya'));

        $this->get('/locations')
            ->assertInertia(fn (Assert $page) => $page->where('locations.data.0.respondents_count', 1));

        $this->actingAs($this->admin)->get('/respondents')
            ->assertInertia(fn (Assert $page) => $page
                ->has('respondents.data', 2)
                ->has('respondents.data.0.created_by.name'));
    }

    public function test_researchers_cannot_open_change_or_delete_other_researchers_respondents(): void
    {
        $other = Respondent::factory()->create(['created_by' => $this->otherResearcher->id]);
        $payload = ['name' => 'X', 'gender' => 'L', 'birth_date' => '2015-01-01', 'location_id' => $other->location_id];

        $this->actingAs($this->researcher);
        $this->get("/respondents/{$other->id}")->assertForbidden();
        $this->get("/respondents/{$other->id}/edit")->assertForbidden();
        $this->put("/respondents/{$other->id}", $payload)->assertForbidden();
        $this->delete("/respondents/{$other->id}")->assertForbidden();
        $this->assertNotSoftDeleted($other);

        $this->actingAs($this->admin)->get("/respondents/{$other->id}")->assertOk();
    }

    public function test_new_respondents_belong_to_the_user_who_recorded_them(): void
    {
        $location = Location::factory()->create();

        $this->actingAs($this->researcher)->post('/respondents', [
            'name' => 'Ahmad', 'gender' => 'L', 'birth_date' => '2016-12-20', 'location_id' => $location->id,
            'created_by' => $this->otherResearcher->id,
        ])->assertSessionHasNoErrors();

        $this->assertSame($this->researcher->id, Respondent::firstOrFail()->created_by);
    }

    public function test_examinations_are_visible_through_their_respondent(): void
    {
        $mine = Examination::factory()->for(Respondent::factory()->state(['created_by' => $this->researcher->id]))->create();
        Examination::factory()->for(Respondent::factory()->state(['created_by' => $this->otherResearcher->id]))->create();

        $this->assertSame([$mine->id], Examination::visibleTo($this->researcher)->pluck('id')->all());
        $this->assertSame(2, Examination::visibleTo($this->admin)->count());
        $this->assertTrue($this->researcher->can('update', $mine));
        $this->assertFalse($this->otherResearcher->can('view', $mine));
    }

    public function test_changes_to_research_data_are_audited_with_the_user_who_made_them(): void
    {
        $respondent = Respondent::factory()->create(['name' => 'Lama', 'created_by' => $this->researcher->id]);

        $this->actingAs($this->researcher)->put("/respondents/{$respondent->id}", [
            'name' => 'Baru', 'gender' => $respondent->gender->value,
            'birth_date' => $respondent->birth_date->toDateString(), 'location_id' => $respondent->location_id,
        ])->assertSessionHasNoErrors();

        $activity = Activity::forSubject($respondent)->where('event', 'updated')->latest('id')->firstOrFail();
        $this->assertTrue($activity->causer->is($this->researcher));
        $this->assertSame('Lama', $activity->properties['old']['name']);
        $this->assertSame('Baru', $activity->properties['attributes']['name']);
    }

    public function test_user_audit_entries_never_contain_the_password(): void
    {
        $user = User::factory()->create();
        $user->update(['password' => 'kata-sandi-baru']);

        Activity::forSubject($user)->get()->each(function (Activity $activity) {
            $this->assertArrayNotHasKey('password', $activity->properties['attributes'] ?? []);
        });
    }
}
