<?php

namespace App\Enums;

enum Role: string
{
    /** Sees and manages all data, and manages team members. */
    case Admin = 'admin';

    /** Records respondents and examinations; sees only their own data. */
    case Researcher = 'peneliti';

    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin',
            self::Researcher => 'Peneliti',
        };
    }
}
