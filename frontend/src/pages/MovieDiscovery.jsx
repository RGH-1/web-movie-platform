import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom';
import { useBrowseGate } from '../context/BrowseGateContext';
import { completionFromError } from '../utils/profileCompletion';
import { browseSearchDestination, isPlainLinkClick } from '../components/movie/browseDestination';
import { DEFAULT_FILTERS, readDiscoverFilters } from '../components/movie/discoverFilters';
import { readDiscoverDepth, useDiscoverMovies } from '../components/movie/useDiscoverMovies';
import PosterCard from '../components/movie/PosterCard';
import useBrowseWatchlist from '../components/movie/useBrowseWatchlist';
import useHomeRequest from '../components/movie/useHomeRequest';
import { loadWatchlist } from '../components/movie/homeData';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import InlineNotice from '../components/ui/InlineNotice';
import PosterGrid from '../components/ui/PosterGrid';
import SegmentedTabs from '../components/ui/SegmentedTabs';
import Skeleton from '../components/ui/Skeleton';
import MovieFilters from '../components/MovieFilters';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';

const browseTabs = [
    { value: 'popular', label: 'Popular' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'browse', label: 'Browse by filters' },
];
const numberFormat = new Intl.NumberFormat();
const scrollPositions = new Map();

function DiscoverSearch({ query, onSearch, queryError }) {
    const [draft, setDraft] = useState(query);
    const [validation, setValidation] = useState('');
    const error = validation || queryError;

    function submit(event) {
        event.preventDefault();
        const q = draft.trim();
        if (!q || q.length > 200) {
            setValidation(!q ? 'Enter a movie title.' : 'Movie titles can be up to 200 characters.');
            return;
        }

        setValidation('');
        onSearch(q, event.nativeEvent.submitter ?? event.currentTarget.elements.q);
    }

    return (
        <form className="mp-discover__search" role="search" aria-label="Discover search" onSubmit={submit} noValidate>
            <label htmlFor="discover-query" className="form-label">Movie title</label>
            <div className="mp-discover__search-controls">
                <input id="discover-query" name="q" type="search" className="form-control"
                    placeholder="Search titles…" autoComplete="off" maxLength={201}
                    aria-invalid={Boolean(error)} aria-describedby={error ? 'discover-query-error' : undefined}
                    value={draft} onChange={(event) => { setDraft(event.target.value); setValidation(''); }} />
                <button className="btn btn-primary" type="submit">Search</button>
            </div>
            {error && <p id="discover-query-error" className="mp-text-danger" role="alert">{error}</p>}
        </form>
    );
}

function getErrorMessage(error, tab) {
    const status = error.response?.status;
    if (tab === 'search') {
        if (status === 401) return 'Sign in to search for movies.';
        if (status === 403) return 'Complete your profile to search for movies.';
        if (status === 422) return 'Check the movie title and try again.';
        if (status === 429 || status === 503) return 'Movie search is busy. Try again shortly.';
        return 'Movie search is temporarily unavailable. Try again.';
    }
    if (tab === 'browse' && status === 422) return 'Check the selected filters and try again.';
    if (status === 429 || status === 503) {
        return tab === 'browse' ? 'Movie discovery is busy. Try again shortly.' : 'Movie listings are busy. Try again shortly.';
    }
    return tab === 'browse'
        ? 'Movie discovery is temporarily unavailable. Try again.'
        : 'Movie listings are temporarily unavailable. Try again.';
}

function DiscoverResults({ results, tab, query, gate, loadMore, onPosterOpen, watchlist }) {
    if (tab === 'search' && gate?.isGuest) {
        return (
            <EmptyState heading="Sign in to see search results"
                action={<button type="button" className="btn btn-primary" onClick={(event) => gate.requestSignIn(
                    browseSearchDestination(query), 'Sign in to search for movies.', event.currentTarget,
                )}>Sign in</button>} />
        );
    }
    const { error, retryAt, retry, loading, movies, count, hasMore } = results;
    if (loading && !movies.length) {
        return (
            <>
                <p className="mp-discover__count" aria-hidden="true">&nbsp;</p>
                <Skeleton variant="poster" count={7} label="Loading movies…" />
            </>
        );
    }

    const completion = error ? completionFromError(error) : null;
    const status = error?.response?.status;
    let notice = null;
    if (completion) {
        notice = <ProfileCompletionNotice completion={completion} />;
    } else if (error) {
        const message = getErrorMessage(error, tab);
        if (tab === 'search' && (status === 401 || status === 403)) {
            const to = status === 401 ? '/login' : '/profile?edit=1';
            const label = status === 401 ? 'Sign in' : 'Complete profile';
            notice = <InlineNotice tone="warning" role="alert" action={<Link to={to} className="btn btn-outline-secondary">{label}</Link>}>{message}</InlineNotice>;
        } else {
            notice = <ErrorState message={message} retryAt={retryAt} onRetry={retry}
                retryLabel={tab === 'browse' ? 'Retry discovery' : 'Try again'} />;
        }
    }
    if (error && !movies.length) return notice;
    if (!movies.length) {
        if (tab === 'search') {
            return <EmptyState heading={`No titles match “${query}”.`} description="Check the spelling or try the original title." />;
        }
        return <EmptyState heading={tab === 'browse' ? 'No movies match your filters.' : `No ${tab} movies on this page.`}
            description={tab === 'browse' ? 'Change or clear a filter to see more movies.' : 'Try another category.'} />;
    }

    return (
        <>
            <p className="mp-discover__count" aria-live="polite">
                {count == null ? <span aria-hidden="true">&nbsp;</span> : numberFormat.format(count) + (count === 1 ? ' title' : ' titles')}
            </p>
            {notice}
            <PosterGrid label={tab === 'search' ? 'Title search results' : tab === 'browse' ? 'Filtered movies' : tab + ' movies'}
                onLoadMore={hasMore && !error ? loadMore : undefined} loading={loading}>
                {movies.map((movie) => (
                    <PosterCard key={movie.tmdb_id != null ? 'tmdb:' + movie.tmdb_id : 'local:' + movie.local_movie_id}
                        movie={movie} headingAs={tab === 'search' ? 'h3' : 'h2'} onOpen={onPosterOpen}
                        watchlist={gate ? watchlist.forMovie(movie) : null} />
                ))}
            </PosterGrid>
        </>
    );
}

function Discovery({ gate }) {
    const id = useId();
    const location = useLocation();
    const historyAction = useNavigationType();
    const [params, setParams] = useSearchParams();
    const [maximumYear] = useState(() => new Date().getFullYear() + 5);
    const query = (params.get('q') ?? '').trim();
    const tabs = query ? [...browseTabs, { value: 'search', label: 'Search results' }] : browseTabs;
    const requestedTab = params.get('tab');
    const tab = tabs.some(({ value }) => value === requestedTab) ? requestedTab : query ? 'search' : 'popular';
    const depth = readDiscoverDepth(params.get('page'));
    const { filters, errors } = readDiscoverFilters(params, maximumYear);
    const invalidFilters = tab === 'browse' && Object.keys(errors).length > 0;
    const queryError = tab === 'search' && query.length > 200 ? 'Movie titles can be up to 200 characters.' : '';
    const blockedSearch = tab === 'search' && (gate?.isGuest || queryError);
    const key = JSON.stringify([tab, tab === 'browse' ? filters : tab === 'search' ? query : null]);
    const results = useDiscoverMovies(key, depth, !invalidFilters && !blockedSearch);
    const savedWatchlist = useHomeRequest(loadWatchlist, gate?.userId);
    const watchlist = useBrowseWatchlist(gate?.userId, savedWatchlist.data);
    const requestSignIn = gate?.requestSignIn;
    const guestSearch = tab === 'search' && gate?.isGuest && !queryError;

    useEffect(() => {
        if (guestSearch) requestSignIn(browseSearchDestination(query), 'Sign in to search for movies.');
    }, [guestSearch, location.key, query, requestSignIn]);

    useEffect(() => {
        if (historyAction !== 'POP' || results.loading) return;
        const position = scrollPositions.get(location.key);
        if (position !== undefined) {
            scrollPositions.delete(location.key);
            window.scrollTo({ top: position, behavior: 'instant' });
        }
    }, [historyAction, location.key, results.loading]);

    function rememberScroll(event) {
        if (gate?.isGuest || !isPlainLinkClick(event)) return;
        scrollPositions.set(location.key, window.scrollY);
        if (scrollPositions.size > 20) scrollPositions.delete(scrollPositions.keys().next().value);
    }

    function selectTab(value) {
        if (value === tab) return;
        setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('tab', value);
            next.delete('page');
            return next;
        });
    }

    function submitSearch(value, trigger) {
        if (requestSignIn?.(browseSearchDestination(value), 'Sign in to search for movies.', trigger)) return;
        setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('q', value);
            next.set('tab', 'search');
            next.delete('page');
            return next;
        });
    }

    function changeFilters(nextFilters) {
        setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('tab', 'browse');
            for (const [key, value] of Object.entries(nextFilters)) {
                if (value === DEFAULT_FILTERS[key]) next.delete(key);
                else next.set(key, value);
            }
            next.delete('page');
            return next;
        });
    }

    function loadMore() {
        setParams((previous) => {
            const next = new URLSearchParams(previous);
            next.set('page', String(results.loadedDepth + 1));
            return next;
        });
    }

    const fieldErrors = results.error?.response?.status === 422 ? results.error.response.data?.errors ?? {} : {};

    return (
        <main className="mp-shell__wrap mp-discover">
            <h1>Discover</h1>
            <DiscoverSearch key={query} query={query} queryError={queryError || fieldErrors.query?.[0] || fieldErrors.page?.[0]} onSearch={submitSearch} />
            <SegmentedTabs tabs={tabs} active={tab} id={id} label="Browse movies" onChange={selectTab} />
            <section className="mp-discover__panel" role="tabpanel" id={`${id}-panel`}
                aria-labelledby={`${id}-${tab}`} tabIndex={0}>
                {watchlist.completion && <ProfileCompletionNotice completion={watchlist.completion} />}
                {watchlist.error && !watchlist.completion && <InlineNotice tone="danger">{watchlist.error}</InlineNotice>}
                {tab === 'browse' && <MovieFilters filters={filters} maximumYear={maximumYear}
                    errors={{ ...fieldErrors, ...errors }} onChange={changeFilters} locationKey={location.key} />}
                {tab === 'search' && <h2>Results for “{query}”</h2>}
                {invalidFilters ? (
                    <InlineNotice tone="warning" role="alert" action={
                        <button type="button" className="btn btn-outline-secondary" onClick={() => changeFilters(DEFAULT_FILTERS)}>Clear filters</button>
                    }>Choose valid filters to see movie results.</InlineNotice>
                ) : !queryError && (
                    <DiscoverResults results={results} tab={tab} query={query} gate={gate} watchlist={watchlist} loadMore={loadMore} onPosterOpen={rememberScroll} />
                )}
            </section>
        </main>
    );
}

export default function MovieDiscovery() {
    const gate = useBrowseGate();

    useEffect(() => {
        const previousTitle = document.title;
        document.title = 'Discover · BingeIt.';
        return () => { document.title = previousTitle; };
    }, []);

    if (gate?.loading) return <main className="mp-shell__wrap mp-discover"><Skeleton label="Loading Discover…" /></main>;

    return <Discovery key={gate?.userId ?? (gate?.isGuest ? 'guest' : 'member')} gate={gate} />;
}
