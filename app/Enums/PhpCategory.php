<?php

namespace App\Enums;

/**
 * Patient Hygiene Performance (PHP) Index categories.
 *
 * Ranges: Sangat Baik 0, Baik 0.1-1.7, Sedang 1.8-3.4, Buruk 3.5-5.
 */
enum PhpCategory: string
{
    case VeryGood = 'sangat_baik';
    case Good = 'baik';
    case Fair = 'sedang';
    case Poor = 'buruk';

    public const MIN_SCORE = 0.0;

    public const MAX_SCORE = 5.0;

    public static function fromScore(float|string|null $score): ?self
    {
        if ($score === null || $score === '') {
            return null;
        }

        $score = round((float) $score, 2);

        return match (true) {
            $score <= 0.0 => self::VeryGood,
            $score <= 1.7 => self::Good,
            $score <= 3.4 => self::Fair,
            default => self::Poor,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::VeryGood => 'Sangat Baik',
            self::Good => 'Baik',
            self::Fair => 'Sedang',
            self::Poor => 'Buruk',
        };
    }
}
