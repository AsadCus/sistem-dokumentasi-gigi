<?php

namespace App\Policies;

use App\Models\Respondent;
use App\Models\User;

/**
 * Researchers work only with the respondents they recorded; admins with all of them.
 */
class RespondentPolicy
{
    public function view(User $user, Respondent $respondent): bool
    {
        return $this->owns($user, $respondent);
    }

    public function update(User $user, Respondent $respondent): bool
    {
        return $this->owns($user, $respondent);
    }

    public function delete(User $user, Respondent $respondent): bool
    {
        return $this->owns($user, $respondent);
    }

    private function owns(User $user, Respondent $respondent): bool
    {
        return $user->isAdmin() || $respondent->created_by === $user->id;
    }
}
