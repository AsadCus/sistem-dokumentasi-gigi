/** Mirrors App\Enums\PhpCategory::fromScore() so the form can show the category while typing. */
export function phpCategory(score: string | number | null | undefined): string | null {
    if (score === null || score === undefined || score === '') {
        return null;
    }

    const value = Math.round(Number(score) * 100) / 100;

    if (Number.isNaN(value) || value < 0 || value > 5) {
        return null;
    }
    if (value <= 0) return 'Sangat Baik';
    if (value <= 1.7) return 'Baik';
    if (value <= 3.4) return 'Sedang';

    return 'Buruk';
}
