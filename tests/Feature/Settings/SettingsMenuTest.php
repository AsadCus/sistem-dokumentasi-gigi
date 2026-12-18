<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SettingsMenuTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_settings_menu_page_is_displayed(): void
    {
        $this->actingAs(User::factory()->create())
            ->get('/settings')
            ->assertInertia(fn (Assert $page) => $page->component('settings/index'));
    }

    public function test_guests_are_sent_to_the_login_page(): void
    {
        $this->get('/settings')->assertRedirect('/login');
    }
}
