import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ToastContext } from '../../context/ToastContext';
import { useBrowseGate } from '../../context/BrowseGateContext';
import { updateMovieStatus } from '../../services/movieStatus';
import { prepareReviewWrite, resolveMovieForReview } from '../../services/reviews';
import { completionFromError } from '../../utils/profileCompletion';
import { getBrowseDestination } from './browseDestination';
import { movieDetailPath } from './movieDetailPath';

export default function useBrowseWatchlist(userId, initialWatchlist) {
    const gate = useBrowseGate();
    const showToast = useContext(ToastContext);
    const { pathname, search, hash, state, key: locationKey } = useLocation();
    const navigate = useNavigate();
    const [records, setRecords] = useState({});
    const [completion, setCompletion] = useState(null);
    const [error, setError] = useState('');
    const busy = useRef(new Set());
    const localIds = useRef(new Map());
    const resumed = useRef(null);

    const save = useCallback(async (movie, next, previous) => {
        const key = movieDetailPath(movie);
        if (!key || !userId || busy.current.has(key)) return;

        busy.current.add(key);
        setError('');
        setCompletion(null);
        setRecords((current) => ({ ...current, [key]: { active: next, saving: true } }));

        let active = previous;

        try {
            await prepareReviewWrite();
            const localId = movie.local_movie_id ?? localIds.current.get(key) ?? await resolveMovieForReview(movie.tmdb_id);
            localIds.current.set(key, localId);
            const updated = await updateMovieStatus(localId, { in_watchlist: next });
            active = updated.in_watchlist;
            showToast?.({ message: active ? 'Added to your watchlist.' : 'Removed from your watchlist.' });
        } catch (failure) {
            const incomplete = completionFromError(failure);
            setCompletion(incomplete);
            const message = incomplete ? 'Complete your profile to use your watchlist.'
                : 'Could not update your watchlist. Try again.';
            setError(message);
            showToast?.({ tone: 'error', message });
        } finally {
            busy.current.delete(key);
            setRecords((current) => ({ ...current, [key]: { active, saving: false } }));
        }
    }, [showToast, userId]);

    const pendingId = state?.browseWatchlist;
    useEffect(() => {
        if (!userId || resumed.current === locationKey || pendingId === undefined ||
            !getBrowseDestination({ pathname, search, hash, watchlistTmdbId: pendingId })) return;

        resumed.current = locationKey;
        navigate({ pathname, search, hash }, { replace: true });
        void save({ tmdb_id: pendingId }, true, undefined);
    }, [hash, locationKey, navigate, pathname, pendingId, save, search, userId]);

    function forMovie(movie) {
        if (!movie || movie.catalog_deactivated) return null;
        const key = movieDetailPath(movie);
        if (!key) return null;
        const record = records[key];
        const known = record?.active ?? initialWatchlist?.has(movie.tmdb_id);
        return {
            active: known ?? false,
            saving: record?.saving ?? false,
            toggle(event) {
                const destination = { pathname, search, hash, watchlistTmdbId: movie.tmdb_id };
                if (gate?.requestSignIn(destination, 'Sign in to add films to your watchlist.', event.currentTarget)) return;
                void save(movie, !known, known);
            },
        };
    }

    return { forMovie, completion, error };
}
