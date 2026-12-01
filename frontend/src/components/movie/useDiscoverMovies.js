import { useEffect, useRef, useState } from 'react';
import { discoverMovies, getPopularMovies, getUpcomingMovies, searchMovies } from '../../services/movies';
import { retryAfterDeadline } from '../ui/retryAfter';

const maxPage = 500;
const restoreBatchSize = 4;

function loadPage(key, page) {
    const [tab, value] = JSON.parse(key);
    if (tab === 'browse') return discoverMovies(value, page);
    if (tab === 'search') return searchMovies(value, page);
    return tab === 'upcoming' ? getUpcomingMovies(page) : getPopularMovies(page);
}

function totalPages(page) {
    return Math.max(1, Math.min(maxPage, Number(page?.meta?.total_pages) || 1));
}

export function readDiscoverDepth(value) {
    if (!value || !/^\d+$/.test(value)) return 1;
    return Math.min(maxPage, Math.max(1, Number(value)));
}

export function useDiscoverMovies(key, depth, enabled) {
    const cache = useRef(new Map());
    const [result, setResult] = useState(null);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!enabled) return;

        let current = true;
        let pages = cache.current.get(key) ?? [];
        const publish = (error = null) => {
            if (!current) return;
            cache.current.delete(key);
            cache.current.set(key, pages);
            if (cache.current.size > 6) cache.current.delete(cache.current.keys().next().value);
            setResult({ key, depth, attempt, pages, error, retryAt: retryAfterDeadline(error) });
        };

        async function restore() {
            try {
                if (!pages.length) pages = [await loadPage(key, 1)];
                const limit = Math.min(depth, totalPages(pages[0]));
                while (current && pages.length < limit) {
                    const next = pages.length + 1;
                    const count = Math.min(restoreBatchSize, limit - next + 1);
                    const batch = await Promise.all(Array.from({ length: count }, (_, index) => loadPage(key, next + index)));
                    pages = [...pages, ...batch];
                }
                publish();
            } catch (error) {
                publish(error);
            }
        }

        queueMicrotask(() => { if (current) restore(); });
        return () => { current = false; };
    }, [attempt, depth, enabled, key]);

    const latest = enabled && result?.key === key ? result : null;
    const settled = latest?.depth === depth && latest?.attempt === attempt;
    const pages = latest?.pages.slice(0, depth) ?? [];
    const unique = new Map();
    for (const page of pages) {
        for (const movie of page.data) {
            const id = movie.tmdb_id != null ? `tmdb:${movie.tmdb_id}` : `local:${movie.local_movie_id}`;
            if (!unique.has(id)) unique.set(id, movie);
        }
    }

    return {
        movies: [...unique.values()],
        count: pages[0]?.meta?.total_results,
        loadedDepth: pages.length,
        hasMore: pages.length > 0 && pages.length < totalPages(pages[0]),
        loading: enabled && !settled,
        error: settled ? latest.error : null,
        retryAt: settled ? latest.retryAt : null,
        retry: () => setAttempt((value) => value + 1),
    };
}
