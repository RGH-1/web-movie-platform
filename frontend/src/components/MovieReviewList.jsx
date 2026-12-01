import { useEffect, useId, useRef, useState } from 'react';
import { getMovieReviews } from '../services/reviews';
import { getReviewSentiment } from '../utils/reviewSentiment';
import ReviewItem from './movie/ReviewItem';
import EmptyState from './ui/EmptyState';
import ErrorState from './ui/ErrorState';
import Skeleton from './ui/Skeleton';
import { retryAfterDeadline } from './ui/retryAfter';

const pollInterval = 5000;
const maxRefreshes = 6;
const numberFormat = new Intl.NumberFormat();
const averageFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function toEntries(pages) {
    return [...new Map(pages.flatMap(({ reviews }) => reviews.map((review) => [review.id, review]))).values()];
}

export default function MovieReviewList({ movieId, unavailable, revision = 0, composer, children }) {
    const headingId = useId();
    const [query, setQuery] = useState(null);
    const [result, setResult] = useState(null);
    const cache = useRef(null);
    const depth = query?.movieId === movieId && query.revision === revision ? query.depth : 1;

    useEffect(() => {
        if (!movieId || unavailable) return;

        const controller = new AbortController();
        const { signal } = controller;
        const previous = cache.current;
        const sameSet = previous?.movieId === movieId && previous.revision === revision;
        let pages = sameSet ? previous.pages : [];
        let timer;
        let refreshes = 0;

        async function load(append = false, refresh = false) {
            if (signal.aborted) return;
            if (refresh) setResult({ movieId, revision, query, pages, refreshing: true });

            try {
                const requests = append && pages.length < depth
                    ? [getMovieReviews(movieId, depth, { signal })]
                    : Array.from({ length: depth }, (_, index) => getMovieReviews(movieId, index + 1, { signal }));
                const response = await Promise.all(requests);
                if (signal.aborted) return;

                pages = append && pages.length < depth ? [...pages, ...response] : response;
                cache.current = { movieId, revision, pages };
                setResult({ movieId, revision, query, pages });

                if (refreshes < maxRefreshes && toEntries(pages).some((review) => getReviewSentiment(review).state === 'pending')) {
                    timer = window.setTimeout(() => {
                        if (document.visibilityState === 'hidden' || signal.aborted) return;
                        refreshes += 1;
                        void load(false, true);
                    }, pollInterval);
                }
            } catch (error) {
                if (signal.aborted) return;
                const retained = error.response?.status === 404 ? [] : pages;
                cache.current = { movieId, revision, pages: retained };
                setResult({ movieId, revision, query, pages: retained, error, retryAt: retryAfterDeadline(error) });
            }
        }

        queueMicrotask(() => { void load(sameSet && depth > pages.length); });
        return () => {
            controller.abort();
            window.clearTimeout(timer);
        };
    }, [depth, movieId, query, revision, unavailable]);

    const current = !unavailable && result?.movieId === movieId && result.revision === revision ? result : null;
    const pages = current?.pages ?? [];
    const meta = pages.at(-1)?.meta;
    const reviews = toEntries(pages);
    const loading = Boolean(movieId && !unavailable && (!current || current.query !== query || current.refreshing));
    const refresh = () => setQuery({ movieId, revision, depth });
    const nextPage = () => setQuery({ movieId, revision, depth: pages.length + 1 });
    const pending = reviews.some((review) => getReviewSentiment(review).state === 'pending');

    const content = (
        <section className="mp-movie-reviews" aria-labelledby={headingId}>
            <header className="mp-reviews-heading">
                <h2 id={headingId}>Movie reviews</h2>
                {meta && <span>Newest first</span>}
            </header>
            {composer}
            {unavailable && <p>Reviews are unavailable for this movie.</p>}
            {!movieId && !unavailable && <p>No platform ratings yet.</p>}
            {loading && !pages.length && <Skeleton variant="review" label="Loading reviews…" />}
            {current?.error && !loading && (
                <ErrorState message={pages.length ? 'Could not refresh reviews. Showing the last loaded reviews.' : 'Could not load reviews.'}
                    onRetry={refresh} retryAt={current.retryAt} retryLabel="Retry reviews" />
            )}
            {meta && <>
                <div className="mp-reviews-summary">
                    <p><strong>Platform rating:</strong>{' '}
                        {meta.rating_average === null ? 'No ratings yet' : averageFormat.format(meta.rating_average) + ' / 5'}
                        {' '}({numberFormat.format(meta.rating_count)} {meta.rating_count === 1 ? 'rating' : 'ratings'})
                    </p>
                    <button type="button" className="btn btn-outline-secondary" disabled={loading || Boolean(current?.error)} onClick={refresh}>
                        Refresh reviews
                    </button>
                </div>
                {pending && <p className="mp-reviews-note">Pending sentiment labels refresh automatically for a limited time.</p>}
                <p className="mp-reviews-note">Text sentiment is automated analysis of the written review, separate from the user’s star rating.</p>
                {loading && <p role="status">Refreshing reviews.</p>}
                {reviews.length ? (
                    <div>{reviews.map((review) => <ReviewItem key={review.id} review={review} />)}</div>
                ) : <EmptyState heading={meta.rating_count === 0 ? 'No reviews yet.' : 'No reviews on this page.'} />}
                {pages.length < meta.last_page && (
                    <button type="button" className="btn btn-outline-secondary" disabled={loading || Boolean(current?.error)} onClick={nextPage}>
                        Load more reviews
                    </button>
                )}
            </>}
        </section>
    );

    return children ? children({ content, meta }) : content;
}
