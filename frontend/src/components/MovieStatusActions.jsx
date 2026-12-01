import { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LuCheck, LuEye, LuPlus } from 'react-icons/lu';
import { ToastContext } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';
import { getMovieStatus, updateMovieStatus } from '../services/movieStatus';
import { prepareReviewWrite, resolveMovieForReview } from '../services/reviews';
import ErrorState from './ui/ErrorState';
import { retryAfterDeadline } from './ui/retryAfter';

export default function MovieStatusActions({ movie, children }) {
    const auth = useAuth();
    const identity = movie?.tmdb_id ?? movie?.local_movie_id ?? 'no-id';

    return (
        <MovieStatusContent key={`${auth.user?.id ?? 'guest'}:${identity}`}
            movie={movie} auth={auth} render={children} />
    );
}

const defaultStatus = { in_watchlist: false, is_watched: false, watched_at: null };
const successMessages = {
    in_watchlist: ['Removed from your watchlist.', 'Added to your watchlist.'],
    is_watched: ['Marked as unwatched.', 'Marked as watched.'],
};

function MovieStatusContent({ movie, auth, render }) {
    const { user, loading, profileCompletion } = auth;
    const location = useLocation();
    const toast = useContext(ToastContext);
    const initialId = movie?.local_movie_id;
    const canResolve = initialId === null && Number.isInteger(movie.tmdb_id) &&
        movie.tmdb_id > 0 && movie.tmdb_id <= 2147483647;
    const inactive = movie?.catalog_deactivated || movie?.is_active === false;
    const validId = typeof initialId === 'string' && /^[1-9]\d*$/.test(initialId);
    const canAct = !loading && Boolean(user) && profileCompletion?.complete !== false && !inactive;
    const canLoad = canAct && validId;
    const [result, setResult] = useState(null);
    const [optimistic, setOptimistic] = useState(null);
    const [saving, setSaving] = useState(false);
    const [writeError, setWriteError] = useState('');
    const [attempt, setAttempt] = useState(0);
    const [tear, setTear] = useState(false);
    const busy = useRef(false);
    const latestWrite = useRef(null);

    useEffect(() => () => latestWrite.current?.abort(), []);

    useEffect(() => {
        if (!canLoad) return;
        const controller = new AbortController();

        getMovieStatus(initialId, { signal: controller.signal }).then((data) => {
            if (!controller.signal.aborted) setResult({ attempt, data });
        }).catch((error) => {
            if (!controller.signal.aborted) setResult({ attempt, error, retryAt: retryAfterDeadline(error) });
        });

        return () => controller.abort();
    }, [attempt, canLoad, initialId]);

    const current = result?.attempt === attempt ? result : null;
    const saved = current?.data ?? (canResolve ? defaultStatus : null);
    const status = optimistic ?? saved;

    async function changeStatus(field, value, previous = saved, undo = false) {
        if (!previous || busy.current || !canAct) return;

        busy.current = true;
        const controller = new AbortController();
        latestWrite.current = controller;
        setSaving(true);
        setWriteError('');
        setTear(field === 'is_watched' && value);
        setOptimistic({
            ...previous,
            [field]: value,
            watched_at: field === 'is_watched' ? (value ? new Date().toISOString() : null) : previous.watched_at,
        });

        try {
            const movieId = previous.movie_id ?? initialId ?? await resolve();
            if (controller.signal.aborted) return;
            const updated = await updateMovieStatus(movieId, { [field]: value });
            if (controller.signal.aborted) return;
            setResult({ attempt, data: { ...updated, movie_id: updated.movie_id ?? movieId } });
            toast?.({
                message: successMessages[field][Number(value)],
                undo: !undo && field === 'is_watched' && !value
                    ? () => changeStatus(field, true, { ...updated, movie_id: movieId }, true)
                    : undefined,
            });
        } catch (error) {
            if (controller.signal.aborted) return;
            const code = error.response?.status;
            const message = code === 403 ? 'Please complete your profile first.'
                : code === 401 ? 'Please sign in again.'
                : 'Unable to update your movie status. Please try again.';
            setWriteError(message);
            setTear(false);
            toast?.({ tone: 'error', message });
            if (undo) throw error;
        } finally {
            busy.current = false;
            latestWrite.current = null;
            if (!controller.signal.aborted) {
                setSaving(false);
                setOptimistic(null);
            }
        }

        async function resolve() {
            await prepareReviewWrite(controller.signal);
            return resolveMovieForReview(movie.tmdb_id, controller.signal);
        }
    }

    let controls;
    let notice;
    if (loading) {
        notice = <p role="status">Checking authentication…</p>;
    } else if (!user) {
        notice = <Link to="/login" state={{ from: location }}>Sign in to manage your watchlist and watched history</Link>;
    } else if (profileCompletion?.complete === false) {
        notice = <Link to="/profile?edit=1">Complete your profile to manage movie statuses</Link>;
    } else if (inactive) {
        controls = <StatusButtons status={defaultStatus} disabled />;
    } else if (!validId && !canResolve) {
        notice = <p>Watchlist and watched controls are unavailable for this movie.</p>;
    } else if (canLoad && !current) {
        notice = <p role="status">Loading your movie status…</p>;
    } else if (current?.error) {
        notice = <ErrorState message={current.error.response?.status === 404
            ? 'This movie is no longer available.' : 'Could not load your movie status.'}
            retryAt={current.retryAt} onRetry={() => setAttempt((value) => value + 1)} />;
    } else if (status) {
        controls = <StatusButtons status={status} disabled={saving} onChange={changeStatus} />;
        notice = writeError ? <p className="mp-text-danger" role="alert">{writeError}</p>
            : saving ? <p role="status">Saving changes…</p> : null;
    }

    return render ? render({ controls, notice, status, tear }) : <>{controls}{notice}</>;
}

function StatusButtons({ status, disabled, onChange }) {
    return (
        <>
            <button type="button" className={status.in_watchlist ? 'btn btn-outline-secondary' : 'btn btn-primary'}
                aria-pressed={status.in_watchlist} disabled={disabled}
                title={status.in_watchlist ? 'Remove from watchlist' : undefined}
                onClick={() => onChange('in_watchlist', !status.in_watchlist)}>
                {status.in_watchlist ? <LuCheck aria-hidden="true" /> : <LuPlus aria-hidden="true" />}
                {status.in_watchlist ? 'On watchlist' : 'Add to watchlist'}
            </button>
            <button type="button" className="btn btn-outline-secondary" aria-pressed={status.is_watched} disabled={disabled}
                title={status.is_watched ? 'Mark as unwatched' : undefined}
                onClick={() => onChange('is_watched', !status.is_watched)}>
                {status.is_watched ? <LuCheck aria-hidden="true" /> : <LuEye aria-hidden="true" />}
                {status.is_watched ? 'Watched' : 'Mark as watched'}
            </button>
        </>
    );
}
