import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { LuMessageSquare } from 'react-icons/lu';
import { useLocation } from 'react-router-dom';
import { ToastContext } from '../context/ToastContext';
import { useAuth } from '../hooks/useAuth';
import { deleteMovieReview } from '../services/reviews';
import ReviewSaveNotice from './movie/ReviewSaveNotice';
import useReviewWriter from './movie/useReviewWriter';
import MovieReviewList from './MovieReviewList';
import MovieReviewSection from './MovieReviewSection';
import ConfirmDialog from './ui/ConfirmDialog';
import { RatingStars, StarRating } from './ui/StarRating';

export default function MovieReviewsPanel({ movie, onReload, children }) {
    const auth = useAuth();
    const identity = movie.tmdb_id ?? movie.local_movie_id;

    return <MovieReviews key={identity + ':' + (auth.user?.id ?? 'guest')}
        movie={movie} auth={auth} onReload={onReload}>{children}</MovieReviews>;
}

function MovieReviews({ movie, auth, onReload, children }) {
    const [resolvedId, setResolvedId] = useState(null);
    const movieId = movie.local_movie_id ?? resolvedId;
    const writer = useReviewWriter(movieId, movie.tmdb_id);
    const toast = useContext(ToastContext);
    const location = useLocation();
    const [viewerReview, setViewerReview] = useState(movie.viewer_review ?? null);
    const [pendingRating, setPendingRating] = useState(null);
    const [editing, setEditing] = useState(false);
    const [revision, setRevision] = useState(0);
    const [confirmingDelete, setConfirmingDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [notice, setNotice] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const pendingDelete = useRef(null);
    const rateLock = useRef(false);
    const editorTrigger = useRef(null);
    const restoreEditorFocus = useRef(false);

    useLayoutEffect(() => {
        if (!editing && restoreEditorFocus.current) {
            restoreEditorFocus.current = false;
            editorTrigger.current?.focus();
        }
    }, [editing, viewerReview]);

    useEffect(() => () => pendingDelete.current?.abort(), []);

    const unavailable = movie.catalog_deactivated || movie.is_active === false;
    const canManage = !auth.loading && Boolean(auth.user) && auth.profileCompletion?.complete !== false && !unavailable
        && (Boolean(movieId) || Number.isInteger(movie.tmdb_id) && movie.tmdb_id >= 1 && movie.tmdb_id <= 2147483647);
    const ownReview = canManage ? viewerReview : null;
    const rateGroup = useRef(null);

    useEffect(() => {
        const group = rateGroup.current;
        if (location.hash !== '#rate' || !canManage || !group) return;
        const radio = group.querySelector('input:checked') ?? group.querySelector('input');
        radio?.focus({ preventScroll: true });
        group.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }, [canManage, location.hash, location.key]);

    function applyReview(review, target, message) {
        if (editing) restoreEditorFocus.current = true;
        setResolvedId(target);
        setViewerReview(review);
        setEditing(false);
        setNotice(message);
        setRevision((value) => value + 1);
        toast?.({ message });
    }

    async function rate(rating) {
        if (!canManage || writer.saving || writer.blocked || rateLock.current || confirmingDelete || editing ||
            rating === ownReview?.rating) return;
        rateLock.current = true;
        setPendingRating(rating);
        setNotice('');

        const saved = await writer.save({
            reviewId: ownReview?.id ?? null,
            rating,
            reviewText: ownReview?.review_text ?? null,
            source: 'rating',
        });

        if (saved?.review) applyReview(saved.review, saved.movieId, 'Rating saved.');
        else if (saved?.error) toast?.({ message: saved.error.message, tone: 'error' });
        setPendingRating(null);
        rateLock.current = false;
    }

    async function handleDelete() {
        if (!ownReview || pendingDelete.current || writer.saving) return;

        const controller = new AbortController();
        pendingDelete.current = controller;
        setDeleting(true);
        setNotice('');
        setDeleteError('');

        function removeReview(message, success) {
            restoreEditorFocus.current = true;
            setConfirmingDelete(false);
            setViewerReview(null);
            setNotice(message);
            setRevision((value) => value + 1);
            if (success) toast?.({ message });
        }

        try {
            await deleteMovieReview(ownReview.id, { signal: controller.signal });
            if (!controller.signal.aborted) removeReview('Review deleted.', true);
        } catch (error) {
            if (controller.signal.aborted) return;
            if (error.response?.status === 404) removeReview('This review is no longer available.');
            else setDeleteError('Could not delete your review. Please try again.');
        } finally {
            pendingDelete.current = null;
            if (!controller.signal.aborted) setDeleting(false);
        }
    }

    function openEditor() {
        setNotice('');
        setEditing(true);
    }

    function cancelEditing() {
        restoreEditorFocus.current = true;
        setEditing(false);
    }

    let composer;
    if (!unavailable && (!canManage || editing)) {
        composer = <MovieReviewSection movie={{ ...movie, local_movie_id: movieId, viewer_review: ownReview }}
            writer={writer} onReload={onReload} onCancel={editing ? cancelEditing : undefined}
            onSaved={(review, target) => applyReview(review, target, ownReview ? 'Review updated.' : 'Review submitted.')} />;
    } else if (ownReview) {
        composer = (
            <div className="mp-review-composer" aria-label="Your rating and review">
                <div>
                    <h3>Your rating and review</h3>
                    <RatingStars value={ownReview.rating} label="Your rating" />
                </div>
                <div className="mp-review-actions">
                    <button ref={editorTrigger} type="button" className="btn btn-outline-secondary" onClick={openEditor} disabled={writer.saving}>Edit review</button>
                    <button type="button" className="btn btn-outline-danger" disabled={writer.saving || deleting}
                        onClick={(event) => { event.currentTarget.focus(); setDeleteError(''); setConfirmingDelete(true); }}>Delete review</button>
                </div>
            </div>
        );
    } else if (canManage) {
        composer = (
            <div className="mp-review-composer">
                <span><LuMessageSquare aria-hidden="true" /> You haven’t reviewed this film yet.</span>
                <button ref={editorTrigger} type="button" className="btn btn-outline-secondary" onClick={openEditor} disabled={writer.saving}>Write a review</button>
            </div>
        );
    }

    const reviews = (
        <>
            {notice && !toast && <p className="mp-text-success" role="status">{notice}</p>}
            {composer}
            {confirmingDelete && ownReview && (
                <ConfirmDialog title="Delete your rating and review?" confirmLabel="Confirm delete" busy={deleting}
                    busyLabel="Deleting…" onConfirm={handleDelete} onCancel={() => setConfirmingDelete(false)}>
                    {deleteError && <p role="alert" className="mp-text-danger">{deleteError}</p>}
                </ConfirmDialog>
            )}
        </>
    );

    const rating = pendingRating ?? ownReview?.rating ?? null;
    const action = (
        <div id="rate" ref={rateGroup} className="mp-title-rate" aria-busy={pendingRating != null}>
            <span aria-hidden="true">Rate</span>
            <StarRating label={'Rate ' + (movie.title || 'this film')} value={rating ?? 0} onChange={rate} size="sm"
                disabled={!canManage || writer.blocked || editing || confirmingDelete}
                descriptionId={editing ? 'title-rate-editing' : undefined} />
            {editing && <span id="title-rate-editing" className="visually-hidden">Save or cancel your review to use quick rating.</span>}
        </div>
    );
    const quickFailure = writer.failure?.source === 'rating' ? writer.failure : null;
    const ratingNotice = <ReviewSaveNotice error={quickFailure} onReload={onReload} retrySeconds={writer.retrySeconds} />;

    return (
        <MovieReviewList movieId={movieId} unavailable={unavailable} revision={revision} composer={reviews}>
            {({ content, meta }) => children ? children({
                content, meta, rating, action, ratingNotice, movieId,
            }) : <>{content}</>}
        </MovieReviewList>
    );
}
