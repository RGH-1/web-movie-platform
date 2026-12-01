import Skeleton from '../components/ui/Skeleton';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Link, useLocation } from 'react-router-dom';
import PosterCard from '../components/movie/PosterCard';
import PosterGrid from '../components/ui/PosterGrid';
import MovieFeed from '../components/MovieFeed';
import MoviePagination from '../components/MoviePagination';
import MovieFilters from '../components/MovieFilters';
import { useBrowseGate } from '../context/BrowseGateContext';
import { browseSearchDestination } from '../components/movie/browseDestination';
import { searchMovies } from '../services/movies';

const STORAGE_KEY = 'movieDiscoveryState';

function getSavedState() {
    try {
        const saved = sessionStorage.getItem(STORAGE_KEY);

        if (saved) {
            const state = JSON.parse(saved);

            if (
                state &&
                typeof state.query === 'string' &&
                typeof state.submittedQuery === 'string' &&
                Array.isArray(state.movies) &&
                Number.isInteger(state.page) &&
                state.page >= 1
            ) {
                return state;
            }
        }
    } catch {
        // Ignore invalid or unavailable session storage.
    }

    return null;
}

function MovieDiscovery() {
    const gate = useBrowseGate();
    if (gate?.loading) {
        return <main className="container py-4"><Skeleton label="Loading Discover…" /></main>;
    }

    return <Discovery key={gate?.isGuest ? 'guest' : 'member'} gate={gate} />;
}

function Discovery({ gate }) {
    const location = useLocation();
    const urlQuery = new URLSearchParams(location.search).get('q')?.trim();
    const [category, setCategory] = useState(gate?.isGuest && urlQuery === undefined ? 'popular' : 'search');
    const [saved] = useState(() => gate?.isGuest ? null : getSavedState());


    const [mode, setMode] = useState('search');
    const [query, setQuery] = useState(urlQuery ?? saved?.query ?? '');
    const [submittedQuery, setSubmittedQuery] = useState(saved?.submittedQuery ?? '');
    const [movies, setMovies] = useState(saved?.movies ?? []);
    const [page, setPage] = useState(saved?.page ?? 1);
    const [totalPages, setTotalPages] = useState(saved?.totalPages ?? 0);
    const [totalResults, setTotalResults] = useState(saved?.totalResults ?? 0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [validationError, setValidationError] = useState('');
    const [hasSearched, setHasSearched] = useState(saved?.hasSearched ?? false);

    const requestId = useRef(0);
    const pendingRequest = useRef(null);
    const displayedResults = useRef(
        saved?.hasSearched
            ? {
                query: saved.submittedQuery,
                page: saved.page,
            }
            : null
    );

    useEffect(() => {
        return () => {
            requestId.current += 1;
            pendingRequest.current = null;
        };
    }, []);

    const isGuest = Boolean(gate?.isGuest);
    useEffect(() => {
        if (isGuest) return;
        try {
            sessionStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    query,
                    submittedQuery,
                    movies,
                    page,
                    totalPages,
                    totalResults,
                    hasSearched,
                })
            );
        } catch {
            // Search still works if session storage is unavailable.
        }
    }, [
        isGuest,
        query,
        submittedQuery,
        movies,
        page,
        totalPages,
        totalResults,
        hasSearched,
    ]);

    async function performSearch(searchQuery, requestedPage = 1) {
        const requestKey = JSON.stringify([searchQuery, requestedPage]);

        // Prevent duplicate requests while the same search is loading.
        if (pendingRequest.current === requestKey) {
            return;
        }

        const isNewSearch =
            !displayedResults.current ||
            displayedResults.current.query !== searchQuery;

        const currentRequest = ++requestId.current;
        pendingRequest.current = requestKey;

        setLoading(true);
        setError('');
        setValidationError('');

        if (isNewSearch) {
            setHasSearched(false);
            setMovies([]);
            setTotalPages(0);
            setTotalResults(0);
        }

        try {
            const result = await searchMovies(searchQuery, requestedPage);

            if (currentRequest !== requestId.current) {
                return;
            }

            setMovies(result.data);
            setPage(result.meta.page);
            setTotalPages(result.meta.total_pages);
            setTotalResults(result.meta.total_results);
            setSubmittedQuery(searchQuery);
            setHasSearched(true);

            displayedResults.current = {
                query: searchQuery,
                page: result.meta.page,
            };
        } catch (err) {
            if (currentRequest !== requestId.current) {
                return;
            }

            const status = err.response?.status;

            if (status === 422) {
                setValidationError(
                    err.response?.data?.errors?.query?.[0] ||
                    err.response?.data?.errors?.page?.[0] ||
                    'Please enter a valid movie title.'
                );
            } else if (status === 401) {
                setError('Please log in to search for movies.');
            } else if (status === 403) {
                setError('Please complete your profile before searching.');
            } else if (status === 503) {
                setError('Movie search is busy. Please try again shortly.');
            } else {
                setError('Movie search is temporarily unavailable. Please try again.');
            }
        } finally {
            if (currentRequest === requestId.current) {
                pendingRequest.current = null;
                setLoading(false);
            }
        }
    }

    function submitSearch(trimmedQuery, trigger) {

        if (!trimmedQuery) {
            setValidationError('Please enter a movie title.');
            return;
        }

        if (trimmedQuery.length > 200) {
            setValidationError('Movie title cannot exceed 200 characters.');
            return;
        }

        if (gate?.requestSignIn(
            browseSearchDestination(trimmedQuery),
            'Sign in to search for movies.',
            trigger,
        )) return;

        // Every new submission starts at page 1.
        performSearch(trimmedQuery, 1);
    }

    const searchFromUrl = useEffectEvent((searchQuery) => {
        setCategory('search');
        setMode('search');
        setQuery(searchQuery);
        submitSearch(searchQuery);
    });

    useEffect(() => {
        if (urlQuery === undefined) return;

        // Defer the search so Strict Mode's first effect setup can be cancelled.
        let cancelled = false;
        queueMicrotask(() => {
            if (!cancelled) searchFromUrl(urlQuery);
        });
        return () => { cancelled = true; };
    }, [location.key, urlQuery]);

    function handleSubmit(event) {
        event.preventDefault();
        submitSearch(query.trim(), event.nativeEvent.submitter ?? event.currentTarget.elements.namedItem('movie-query'));
    }

    function changePage(nextPage) {
        if (
            loading ||
            !submittedQuery ||
            nextPage === page ||
            nextPage < 1 ||
            nextPage > totalPages
        ) {
            return;
        }

        performSearch(submittedQuery, nextPage);
    }

    return (
        <main className="container py-4 py-md-5 text-start">
            <div className="d-flex justify-content-between align-items-center mb-4">
                <div>
                    <h1 className="fs-2 mb-2">Discover Movies</h1>
                    <p className="text-body-secondary">
                        Search movies or browse popular and upcoming releases.
                    </p>
                </div>

                <Link to="/" className="btn btn-outline-secondary">
                    Home
                </Link>
            </div>

            <nav className="d-flex flex-wrap gap-2 mb-4" aria-label="Movie categories">
                {['search', 'popular', 'upcoming'].map((value) => (
                    <button key={value} type="button"
                        className={`btn ${category === value ? 'btn-primary' : 'btn-outline-primary'}`}
                        aria-pressed={category === value}
                        onClick={() => setCategory(value)}>
                        {value === 'search' ? 'Title search' : value === 'popular' ? 'Popular' : 'Upcoming'}
                    </button>
                ))}
            </nav>

            {category !== 'search' && <MovieFeed key={category} category={category} />}

            {category === 'search' && (
                <>
                    <div className="d-flex flex-wrap gap-2 mb-4" role="group" aria-label="Discovery mode">
                        <button type="button" className="btn btn-outline-primary"
                            aria-pressed={mode === 'search'}
                            onClick={() => setMode('search')}>
                            Search by title
                        </button>
                        <button type="button" className="btn btn-outline-primary"
                            aria-pressed={mode === 'browse'}
                            onClick={() => setMode('browse')}>
                            Browse by filters
                        </button>
                    </div>
                    {mode === 'browse' && <MovieFilters />}
                </>
            )}

            <div hidden={category !== 'search' || mode !== 'search'}>
            <form onSubmit={handleSubmit} className="mb-4" role="search">
                <label htmlFor="movie-query" className="form-label">
                    Movie title
                </label>

                <div className="input-group">
                    <input
                        id="movie-query"
                        type="search"
                        className={`form-control ${validationError ? 'is-invalid' : ''}`}
                        placeholder="Search movies..."
                        value={query}
                        onChange={(event) => {
                            setQuery(event.target.value);
                            setValidationError('');
                        }}
                        disabled={loading}
                        maxLength={201}
                    />

                    <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={loading}
                    >
                        Search
                    </button>
                </div>

                {validationError && (
                    <div className="mp-text-danger small mt-2" role="alert">
                        {validationError}
                    </div>
                )}
            </form>

            {loading && <Skeleton variant="poster" count={4} label="Searching for movies…" />}

            {error && (
                <InlineNotice tone="danger" role="alert">
                    {error}

                    {error.includes('log in') && (
                        <Link to="/login" className="ms-2">
                            Log in
                        </Link>
                    )}
                </InlineNotice>
            )}

            {!loading && hasSearched && (
                <>
                    <div className="mb-4">
                        <h2 className="fs-5 mb-1">
                            Results for "{submittedQuery}"
                        </h2>

                        <p className="text-body-secondary small">
                            {totalResults} movie(s) found
                        </p>
                    </div>

                    {movies.length === 0 ? (
                        <InlineNotice tone="info" role="status">
                            {totalResults === 0
                                ? 'No movies found. Try another search.'
                                : 'No movies on this page. Try a previous page.'}
                        </InlineNotice>
                    ) : (
                        <PosterGrid label="Title search results">
                            {movies.map((movie) => <PosterCard key={movie.tmdb_id} movie={movie} />)}
                        </PosterGrid>
                    )}

                    {totalPages > 1 && (
                        <MoviePagination page={page} totalPages={totalPages}
                            loading={loading} onPageChange={changePage} />
                    )}
                </>
            )}
            </div>
        </main>
    );
}

export default MovieDiscovery;
