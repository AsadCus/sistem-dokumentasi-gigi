<?php

namespace App\Policies;

use App\Models\Examination;
use App\Models\User;

/**
 * An examination follows its respondent: whoever may work with the respondent may work with its examinations.
 */
class ExaminationPolicy
{
    public function view(User $user, Examination $examination): bool
    {
        return $user->can('view', $examination->respondent);
    }

    public function update(User $user, Examination $examination): bool
    {
        return $user->can('update', $examination->respondent);
    }

    public function delete(User $user, Examination $examination): bool
    {
        return $user->can('delete', $examination->respondent);
    }
}
