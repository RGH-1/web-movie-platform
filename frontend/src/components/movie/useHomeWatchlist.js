import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ToastContext } from '../../context/ToastContext';
import { useBrowseGate } from '../../context/BrowseGateContext';
import { updateMovieStatus } from '../../services/movieStatus';
import { prepareReviewWrite, resolveMovieForReview } from '../../services/reviews';
import { completionFromError } from '../../utils/profileCompletion';

export default function useHomeWatchlist(userId, movie, initialWatchlist) {
    const gate = useBrowseGate();
    const showToast = useContext(ToastContext);
    const location = useLocation();
    const navigate = useNavigate();
    const [overrides, setOverrides] = useState({});
    const [completion, setCompletion] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const busy = useRef(false);
    const resumed = useRef(null);
    const id = movie?.tmdb_id;
    const active = overrides[id] ?? initialWatchlist?.has(id) ?? false;

    const save = useCallback(async (movie, next, previous) => {
        if (busy.current || !userId) return;
        const target = movie.tmdb_id;
        busy.current = true;
        setSaving(true);
        setError('');
        setOverrides((current) => ({ ...current, [target]: next }));

        try {
            await prepareReviewWrite();
            const localId = movie.local_movie_id ?? await resolveMovieForReview(target);
            const updated = await updateMovieStatus(localId, { in_watchlist: next });
            setOverrides((current) => ({ ...current, [target]: updated.in_watchlist }));
            showToast?.({ message: next ? 'Added to your watchlist.' : 'Removed from your watchlist.' });
        } catch (error) {
            setOverrides((current) => ({ ...current, [target]: previous }));
            const incomplete = completionFromError(error);
            setCompletion(incomplete);
            const message = incomplete ? 'Complete your profile to use your watchlist.'
                : 'Could not update your watchlist. Try again.';
            setError(message);
            showToast?.({ tone: 'error', message });
        } finally {
            busy.current = false;
            setSaving(false);
        }
    }, [showToast, userId]);

    const pendingId = location.state?.browseWatchlist;
    useEffect(() => {
        if (!userId || !Number.isInteger(pendingId) || pendingId < 1 || pendingId > 2147483647 ||
            resumed.current === location.key) return;

        resumed.current = location.key;
        navigate('/', { replace: true });
        save({ tmdb_id: pendingId }, true, undefined);
    }, [location.key, navigate, pendingId, save, userId]);

    function toggle(event) {
        const destination = { pathname: '/', watchlistTmdbId: id };
        if (gate?.requestSignIn(destination, 'Sign in to add films to your watchlist.', event.currentTarget)) return;
        save(movie, !active, active);
    }

    return { active, saving, completion, error, toggle };
}
