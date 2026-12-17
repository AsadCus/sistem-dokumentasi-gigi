<?php

namespace Tests\Feature\Settings;

use App\Enums\Role;
use App\Models\Respondent;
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
        $user = User::factory()->admin()->create(['name' => 'Elsinta']);
        User::factory()->create(['name' => 'Ahmad']);

        $this->actingAs($user)->get('/settings/users')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('settings/users')
                ->has('users', 2)
                ->where('users.1.name', 'Elsinta')
                ->where('users.1.is_current', true));
    }

    public function test_an_admin_can_add_a_team_member(): void
    {
        $user = User::factory()->admin()->create();

        $this->actingAs($user)->post('/settings/users', [
            'name' => 'Peneliti Dua',
            'email' => 'peneliti2@example.com',
            'password' => 'rahasia-panjang',
            'password_confirmation' => 'rahasia-panjang',
            'role' => 'peneliti',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $member = User::where('email', 'peneliti2@example.com')->firstOrFail();
        $this->assertTrue(Hash::check('rahasia-panjang', $member->password));
        $this->assertSame(Role::Researcher, $member->role);

        $this->post('/logout');
        $this->post('/login', ['email' => 'peneliti2@example.com', 'password' => 'rahasia-panjang']);
        $this->assertAuthenticatedAs($member);
    }

    public function test_new_member_email_must_be_unique(): void
    {
        $user = User::factory()->admin()->create(['email' => 'ada@example.com']);

        $this->actingAs($user)->post('/settings/users', [
            'name' => 'Duplikat',
            'email' => 'ada@example.com',
            'password' => 'rahasia-panjang',
            'password_confirmation' => 'rahasia-panjang',
            'role' => 'peneliti',
        ])->assertSessionHasErrors(['email' => 'Email sudah dipakai.']);
    }

    public function test_an_admin_can_remove_another_member_but_not_themselves(): void
    {
        $user = User::factory()->admin()->create();
        $other = User::factory()->create();

        $this->actingAs($user)->delete("/settings/users/{$user->id}")->assertForbidden();
        $this->assertModelExists($user);

        $this->delete("/settings/users/{$other->id}")->assertRedirect();
        $this->assertModelMissing($other);
    }

    public function test_members_who_still_own_respondents_are_not_deleted(): void
    {
        $admin = User::factory()->admin()->create();
        $researcher = User::factory()->create();
        Respondent::factory()->create(['created_by' => $researcher->id])->delete();

        $this->actingAs($admin)->delete("/settings/users/{$researcher->id}")->assertSessionHas('error');
        $this->assertModelExists($researcher);
    }

    public function test_researchers_cannot_manage_users(): void
    {
        $researcher = User::factory()->create();

        $this->actingAs($researcher)->get('/settings/users')->assertForbidden();
        $this->post('/settings/users', [
            'name' => 'X', 'email' => 'x@example.com', 'password' => 'rahasia-panjang',
            'password_confirmation' => 'rahasia-panjang', 'role' => 'admin',
        ])->assertForbidden();
        $this->delete('/settings/users/'.User::factory()->create()->id)->assertForbidden();

        $this->get('/settings/profile')->assertInertia(fn (Assert $page) => $page->where('auth.can.manageUsers', false));
    }

    public function test_guests_cannot_manage_users(): void
    {
        $this->get('/settings/users')->assertRedirect('/login');
        $this->post('/settings/users', [])->assertRedirect('/login');
    }
}
