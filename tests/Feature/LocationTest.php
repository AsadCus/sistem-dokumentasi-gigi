<?php

namespace Tests\Feature;

use App\Models\Location;
use App\Models\Respondent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class LocationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->actingAs(User::factory()->admin()->create());
    }

    public function test_index_searches_sorts_and_counts_respondents(): void
    {
        $slb = Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        Location::factory()->create(['name' => 'SD Inpres Antang']);
        Respondent::factory()->count(2)->for($slb)->create();

        $this->get('/locations?search=slbn')
            ->assertInertia(fn (Assert $page) => $page
                ->component('locations/index')
                ->has('locations.data', 1)
                ->where('locations.data.0.name', 'SLBN 2 Makassar')
                ->where('locations.data.0.respondents_count', 2)
                ->where('filters.search', 'slbn'));

        $this->get('/locations?sort=respondents_count&direction=desc&per_page=25')
            ->assertInertia(fn (Assert $page) => $page
                ->where('locations.data.0.name', 'SLBN 2 Makassar')
                ->where('locations.per_page', 25)
                ->where('filters.sort', 'respondents_count'));
    }

    public function test_unknown_sort_columns_fall_back_to_the_default(): void
    {
        $this->get('/locations?sort=password&direction=sideways&per_page=999')
            ->assertInertia(fn (Assert $page) => $page
                ->where('filters.sort', 'name')
                ->where('filters.direction', 'asc')
                ->where('filters.per_page', 10));
    }

    public function test_locations_can_be_created_updated_and_must_be_unique(): void
    {
        $this->post('/locations', ['name' => 'SD 1 Makassar', 'address' => 'Jl. Contoh'])
            ->assertSessionHasNoErrors();
        $location = Location::where('name', 'SD 1 Makassar')->firstOrFail();

        $this->post('/locations', ['name' => 'SD 1 Makassar'])
            ->assertSessionHasErrors(['name' => 'Nama lokasi sudah dipakai.']);

        $this->patch("/locations/{$location->id}", ['name' => 'SD 1 Makassar', 'address' => null])
            ->assertSessionHasNoErrors();
        $this->assertNull($location->fresh()->address);
    }

    public function test_locations_in_use_are_not_deleted(): void
    {
        $used = Location::factory()->create();
        Respondent::factory()->for($used)->create()->delete();
        $unused = Location::factory()->create();

        $this->delete("/locations/{$used->id}")->assertSessionHas('error');
        $this->assertModelExists($used);

        $this->delete("/locations/{$unused->id}")->assertSessionHas('success');
        $this->assertModelMissing($unused);
    }

    public function test_options_endpoint_filters_by_name(): void
    {
        Location::factory()->create(['name' => 'SLBN 2 Makassar']);
        Location::factory()->create(['name' => 'SD Inpres Antang']);

        $this->getJson('/locations/options?search=antang')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.name', 'SD Inpres Antang');
    }
}
