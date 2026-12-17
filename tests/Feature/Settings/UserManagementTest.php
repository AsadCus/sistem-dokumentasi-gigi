<?php

namespace Tests\Feature\Settings;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class UserManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_team_members_page_lists_users(): void
    {
        $user = User::factory()->create(['name' => 'Elsinta']);
        User::factory()->create(['name' => 'Ahmad']);

        $this->actingAs($user)->get('/settings/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/users')
                ->has('users', 2)
                ->where('users.1.name', 'Elsinta')
                ->where('users.1.is_current', true));
    }

    public function test_a_user_can_add_a_team_member(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/settings/users', [
            'name' => 'Peneliti Dua',
            'email' => 'peneliti2@example.com',
            'password' => 'rahasia-panjang',
            'password_confirmation' => 'rahasia-panjang',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $member = User::where('email', 'peneliti2@example.com')->firstOrFail();
        $this->assertTrue(Hash::check('rahasia-panjang', $member->password));

        $this->post('/logout');
        $this->post('/login', ['email' => 'peneliti2@example.com', 'password' => 'rahasia-panjang']);
        $this->assertAuthenticatedAs($member);
    }

    public function test_new_member_email_must_be_unique(): void
    {
        $user = User::factory()->create(['email' => 'ada@example.com']);

        $this->actingAs($user)->post('/settings/users', [
            'name' => 'Duplikat',
            'email' => 'ada@example.com',
            'password' => 'rahasia-panjang',
            'password_confirmation' => 'rahasia-panjang',
        ])->assertSessionHasErrors(['email' => 'Email sudah dipakai.']);
    }

    public function test_a_user_can_remove_another_member_but_not_themselves(): void
    {
        $user = User::factory()->create();
        $other = User::factory()->create();

        $this->actingAs($user)->delete("/settings/users/{$user->id}")->assertForbidden();
        $this->assertModelExists($user);

        $this->delete("/settings/users/{$other->id}")->assertRedirect();
        $this->assertModelMissing($other);
    }

    public function test_guests_cannot_manage_users(): void
    {
        $this->get('/settings/users')->assertRedirect('/login');
        $this->post('/settings/users', [])->assertRedirect('/login');
    }
}
