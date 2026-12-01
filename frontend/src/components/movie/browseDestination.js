const pendingKey = 'pendingBrowseDestination';
const maxAge = 10 * 60 * 1000;

export function getBrowseDestination(value) {
    const { pathname, search = '', hash = '', watchlistTmdbId } = value ?? {};
    if (typeof search !== 'string' || (search && !search.startsWith('?'))) return null;
    if (typeof hash !== 'string' || (hash && !hash.startsWith('#'))) return null;
    if (watchlistTmdbId !== undefined) {
        const validId = Number.isInteger(watchlistTmdbId) && watchlistTmdbId > 0 && watchlistTmdbId <= 2147483647;
        return validId && (pathname === '/' || pathname === '/movies')
            ? { pathname, search, hash, watchlistTmdbId } : null;
    }
    if (typeof pathname !== 'string' || !/^\/movies(?:\/(?:local\/)?[1-9][0-9]{0,18})?$/.test(pathname)) return null;
    return { pathname, search, hash };
}

export function browseSearchDestination(q) {
    return { pathname: '/movies', search: '?' + new URLSearchParams({ q }).toString() };
}

export function isPlainLinkClick(event) {
    return !event.defaultPrevented && event.button === 0 &&
        !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export function rememberBrowseDestination(value) {
    const destination = getBrowseDestination(value);
    try {
        if (destination) {
            sessionStorage.setItem(pendingKey, JSON.stringify({ destination, expiresAt: Date.now() + maxAge }));
        } else {
            sessionStorage.removeItem(pendingKey);
        }
    } catch {
        // Continue with the regular OAuth redirect if storage is unavailable.
    }
}

export function takeBrowseDestination() {
    try {
        const stored = sessionStorage.getItem(pendingKey);
        sessionStorage.removeItem(pendingKey);
        const pending = JSON.parse(stored);
        return pending?.expiresAt > Date.now() ? getBrowseDestination(pending.destination) : null;
    } catch {
        return null;
    }
}
