<?php

namespace App\Policies;

use App\Models\User;

/**
 * Only admins manage team members. Nobody can delete their own account.
 */
class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isAdmin();
    }

    public function delete(User $user, User $member): bool
    {
        return $user->isAdmin() && ! $user->is($member);
    }
}
