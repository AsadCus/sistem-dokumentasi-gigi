<?php

namespace Tests\Unit;

use App\Enums\PhpCategory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PhpCategoryTest extends TestCase
{
    public static function scores(): array
    {
        return [
            'zero' => [0, PhpCategory::VeryGood],
            'lowest good' => [0.1, PhpCategory::Good],
            'highest good' => [1.7, PhpCategory::Good],
            'lowest fair' => [1.8, PhpCategory::Fair],
            'mockup example' => [2.1, PhpCategory::Fair],
            'highest fair' => [3.4, PhpCategory::Fair],
            'lowest poor' => [3.5, PhpCategory::Poor],
            'max' => [5, PhpCategory::Poor],
            'decimal string from database' => ['1.70', PhpCategory::Good],
        ];
    }

    #[DataProvider('scores')]
    public function test_score_maps_to_category(float|string $score, PhpCategory $expected): void
    {
        $this->assertSame($expected, PhpCategory::fromScore($score));
    }

    public function test_empty_score_has_no_category(): void
    {
        $this->assertNull(PhpCategory::fromScore(null));
        $this->assertNull(PhpCategory::fromScore(''));
    }
}
