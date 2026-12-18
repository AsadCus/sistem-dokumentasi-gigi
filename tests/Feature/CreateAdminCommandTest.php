<?php

namespace Tests\Feature;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CreateAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_creates_a_verified_admin_who_can_log_in(): void
    {
        $this->artisan('users:create-admin', ['--name' => 'Asad', '--email' => 'asad@example.com'])
            ->expectsQuestion('Password (minimal 8 karakter)', 'rahasia-panjang')
            ->assertSuccessful();

        $admin = User::sole();
        $this->assertSame(Role::Admin, $admin->role);
        $this->assertNotNull($admin->email_verified_at);
        $this->assertTrue(Hash::check('rahasia-panjang', $admin->password));

        $this->post('/login', ['email' => 'asad@example.com', 'password' => 'rahasia-panjang'])->assertRedirect('/dashboard');
    }

    public function test_it_refuses_a_taken_email_or_a_short_password(): void
    {
        User::factory()->create(['email' => 'asad@example.com']);

        $this->artisan('users:create-admin', ['--name' => 'Asad', '--email' => 'asad@example.com'])
            ->expectsQuestion('Password (minimal 8 karakter)', 'rahasia-panjang')
            ->assertFailed();

        $this->artisan('users:create-admin', ['--name' => 'Budi', '--email' => 'budi@example.com'])
            ->expectsQuestion('Password (minimal 8 karakter)', 'pendek')
            ->assertFailed();

        $this->assertSame(1, User::count());
    }
}
