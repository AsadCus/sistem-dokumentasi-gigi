<?php

namespace App\Console\Commands;

use App\Enums\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

use function Laravel\Prompts\password;
use function Laravel\Prompts\text;

/**
 * Creates an admin account from the command line: the first account on a fresh server (there is
 * no public registration), or a way back in if every admin has lost access.
 */
class CreateAdmin extends Command
{
    protected $signature = 'users:create-admin {--name= : Full name} {--email= : Login email} {--password-stdin : Read the password from standard input instead of asking}';

    protected $description = 'Create an admin account (asks for the password)';

    public function handle(): int
    {
        $data = [
            'name' => $this->option('name') ?: text('Nama', required: true),
            'email' => $this->option('email') ?: text('Email', required: true),
            'password' => $this->option('password-stdin')
                ? trim((string) fgets(STDIN))
                : password('Password (minimal 8 karakter)', required: true),
        ];

        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', Password::defaults()],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::create([...$validator->validated(), 'role' => Role::Admin]);
        $user->forceFill(['email_verified_at' => now()])->save();

        $this->info("Admin {$user->email} dibuat. Masuk lewat halaman login.");

        return self::SUCCESS;
    }
}
