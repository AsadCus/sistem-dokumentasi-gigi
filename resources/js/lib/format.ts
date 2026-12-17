/** "2026-12-17" -> "17/12/2026". Dates arrive from the server as plain Y-m-d strings. */
export function formatDate(value: string | null | undefined): string {
    if (!value) {
        return '-';
    }

    const [year, month, day] = value.slice(0, 10).split('-');

    return `${day}/${month}/${year}`;
}

/** Whole years between a birth date and another date, both as Y-m-d strings. */
export function ageOn(birthDate: string, date: string): number | null {
    if (!birthDate || !date) {
        return null;
    }

    const [by, bm, bd] = birthDate.split('-').map(Number);
    const [y, m, d] = date.split('-').map(Number);
    let age = y - by;

    if (m < bm || (m === bm && d < bd)) {
        age--;
    }

    return age >= 0 ? age : null;
}

/** Today's date as Y-m-d in the browser's timezone. */
export function today(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');

    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatScore(score: string | number | null | undefined): string {
    if (score === null || score === undefined || score === '') {
        return '-';
    }

    return Number(score).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}
