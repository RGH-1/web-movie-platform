import { useEffect, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { LuLayers, LuMessageSquare, LuStar } from 'react-icons/lu';
import EmptyState from '../components/ui/EmptyState';
import PersonAvatar from '../components/PersonAvatar';
import Skeleton from '../components/ui/Skeleton';
import { RatingStars } from '../components/ui/StarRating';
import { useAuth } from '../hooks/useAuth';
import { getUserRelationshipList } from '../services/profile';
import api from '../services/api';

const activityTypes = {
  rating: { label: 'Rating', action: 'rated', icon: LuStar },
  review: { label: 'Written review', action: 'reviewed', icon: LuMessageSquare },
  public_list: { label: 'Public list', action: 'published the list', icon: LuLayers },
};

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

function activityTime(timestamp) {
  const minutes = (Date.parse(timestamp) - Date.now()) / 60000;
  if (!Number.isFinite(minutes)) return '';
  if (Math.abs(minutes) < 60) return relative.format(Math.round(minutes), 'minute');
  if (Math.abs(minutes) < 1440) return relative.format(Math.round(minutes / 60), 'hour');
  return relative.format(Math.round(minutes / 1440), 'day');
}

export default function FollowingFeedPage() {
  const location = useLocation();
  const userId = useAuth().user?.id;
  const [people, setPeople] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    getUserRelationshipList(userId, 'following', 1, { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setPeople(data.slice(0, 6)); })
      .catch(() => {});
    return () => controller.abort();
  }, [userId]);
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    async function loadFeed() {
      try {
        const { data } = await api.get('/v1/feed', {
          params: { page },
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setResult((current) => ({
            status: 'ready',
            items: page > 1 ? [...(current.items ?? []), ...data.data] : data.data,
            meta: data.meta,
          }));
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setResult((current) => ({ ...current, status: error.response?.status === 401 ? 'unauthenticated' : 'error' }));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadFeed();
    return () => controller.abort();
  }, [page, attempt]);

  if (result.status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  function changePage(nextPage) {
    setLoading(true);
    setPage(nextPage);
  }

  return (
    <main className="container py-4 text-start">
      <h1 className="mt-3">Following feed</h1>
      <div className="mp-feed-layout">
        <div>
      {loading && !result.items?.length && <Skeleton label="Loading activity…" count={3} />}
      {result.status === 'error' && (
        <InlineNotice tone="danger" role="alert">
          <p>Could not load the following feed.</p>
          <button type="button" className="btn btn-outline-danger" onClick={() => {
            setLoading(true);
            setResult((current) => ({ ...current, status: 'loading' }));
            setAttempt((current) => current + 1);
          }}>Try again</button>
        </InlineNotice>
      )}
      {result.items && (
        <>
          {result.items.length === 0 && <EmptyState heading="Nothing here yet"
                description="Follow people to see what they watch."
                action={<Link to="/lists/public" className="btn btn-primary">Find people</Link>} />}
          {result.items.length > 0 && (
            <ul className="list-unstyled d-grid gap-3 mb-0" role="list">
              {result.items.map(({ type, target_id, author, timestamp, metadata }) => {
                const { label, action, icon: Icon } = activityTypes[type];
                const isList = type === 'public_list';
                const target = isList ? `/lists/${target_id}` : `/movies/local/${metadata.movie_id}`;

                return (
                  <li key={type + '-' + target_id}>
                    <article className="mp-person-row">
                      <PersonAvatar person={author} />
                      <div className="flex-grow-1">
                        <header className="d-flex flex-wrap align-items-baseline justify-content-between gap-2 mb-2">
                          <h2 className="h6 mb-0"><Icon size={16} aria-hidden="true" /> {label}</h2>
                          <time className="text-body-secondary small" dateTime={timestamp} title={new Date(timestamp).toLocaleString()}>
                            {activityTime(timestamp)}
                          </time>
                        </header>
                        <p className="mb-0 text-break">
                          <Link to={`/users/${author.id}`}>{author.name}</Link>{' '}
                          {action}{' '}
                          <Link to={target}>{isList ? metadata.name : metadata.title}</Link>
                          {!isList && Number.isFinite(metadata.rating) && <> <RatingStars value={metadata.rating} /></>}
                        </p>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
          {page < result.meta.last_page && (
            <button type="button" className="btn btn-outline-secondary mt-3" disabled={loading || result.status === 'error'}
              onClick={() => changePage(page + 1)}>{loading ? 'Loading…' : 'Load more'}</button>
          )}
        </>
      )}
        </div>
        {people.length > 0 && <aside className="d-none d-lg-block" aria-label="People you follow">
          <h2 className="h5">People you follow</h2>
          <ul className="list-unstyled d-grid gap-3">
            {people.map((person) => <li key={person.id} className="d-flex gap-2 align-items-center">
              <PersonAvatar person={person} /><Link to={'/users/' + encodeURIComponent(person.id)}>{person.name}</Link>
            </li>)}
          </ul>
        </aside>}
      </div>
    </main>
  );
}
