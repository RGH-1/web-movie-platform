import { useContext, useEffect, useId, useRef, useState } from 'react';
import InlineNotice from './ui/InlineNotice';
import { LuChevronDown, LuListPlus, LuX } from 'react-icons/lu';
import { ToastContext } from '../context/ToastContext';
import { useModalFocus } from '../hooks/useModalFocus';
import Skeleton from './ui/Skeleton';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { addMovieToList, getMyLists } from '../services/lists';
import { useAuth } from '../hooks/useAuth';
import { completionFromError } from '../utils/profileCompletion';
import MoviePagination from './MoviePagination';

export default function AddToList({ movie, onAdded }) {
    const toast = useContext(ToastContext);
    const pickerId = useId();
    const { user, profileCompletion } = useAuth();
    const location = useLocation();
    const [opened, setOpened] = useState(false);
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(false);
    const [selected, setSelected] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(null);
    const [unauthenticated, setUnauthenticated] = useState(false);
    const [incomplete, setIncomplete] = useState(false);
    const mutation = useRef(null);
    useEffect(() => () => mutation.current?.abort(), []);
    useEffect(() => {
        if (!opened || !user || incomplete || profileCompletion?.complete === false) return;
        const controller = new AbortController();
        getMyLists(page, { signal: controller.signal }).then((data) => {
            if (!controller.signal.aborted) setResult(data);
        }).catch((err) => {
            if (controller.signal.aborted) return;
            if (err.response?.status === 401) setUnauthenticated(true);
            else setError('Could not load your lists. Please try again.');
        }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
        return () => controller.abort();
    }, [opened, user, page, attempt, incomplete, profileCompletion?.complete]);

    function load(nextPage = page) {
        setOpened(true);
        setLoading(true);
        setResult(null);
        setError('');
        setSelected('');
        setSuccess(null);
        setPage(nextPage);
        setAttempt((value) => value + 1);
    }

    async function add(event) {
        event.preventDefault();
        if (!selected || busy) return;
        const controller = new AbortController();
        mutation.current = controller;
        setBusy(true);
        setError('');
        setSuccess(null);
        try {
            await addMovieToList(selected, movie, { signal: controller.signal });
            if (!controller.signal.aborted) {
                setSuccess(selected);
                onAdded?.(result.data.find(({ id }) => id === selected));
                toast?.({ message: 'Movie saved to your list.' });
            }
        } catch (err) {
            if (controller.signal.aborted) return;
            if (err.response?.status === 401) setUnauthenticated(true);
            else if (completionFromError(err)) setIncomplete(true);
            else setError(err.response?.status === 404
                ? 'The selected list or movie is no longer available. Refresh your lists or movie details.'
                : 'Could not add this movie. Please try again.');
        } finally { if (!controller.signal.aborted) setBusy(false); }
    }

    if (unauthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
    if (!user) return <Link to="/login" state={{ from: location }}>Log in to add to a list</Link>;
    if (incomplete || profileCompletion?.complete === false) {
        return <Link to="/profile?edit=1">Complete your profile to add to a list</Link>;
    }

    const unavailable = movie.catalog_deactivated || movie.is_active === false;
    return (
        <>
            <button type="button" className="btn btn-outline-secondary mp-title-list-trigger" aria-haspopup="dialog"
                aria-expanded={opened} aria-controls={opened ? pickerId : undefined} disabled={busy || unavailable}
                onClick={(event) => { event.currentTarget.focus(); load(); }}>
                <LuListPlus aria-hidden="true" /> Add to list <LuChevronDown aria-hidden="true" />
            </button>
            {opened && (
                <ListPicker id={pickerId} onClose={() => setOpened(false)}>
                    {loading && <Skeleton label="Loading your lists…" />}
                    {error && <InlineNotice tone="danger" role="alert">{error}</InlineNotice>}
                    {!loading && <button type="button" className="btn btn-outline-secondary" disabled={busy} onClick={() => load()}>Refresh lists</button>}
                    {result && result.data.length === 0 && <p>You have no lists on this page. <Link to="/my-lists">Create or manage lists</Link></p>}
                    {result && result.data.length > 0 && <form onSubmit={add} className="mp-title-list-picker__form">
                        <label htmlFor={pickerId + '-selection'} className="form-label">Choose one of your lists</label>
                        <select id={pickerId + '-selection'} className="form-select" required disabled={busy} value={selected}
                            onChange={(event) => { setSelected(event.target.value); setSuccess(null); }}>
                            <option value="">Select a list</option>
                            {result.data.map((list) => <option key={list.id} value={list.id}>{list.name} ({list.is_public ? 'Public' : 'Private'})</option>)}
                        </select>
                        <button type="submit" className="btn btn-primary" disabled={busy || !selected}>{busy ? 'Adding…' : 'Add movie'}</button>
                        <p>If the movie is already in this list, it will appear only once.</p>
                    </form>}
                    {result?.meta.last_page > 1 && <MoviePagination page={page} totalPages={result.meta.last_page} loading={busy}
                        onPageChange={load} label="List selector pagination" />}
                    {success && <InlineNotice tone="success" role="status">Movie saved to your list. <Link to={`/lists/${success}`}>View list</Link></InlineNotice>}
                </ListPicker>
            )}
        </>
    );
}

function ListPicker({ id, children, onClose }) {
    const dialog = useRef(null);
    const close = useRef(null);
    useModalFocus(dialog, close);

    return (
        <dialog ref={dialog} id={id} className="mp-title-list-picker" aria-labelledby={id + '-heading'}
            onCancel={(event) => { event.preventDefault(); onClose(); }}>
            <header className="mp-title-list-picker__heading">
                <h2 id={id + '-heading'}>Add to list</h2>
                <button ref={close} type="button" className="btn btn-outline-secondary" aria-label="Close list picker" onClick={onClose}>
                    <LuX aria-hidden="true" />
                </button>
            </header>
            {children}
        </dialog>
    );
}
