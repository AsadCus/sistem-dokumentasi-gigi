<?php

namespace App\Http\Controllers\Settings;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\StoreUserRequest;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Team members. There is no public registration: existing users add new accounts here.
 */
class UserController extends Controller
{
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', User::class);

        return Inertia::render('settings/users', [
            'users' => User::orderBy('name')->withCount('respondents')->get()->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role->value,
                'role_label' => $user->role->label(),
                'respondents_count' => $user->respondents_count,
                'created_at' => $user->created_at?->toDateString(),
                'is_current' => $user->is($request->user()),
            ]),
            'roles' => collect(Role::cases())->map(fn (Role $role) => ['value' => $role->value, 'label' => $role->label()]),
        ]);
    }

    public function store(StoreUserRequest $request): RedirectResponse
    {
        Gate::authorize('create', User::class);

        User::create([
            ...$request->safe()->only(['name', 'email', 'role']),
            'password' => Hash::make($request->validated('password')),
        ]);

        return back()->with('success', 'Anggota tim ditambahkan.');
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        Gate::authorize('delete', $user);

        if ($user->respondents()->withTrashed()->exists()) {
            return back()->with('error', "Akun {$user->name} masih memiliki data responden dan tidak bisa dihapus.");
        }

        $user->delete();

        return back()->with('success', "Akun {$user->name} dihapus.");
    }
}
