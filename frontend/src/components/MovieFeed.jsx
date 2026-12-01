import { useEffect, useState } from 'react';
import { getPopularMovies, getUpcomingMovies } from '../services/movies';
import MovieCard from './MovieCard';
import MoviePagination from './MoviePagination';
import EmptyState from './ui/EmptyState';
import ErrorState from './ui/ErrorState';
import Skeleton from './ui/Skeleton';
import { retryAfterDeadline } from './ui/retryAfter';

function MovieFeed({ category }) {
    const [page, setPage] = useState(1);
    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const title = category === 'popular' ? 'Popular' : 'Upcoming';

    useEffect(() => {
        let active = true;

        const load = category === 'popular' ? getPopularMovies : getUpcomingMovies;
        load(page).then((data) => {
            if (active) setResult(data);
        }).catch((err) => {
            if (!active) return;
            const retryAt = retryAfterDeadline(err);
            const message = [429, 503].includes(err.response?.status)
                ? 'Movie listings are busy. Please try again shortly.'
                : 'Movie listings are temporarily unavailable. Please try again.';
            setError({ message, retryAt });
        }).finally(() => {
            if (active) setLoading(false);
        });

        // Ignore requests completed after changing page/category or leaving discovery.
        return () => { active = false; };
    }, [category, page, attempt]);

    function loadPage(nextPage = page) {
        setLoading(true);
        setError(null);
        setResult(null);
        setPage(nextPage);
        if (nextPage === page) setAttempt((value) => value + 1);
    }

    return (
        <section aria-label={`${title} movies`} aria-busy={loading}>
            <h2 className="fs-5 mb-3">{title} movies</h2>
            {loading && <Skeleton variant="poster" count={4} label={`Loading ${category} movies…`} />}
            {error && <ErrorState message={error.message} retryAt={error.retryAt} onRetry={() => loadPage()} />}
            {result && (
                <>
                    {result.data.length === 0 ? (
                        <EmptyState
                            heading={`No ${category} movies on this page.`}
                            description="Check another category or try a different page."
                        />
                    ) : (
                        <div className="row g-4">
                            {result.data.map((movie) => (
                                <div key={movie.tmdb_id} className="col-12 col-sm-6 col-md-4 col-lg-3">
                                    <MovieCard movie={movie} />
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
            {!loading && (result?.meta.total_pages > 1 || page > 1) && (
                <MoviePagination page={page} totalPages={result?.meta.total_pages || page}
                    loading={loading} onPageChange={loadPage} label={`${title} movies pagination`} />
            )}
        </section>
    );
}

export default MovieFeed;
