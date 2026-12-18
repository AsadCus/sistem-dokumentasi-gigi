/** Laravel's CSRF token, which it also keeps in the XSRF-TOKEN cookie. */
export function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/** Sends JSON to the app outside of an Inertia visit and returns the JSON reply, or throws with a readable message. */
export async function sendJson<T>(method: 'POST' | 'PUT' | 'DELETE', url: string, body: unknown): Promise<T> {
    const response = await fetch(url, {
        method,
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        body: JSON.stringify(body),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        const firstError = data.errors ? (Object.values(data.errors as Record<string, string[]>)[0]?.[0] ?? null) : null;
        throw new Error(firstError ?? (response.status === 419 ? 'Sesi habis. Muat ulang halaman.' : (data.message ?? 'Gagal menyimpan.')));
    }

    return data as T;
}
