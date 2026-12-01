import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { getMovieDetails, getLocalMovieDetails } from '../services/movies';
import { completionFromError } from '../utils/profileCompletion';
import AddToList from '../components/AddToList';
import MovieReviewsPanel from '../components/MovieReviewsPanel';
import MovieStatusActions from '../components/MovieStatusActions';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import TitleTicket from '../components/movie/TitleTicket';
import ErrorState from '../components/ui/ErrorState';
import InlineNotice from '../components/ui/InlineNotice';
import Skeleton from '../components/ui/Skeleton';
import { retryAfterDeadline } from '../components/ui/retryAfter';
import MovieDetailsPage from './MovieDetailsPage';

function FilmNotFound() {
    return (
        <main className="mp-shell__wrap mp-title-fallback">
            <h1>We can’t find that film</h1>
            <p>Search for another title or browse Discover.</p>
            <form action="/movies" role="search" aria-label="Search for another film">
                <label className="form-label" htmlFor="title-fallback-query">Movie title</label>
                <div className="mp-title-fallback__controls">
                    <input id="title-fallback-query" className="form-control" name="q" type="search" maxLength={200}
                        placeholder="Search titles…" autoComplete="off" required />
                    <button type="submit" className="btn btn-primary">Search</button>
                </div>
            </form>
            <Link to="/movies">Browse Discover</Link>
        </main>
    );
}

function TitleSurface({ movie, reviews }) {
    const [lastList, setLastList] = useState(null);
    const statusMovie = reviews?.movieId && !movie.local_movie_id
        ? { ...movie, local_movie_id: reviews.movieId } : movie;

    return (
        <MovieStatusActions movie={statusMovie}>
            {({ controls, notice, status, tear }) => (
                <MovieDetailsPage movie={movie} notice={<>{notice}{reviews?.ratingNotice}</>} reviewMeta={reviews?.meta}
                    ticket={<TitleTicket movie={statusMovie} status={status} tear={tear} added={lastList} rating={reviews?.rating} />}
                    actions={
                        <>
                            {controls}
                            {reviews?.action}
                            <AddToList movie={statusMovie} onAdded={setLastList} />
                        </>
                    }>
                    {reviews?.content}
                </MovieDetailsPage>
            )}
        </MovieStatusActions>
    );
}

function TitleContent({ movie, onReload }) {
    if (!Object.hasOwn(movie, 'local_movie_id')) return <TitleSurface movie={movie} />;

    return (
        <MovieReviewsPanel movie={movie} onReload={onReload}>
            {(reviews) => <TitleSurface movie={movie} reviews={reviews} />}
        </MovieReviewsPanel>
    );
}

export default function MovieDetailNavigation() {
    const { tmdbId, movieId: localMovieId } = useParams();
    const isLocal = localMovieId !== undefined;
    const routeId = isLocal ? 'local-' + localMovieId : tmdbId;
    const location = useLocation();
    const movieId = Number(tmdbId);
    const validId = isLocal
        ? /^[1-9][0-9]{0,18}$/.test(localMovieId) && (localMovieId.length < 19 || localMovieId <= '9223372036854775807')
        : /^\d+$/.test(tmdbId || '') && Number.isSafeInteger(movieId) && movieId > 0 && movieId <= 2147483647;

    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);

    function retry() {
        setAttempt((value) => value + 1);
    }

    useEffect(() => {
        if (!validId) return;
        let active = true;

        async function load() {
            try {
                const movie = await (isLocal ? getLocalMovieDetails(localMovieId) : getMovieDetails(movieId));
                if (active) setResult({ routeId, attempt, movie });
            } catch (error) {
                const status = error.response?.status;
                const retryAt = retryAfterDeadline(error, status === 503 ? 30 : 0);
                if (active) setResult({ routeId, attempt, status, retryAt, error });
            }
        }

        queueMicrotask(() => { if (active) load(); });
        return () => { active = false; };
    }, [validId, attempt, isLocal, localMovieId, movieId, routeId]);

    if (!validId || result?.status === 422 && result.routeId === routeId && result.attempt === attempt) {
        return <main className="mp-shell__wrap mp-title-fallback"><InlineNotice tone="warning" role="alert">
            Invalid movie identifier.
        </InlineNotice></main>;
    }
    if (result?.routeId !== routeId || result?.attempt !== attempt) {
        return <main className="mp-shell__wrap mp-title-fallback">
            <Skeleton variant="title-hero" label="Loading movie details…" />
        </main>;
    }
    if (result.status === 401) return <Navigate to="/login" replace state={{ from: location }} />;
    if (result.status === 404) return <FilmNotFound />;
    if (result.status === 403) {
        const completion = completionFromError(result.error);
        return <main className="mp-shell__wrap mp-title-fallback">
            {completion ? <ProfileCompletionNotice completion={completion} /> : <InlineNotice tone="warning"
                role="alert" action={<Link className="btn btn-primary" to="/profile?edit=1">Complete profile</Link>}>
                Please complete your profile to view movie details.
            </InlineNotice>}
        </main>;
    }
    if (result.error) {
        const message = [429, 502, 503].includes(result.status)
            ? 'Movie information is temporarily unavailable.' : 'Unable to load movie details. Please try again.';
        return <main className="mp-shell__wrap mp-title-fallback">
            <ErrorState message={message} onRetry={retry} retryAt={result.retryAt} />
        </main>;
    }

    return <TitleContent key={routeId} movie={result.movie} onReload={retry} />;
}
