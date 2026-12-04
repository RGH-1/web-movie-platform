import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPublicProfile, setUserFollow } from '../services/profile.js';
import { useAuth } from '../hooks/useAuth.js';
import ListCover from '../components/ListCover';
import PersonAvatar from '../components/PersonAvatar';
import ReviewItem from '../components/movie/ReviewItem';
import SegmentedTabs from '../components/ui/SegmentedTabs';
import Skeleton from '../components/ui/Skeleton';

export default function PublicProfilePage() {
    const { userId } = useParams();

    return <PublicProfile key={userId} userId={userId} />;
}

function PublicProfile({ userId }) {
    const { user, isAuthenticated, loading } = useAuth();
    return <ProfileContent key={`${userId}:${user?.id ?? 'guest'}`} userId={userId}
        ownProfile={String(user?.id) === userId} authenticated={isAuthenticated} authLoading={loading} />;
}

function ProfileContent({ userId, ownProfile, authenticated, authLoading }) {
    const [tab, setTab] = useState("reviews");
    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState(null);
    const [saving, setSaving] = useState(false);
    const [followError, setFollowError] = useState('');

    useEffect(() => {
        const controller = new AbortController();

        getPublicProfile(userId, { signal: controller.signal })
            .then((profile) => {
                if (!controller.signal.aborted) setResult({ attempt, profile });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;

                const missing = error.response?.status === 404;

                setResult((previous) => (
                    !missing && previous?.profile
                        ? {
                            attempt,
                            profile: previous.profile,
                            refreshError: true,
                        }
                        : { attempt, missing }
                ));
            });

        return () => controller.abort();
    }, [userId, attempt]);

    const current = result?.profile
        ? result
        : result?.attempt === attempt ? result : null;

    const profile = current?.profile;
    const reviewCount = profile ? profile.statistics?.reviews_count ?? profile.reviews.length : 0;
    const listCount = profile ? profile.statistics?.public_lists_count ?? profile.public_lists.length : 0;
    const refreshing = Boolean(
        current?.profile && current.attempt !== attempt,
    );

    async function toggleFollow() {
        if (saving || refreshing || !authenticated || ownProfile) return;
        setSaving(true);
        setFollowError('');
        try {
            const updated = await setUserFollow(userId, !profile.is_following);
            setResult((previous) => ({ ...previous, profile: { ...previous.profile, ...updated } }));
        } catch (error) {
            setFollowError(error.response?.status === 401
                ? 'Please log in to follow this user.'
                : 'Could not update follow status. Please try again.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <main className="container py-5 text-start">
            {current?.profile ? (
                <>
                    <header className="d-flex flex-wrap justify-content-between align-items-start gap-3 mb-4">
                        <div className="mp-profile-hero d-flex gap-3">
                          <PersonAvatar person={profile} />
                          <div>
                            <h1 className="h2 text-break">{profile.name}</h1>
                            {profile.bio && <p className="mp-profile-bio text-break mp-preserve-lines">{profile.bio}</p>}
                            <p className="d-flex flex-wrap gap-3 mb-0 mp-profile-stats" aria-live="polite">
                                <Link to={`/users/${encodeURIComponent(userId)}/followers`}>
                                    {profile.followers_count} {profile.followers_count === 1 ? 'follower' : 'followers'}
                                </Link>
                                <Link to={`/users/${encodeURIComponent(userId)}/following`}>
                                    {profile.following_count} following
                                </Link>
                                <button type="button" className="btn btn-link p-0" onClick={() => setTab('reviews')}>
                                    {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
                                </button>
                                <button type="button" className="btn btn-link p-0" onClick={() => setTab('lists')}>
                                    {listCount} {listCount === 1 ? 'list' : 'lists'}
                                </button>
                            </p>
                          </div>
                        </div>
                        {ownProfile && <Link className="btn btn-outline-secondary" to="/profile?edit=1">Edit profile</Link>}
                        {!ownProfile && !authLoading && (authenticated ? (
                            <button type="button" className="btn btn-primary" disabled={saving || refreshing}
                                aria-pressed={profile.is_following} onClick={toggleFollow}>
                                {saving ? 'Updating…' : profile.is_following ? 'Unfollow' : 'Follow'}
                            </button>
                        ) : (
                            <Link className="btn btn-outline-primary" to="/login"
                                state={{ from: { pathname: `/users/${userId}` } }}>Log in to follow</Link>
                        ))}
                    </header>
                    {followError && <p role="alert" className="mp-text-danger">{followError}</p>}
                    {refreshing && <p role="status">Refreshing public reviews.</p>}

                    {current.refreshError && (
                        <p role="alert" className="mp-text-danger">
                            Could not refresh public reviews. Showing the last loaded profile.
                        </p>
                    )}
                    <div className="mb-4">
                        <SegmentedTabs id="profile-activity" label="Public activity" active={tab} onChange={setTab}
                            tabs={[{ value: 'reviews', label: 'Reviews' }, { value: 'lists', label: 'Lists' }]} />
                    </div>
                    <div role="tabpanel" id="profile-activity-panel" aria-labelledby={'profile-activity-' + tab}>
                        {tab === 'reviews' ? <section aria-labelledby="public-reviews-heading">
                            <h2 id="public-reviews-heading" className="h4 mb-2">
                                Public reviews ({profile.statistics?.reviews_count ?? profile.reviews.length})
                            </h2>
                            {profile.reviews.length ? <div className="d-grid gap-3">
                                {profile.reviews.map((review) => <div key={review.id} className="mp-profile-review">
                                    <ReviewItem review={{ ...review, author: profile }} />
                                    <Link to={`/movies/local/${encodeURIComponent(review.movie_id)}`}>View movie</Link>
                                </div>)}
                            </div> : <p>No public reviews yet.</p>}
                            {profile.reviews.length > 0 && (
                                <div className="d-flex flex-wrap align-items-center gap-3 mt-3">
                                    <p className="small text-body-secondary mb-0">
                                        Text sentiment is automated analysis of written reviews,
                                        separate from user star ratings.
                                    </p>
                                    <button
                                        type="button"
                                        className="btn btn-sm btn-outline-secondary"
                                        disabled={saving || refreshing}
                                        onClick={() => setAttempt((value) => value + 1)}
                                    >
                                        Refresh public reviews
                                    </button>
                                </div>
                            )}
                        </section> : <section aria-labelledby="public-lists-heading">
                            <h2 id="public-lists-heading" className="h4">Public lists ({profile.statistics?.public_lists_count ?? profile.public_lists.length})</h2>
                            {!authenticated && !authLoading && profile.public_lists.length > 0 && (
                                <p id="public-list-sign-in" className="small text-body-secondary">
                                    Sign in to open a movie list.
                                </p>
                            )}
                            {profile.public_lists.length ? <div className="mp-profile-list-grid">
                                {profile.public_lists.map((list) => (
                                    <ListCover compact key={list.id} list={{ ...list, movie_count: list.movies_count, is_public: true }}
                                        linkDescription={!authenticated && !authLoading ? 'public-list-sign-in' : undefined} />
                                ))}
                            </div> : <p>No public lists yet.</p>}
                        </section>}
                    </div>
                </>
            ) : (
                <>
                    <h1 className="h2">Public profile</h1>
                    {!current && <Skeleton label="Loading profile…" />}
                    {current?.missing && <p role="alert">Profile not found.</p>}
                    {current && !current.missing && (
                        <>
                            <p role="alert">Could not load this profile.</p>
                            <button
                                type="button"
                                className="btn btn-outline-primary"
                                onClick={() => setAttempt((value) => value + 1)}
                            >
                                Try again
                            </button>
                        </>
                    )}
                </>
            )}

            <Link className="d-inline-block mt-3" to="/movies">Discover movies</Link>
        </main>
    );
}
