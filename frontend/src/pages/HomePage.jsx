import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { completionFromError } from '../utils/profileCompletion';
import HomeBillboard, { HomeBillboardLoading } from '../components/movie/HomeBillboard';
import HomeTickets from '../components/movie/HomeTickets';
import PosterCard from '../components/movie/PosterCard';
import { loadActivity, loadDetails, loadInvitations, loadNights, loadPopular, loadRecommendations, loadUpcoming,
    loadWatched, loadWatchlist } from '../components/movie/homeData';
import useHomeRequest from '../components/movie/useHomeRequest';
import useBrowseWatchlist from '../components/movie/useBrowseWatchlist';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import EmptyState from '../components/ui/EmptyState';
import ErrorState from '../components/ui/ErrorState';
import PosterRow from '../components/ui/PosterRow';
import Skeleton from '../components/ui/Skeleton';

const activityDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const avatarColorCount = 5;

function HomeSourceError({ source, label }) {
    return <ErrorState message={'Could not load ' + label + '.'} retryAt={source.retryAt}
        onRetry={source.retry} retryLabel={'Retry ' + label} />;
}

function MovieRow({ source, title, to, movies, size, recommendations, watchlist }) {
    const items = movies ?? source.data?.data?.slice(0, size);
    if (source.loading) {
        return (
            <section className="mp-home__row-loading" aria-label={title}>
                <h2>{title}</h2>
                <Skeleton variant="poster" label={'Loading ' + title.toLowerCase() + '…'} count={size} />
            </section>
        );
    }
    if (source.error || source.data?.meta?.empty_reason === 'sources_unavailable') {
        if (source.error && completionFromError(source.error)) return null;
        return (
            <section aria-label={title}>
                <h2>{title}</h2>
                <HomeSourceError source={source} label={title.toLowerCase()} />
            </section>
        );
    }
    if (recommendations && !items?.length) {
        return (
            <section aria-label={title}>
                <h2>{title}</h2>
                <EmptyState heading="No picks yet" description="Rate a few films and pick favourite genres to get picks."
                    action={<Link className="btn btn-outline-secondary" to="/profile?edit=1">Edit profile</Link>} />
            </section>
        );
    }
    if (!items?.length) return null;

    return (
        <PosterRow title={title} seeAllTo={to}>
            {items.map((movie) => (
                <PosterCard key={movie.tmdb_id ? 'tmdb-' + movie.tmdb_id : 'local-' + movie.local_movie_id} movie={movie}
                    watchlist={watchlist.forMovie(movie)}
                    reason={recommendations ? movie.recommendation?.reasons?.[0]?.message : undefined} />
            ))}
        </PosterRow>
    );
}

const actions = { rating: 'rated', review: 'reviewed', public_list: 'published' };

function FollowingActivity({ source }) {
    const items = source.data?.slice(0, 4);
    if (!source.loading && !source.error && !items?.length) return null;

    return (
        <section className="mp-home-activity" aria-labelledby="home-activity-title">
            <header className="mp-home-section-head">
                <h2 id="home-activity-title">From people you follow</h2>
                <Link to="/feed">Following</Link>
            </header>
            {source.loading && <Skeleton label="Loading activity…" />}
            {source.error && <HomeSourceError source={source} label="activity" />}
            {items?.length > 0 && (
                <ul className="mp-home-activity__items" role="list">
                    {items.map(({ type, target_id, author, timestamp, metadata }) => {
                        const isList = type === 'public_list';
                        const to = isList ? '/lists/' + target_id : '/movies/local/' + metadata.movie_id;
                        const initials = author.name.trim().split(/\s+/).slice(0, 2)
                            .map((part) => Array.from(part)[0]?.toLocaleUpperCase()).join('');
                        const roll = Number(String(author.id).slice(-1)) % avatarColorCount;
                        return (
                            <li key={type + '-' + target_id}>
                                <span className="mp-home-activity__avatar" aria-hidden="true" data-roll={roll}>{initials}</span>
                                <div>
                                    <p><Link to={'/users/' + author.id}>{author.name}</Link>{' '}
                                        {actions[type]}{' '}<Link to={to}>{isList ? metadata.name : metadata.title}</Link></p>
                                    <time dateTime={timestamp}>{activityDate.format(new Date(timestamp))}</time>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}

function Home({ userId, completion }) {
    const popular = useHomeRequest(loadPopular, 'popular');
    const upcoming = useHomeRequest(loadUpcoming, 'upcoming');
    const watchlist = useHomeRequest(loadWatchlist, userId);
    const recommendations = useHomeRequest(loadRecommendations, userId);
    const invitations = useHomeRequest(loadInvitations, userId);
    const nights = useHomeRequest(loadNights, userId);
    const watched = useHomeRequest(loadWatched, userId);
    const activity = useHomeRequest(loadActivity, userId);

    const popularMovies = popular.data?.data ?? [];
    const featured = popularMovies.find((movie) => !watchlist.data?.has(movie.tmdb_id)) ?? popularMovies[0];
    const details = useHomeRequest(loadDetails, userId && !watchlist.loading ? featured?.tmdb_id : null);
    const watchlistControls = useBrowseWatchlist(userId, watchlist.data);
    const watchlistAction = watchlistControls.forMovie(featured);
    const member = Boolean(userId);
    const recommendationsTitle = recommendations.data?.data?.length && recommendations.data.meta?.personalization === 'general'
        ? 'General recommendations' : 'Picked for you';
    const loadingBillboard = popular.loading || (featured && (watchlist.loading || details.loading));
    const profileCompletion = [
        watchlistControls.completion,
        ...[recommendations, watchlist, details, invitations, nights, watched]
            .map(({ error }) => error && completionFromError(error)),
        completion,
    ].find((state) => state?.complete === false);

    return (
        <main className="mp-home">
            {loadingBillboard ? <HomeBillboardLoading /> : featured ? (
                <HomeBillboard key={featured.tmdb_id} movie={featured} details={details.data}
                    watchlist={watchlistAction} onWatchlist={watchlistAction?.toggle} />
            ) : (
                <div className="mp-shell__wrap mp-home__intro">
                    <h1>Movie Platform</h1>
                    {popular.error ? <HomeSourceError source={popular} label="popular movies" /> : (
                        <EmptyState heading="No popular movies available"
                            action={<Link className="btn btn-primary" to="/movies">Discover movies</Link>} />
                    )}
                </div>
            )}
            <div className="mp-shell__wrap mp-home__layout">
                <div className="mp-home__rows">
                    {member && <ProfileCompletionNotice completion={profileCompletion} />}
                    {watchlistControls.error && !watchlistControls.completion && (
                        <p className="mp-text-danger" role="alert">{watchlistControls.error}</p>
                    )}
                    {watchlist.error && !completionFromError(watchlist.error) && (
                        <HomeSourceError source={watchlist} label="your watchlist" />
                    )}
                    {!popular.error && <MovieRow source={popular} title="Popular this week" to="/movies?tab=popular"
                        size={5} watchlist={watchlistControls} movies={popularMovies.filter((movie) => movie !== featured).slice(0, 5)} />}
                    {member && <MovieRow source={recommendations} title={recommendationsTitle} to="/recommendations"
                        size={6} watchlist={watchlistControls} recommendations />}
                    <MovieRow source={upcoming} title="Upcoming" to="/movies?tab=upcoming" watchlist={watchlistControls} size={6} />
                </div>
                <aside className="mp-home__rail" aria-label="Your tickets and activity">
                    <HomeTickets member={member} invitations={invitations} nights={nights} watched={watched} />
                    {member && <FollowingActivity source={activity} />}
                </aside>
            </div>
        </main>
    );
}

export default function HomePage() {
    const { isAuthenticated, user, profileCompletion, loading } = useAuth();

    useEffect(() => {
        const previousTitle = document.title;
        document.title = 'Home · Movie Platform';
        return () => { document.title = previousTitle; };
    }, []);

    const userId = isAuthenticated ? user?.id : null;
    return loading ? <main className="mp-home"><HomeBillboardLoading /></main> : (
        <Home key={userId ?? 'guest'} userId={userId} completion={profileCompletion} />
    );
}
