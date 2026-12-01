export function retryAfterDeadline(error, fallbackSeconds = 0) {
    const { status, headers } = error?.response ?? {};
    if (status !== 429 && status !== 503) return null;

    const header = headers?.['retry-after'] ?? headers?.get?.('retry-after');
    const raw = typeof header === 'string' ? header.trim() : header;
    if (typeof raw === 'number' || (typeof raw === 'string' && /^\d+$/.test(raw))) {
        const seconds = Number(raw);
        if (Number.isSafeInteger(seconds) && seconds >= 0) {
            const deadline = Date.now() + seconds * 1000;
            if (deadline <= 8.64e15) return deadline;
        }
    } else if (typeof raw === 'string' && /GMT$/i.test(raw)) {
        const date = Date.parse(raw);
        if (Number.isFinite(date)) return date;
    }

    return fallbackSeconds ? Date.now() + fallbackSeconds * 1000 : null;
}
