import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import useReviewWriter from './movie/useReviewWriter';
import MovieReviewForm from './MovieReviewForm';

function StandaloneReviewForm({ movieId, tmdbId, ...form }) {
    const writer = useReviewWriter(movieId, tmdbId);
    return <MovieReviewForm {...form} writer={writer} />;
}

export default function MovieReviewSection({ movie, writer, onReload, onSaved, onCancel }) {
    const { user, loading, profileCompletion } = useAuth();
    const location = useLocation();
    const movieId = movie.local_movie_id ?? null;
    const tmdbId = movie.tmdb_id;
    const hasLocalId = typeof movieId === 'string' && /^[1-9]\d*$/.test(movieId);
    const canResolve = movieId === null && Number.isInteger(tmdbId) && tmdbId >= 1 && tmdbId <= 2147483647;

    if (loading) return <p role="status">Checking authentication…</p>;
    if (!user) return <Link to="/login" state={{ from: location }}>Sign in to leave a review</Link>;
    if (profileCompletion?.complete === false) {
        return <Link to="/profile?edit=1">Complete your profile to leave a review</Link>;
    }
    if (movie.catalog_deactivated || movie.is_active === false || (!hasLocalId && !canResolve)) {
        return <p>Reviews are unavailable for this movie.</p>;
    }

    const form = { existingReview: movie.viewer_review, onReload, onSaved, onCancel };

    return writer ? <MovieReviewForm {...form} writer={writer} /> : (
        <StandaloneReviewForm key={user.id + ':' + (movieId ?? 'tmdb-' + tmdbId)}
            movieId={movieId} tmdbId={tmdbId} {...form} />
    );
}
