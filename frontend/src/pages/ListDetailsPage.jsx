import { useContext, useEffect, useRef, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { addMovieToList, getList, removeMovieFromList } from '../services/lists';
import { useAuth } from '../hooks/useAuth';
import { completionFromError } from '../utils/profileCompletion';
import PosterCard from '../components/movie/PosterCard';
import PosterGrid from '../components/ui/PosterGrid';
import Skeleton from '../components/ui/Skeleton';
import { ToastContext } from '../context/ToastContext';
import MoviePagination from '../components/MoviePagination';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';

export default function ListDetailsPage() {
    const { listId } = useParams();
    return <ListDetails key={listId} listId={listId} />;
}

function ListDetails({ listId }) {
    const { user, profileCompletion } = useAuth();
    const location = useLocation();
    const toast = useContext(ToastContext);
    const valid = /^[1-9][0-9]{0,18}$/.test(listId) && (listId.length < 19 || listId <= '9223372036854775807');
    const [page, setPage] = useState(1);
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [missing, setMissing] = useState(!valid);
    const [unauthenticated, setUnauthenticated] = useState(false);
    const [busy, setBusy] = useState(null);
    const [completion, setCompletion] = useState(null);
    const [success, setSuccess] = useState('');
    const mutation = useRef(null);
    useEffect(() => () => mutation.current?.abort(), []);
    useEffect(() => {
        if (!valid) return;
        const controller = new AbortController();
        getList(listId, page, { signal: controller.signal }).then((data) => {
            if (controller.signal.aborted) return;
            if (data.data.movies.length === 0 && page > data.meta.last_page) {
                setPage(Math.max(1, data.meta.last_page));
                return;
            }
            setResult(data);
            setLoading(false);
        }).catch((err) => {
            if (controller.signal.aborted) return;
            if (err.response?.status === 401) setUnauthenticated(true);
            else if (err.response?.status === 404) setMissing(true);
            else setError('This list could not be loaded. Please try again.');
            setLoading(false);
        });
        return () => controller.abort();
    }, [listId, page, attempt, valid]);

    function reload(nextPage = page) {
        setResult(null);
        setLoading(true);
        setError('');
        setPage(nextPage);
        setAttempt((value) => value + 1);
    }

    async function remove(movie) {
        const movieId = movie.local_movie_id;
        if (busy) return;
        const controller = new AbortController();
        mutation.current = controller;
        setBusy(movieId);
        setError('');
        setSuccess('');
        try {
            await removeMovieFromList(listId, movieId, { signal: controller.signal });
            if (!controller.signal.aborted) {
                if (toast) toast({ message: 'Movie removed from list.', undo: movie.is_active === false ? undefined : async () => {
                    await addMovieToList(listId, { local_movie_id: movieId });
                    setAttempt((value) => value + 1);
                } });
                else setSuccess('Movie removed from list.');
                reload();
            }
        } catch (err) {
            if (controller.signal.aborted) return;
            if (err.response?.status === 401) setUnauthenticated(true);
            else if (err.response?.status === 404) { setResult(null); setMissing(true); }
            else if (completionFromError(err)) setCompletion(completionFromError(err));
            else setError('The movie could not be removed. Please try again.');
        } finally { if (!controller.signal.aborted) setBusy(null); }
    }

    async function copyLink() {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setSuccess('List link copied.');
        } catch {
            setError('Could not copy the list link.');
        }
    }

    if (unauthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
    const owner = result && String(result.data.author.id) === String(user?.id);
    return (
        <main className="container py-4 py-md-5 text-start">
            <Link className="btn btn-outline-secondary mb-3" to="/my-lists">Back to My Lists</Link>
            {missing ? <InlineNotice tone="warning" className="mt-3" role="alert">This list is private or no longer exists.</InlineNotice> : <>
                {loading && <Skeleton label="Loading list..." count={3} />}
                {error && <InlineNotice tone="danger" className="mt-3" role="alert">{error}</InlineNotice>}
                {success && <InlineNotice tone="success" className="mt-3" role="status">{success}</InlineNotice>}
                {!loading && !result && error && <button type="button" className="btn btn-outline-secondary my-3" disabled={busy !== null} onClick={() => reload()}>Refresh list</button>}
                {result && <>
                    <header className="mp-list-detail-header mb-4">
                      <div className="mp-list-detail-header__body">
                    <h1 className="mp-list-detail-header__title text-break">{result.data.name}</h1>
                    <p>By <Link to={'/users/' + encodeURIComponent(result.data.author.id)}>{result.data.author.name}</Link></p>
                    <p><span className="mp-pill mp-pill--secondary">{result.data.is_public ? 'Public' : 'Private'}</span> {result.data.movie_count} {result.data.movie_count === 1 ? "movie" : "movies"}</p>
                    <p className="text-break mp-preserve-lines">{result.data.description || 'No description.'}</p>
                    {owner && <ProfileCompletionNotice completion={completion ?? profileCompletion} />}
                    {owner && <div className="d-flex gap-2 mb-3">
                        <Link className="btn btn-outline-secondary" to={'/my-lists?edit=' + encodeURIComponent(listId)}>Edit</Link>
                        <button type="button" className="btn btn-outline-secondary" onClick={copyLink}>Share</button>
                    </div>}
                    {result.data.updated_at && <p className="text-body-secondary">Updated {new Date(result.data.updated_at).toLocaleDateString()}</p>}
                      </div>
                    {page === 1 && result.data.movies.some((movie) => movie.poster_url) && (
                        <div className="mp-list-collage" aria-hidden="true">
                            {result.data.movies.slice(0, 4).filter((movie) => movie.poster_url).map((movie) => (
                                <img src={movie.poster_url} alt="" width="72" height="108" key={movie.local_movie_id} />
                            ))}
                        </div>
                    )}
                    </header>
                    {result.data.movies.length === 0 && <p role="status">This list has no movies yet.</p>}
                    {result.data.movies.length > 0 && <section className="mp-list-detail-films" aria-labelledby="list-films-heading">
                    <h2 id="list-films-heading" className="h4 mb-3">Films</h2>
                    <PosterGrid label="List films">
                        {result.data.movies.map((movie) => <div className="mp-list-film" data-inactive={movie.is_active === false || undefined} key={movie.local_movie_id}>
                            <PosterCard movie={movie} />
                            {movie.is_active === false && <p className="text-body-secondary mt-2">This movie is no longer available.</p>}
                            {owner && <button type="button" className="btn btn-sm btn-outline-secondary mp-list-film__remove" aria-label={"Remove " + movie.title + " from list"} disabled={busy !== null || (completion ?? profileCompletion)?.complete === false}
                                onClick={() => remove(movie)}>{busy === movie.local_movie_id ? 'Removing...' : 'Remove'}</button>}
                        </div>)}
                    </PosterGrid>
                    </section>}
                    {result.meta.last_page > 1 && <MoviePagination page={page} totalPages={result.meta.last_page} loading={busy !== null} onPageChange={reload} label="List movies pagination" />}
                </>}
            </>}
        </main>
    );
}
