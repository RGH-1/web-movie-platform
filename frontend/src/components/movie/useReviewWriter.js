import { useEffect, useRef, useState } from 'react';
import { prepareReviewWrite, resolveMovieForReview, saveMovieReview } from '../../services/reviews';
import { retryAfterDeadline } from '../ui/retryAfter';

function readSaveError(error, resolving) {
    const { status, data } = error.response ?? {};

    if (resolving && (status === 429 || status === 503)) {
        return { message: 'Movie import is busy. Wait before trying again.', retryAt: retryAfterDeadline(error, 30) };
    }
    if (resolving && status === 404) {
        return { message: 'This movie is unavailable for new reviews.', action: 'reload' };
    }
    if (resolving && ![401, 403, 419].includes(status)) {
        return { message: 'Unable to add this movie to the catalog. Try again.' };
    }
    if (status === 422) {
        return {
            message: 'Check the review fields and try again.',
            rating: data?.errors?.rating?.[0],
            reviewText: data?.errors?.review_text?.[0],
        };
    }
    if (status === 401) return { message: 'Sign in again to save your review.', action: 'login' };
    if (status === 403 && data?.code === 'PROFILE_INCOMPLETE') {
        return { message: 'Complete your profile to save a review.', action: 'profile' };
    }
    if (status === 403) return { message: 'You do not have permission to change this review.' };
    if (status === 409 && data?.code === 'REVIEW_ALREADY_EXISTS') {
        return { message: 'You already have a review for this movie. Reload to edit it.', action: 'reload' };
    }
    if (status === 404) {
        return { message: 'This movie or review is no longer available. Reload to check its status.', action: 'reload' };
    }
    if (status === 419) return { message: 'Your session could not be verified. Try saving again.' };
    return { message: 'Unable to save your review. Try again.', retryAt: retryAfterDeadline(error) };
}

export default function useReviewWriter(movieId, tmdbId) {
    const pending = useRef(null);
    const resolvedId = useRef(null);
    const [saving, setSaving] = useState(false);
    const [failure, setFailure] = useState(null);
    const [cooldown, setCooldown] = useState(null);
    useEffect(() => () => pending.current?.abort(), []);

    useEffect(() => {
        if (!cooldown) return;
        const wait = cooldown.deadline - Date.now();
        const timer = window.setTimeout(() => {
            const seconds = Math.ceil((cooldown.deadline - Date.now()) / 1000);
            setCooldown(seconds > 0 ? { ...cooldown, seconds } : null);
        }, Math.max(0, wait - (cooldown.seconds - 1) * 1000));
        return () => window.clearTimeout(timer);
    }, [cooldown]);

    async function save({ reviewId, rating, reviewText, source }) {
        if (pending.current || cooldown || failure?.action === 'reload') return null;
        const controller = new AbortController();
        pending.current = controller;
        setSaving(true);
        setFailure(null);
        let resolving = false;

        try {
            await prepareReviewWrite(controller.signal);
            if (controller.signal.aborted) return null;
            let target = movieId ?? resolvedId.current;
            if (reviewId === null && target === null) {
                resolving = true;
                target = await resolveMovieForReview(tmdbId, controller.signal);
                if (controller.signal.aborted) return null;
                resolvedId.current = target;
                resolving = false;
            }
            const review = await saveMovieReview({
                movieId: target, reviewId, rating, reviewText, signal: controller.signal,
            });
            return controller.signal.aborted ? null : { review, movieId: target };
        } catch (error) {
            if (!controller.signal.aborted) {
                const detail = readSaveError(error, resolving);
                setFailure({ ...detail, source });
                if (detail.retryAt) {
                    const seconds = Math.ceil((detail.retryAt - Date.now()) / 1000);
                    if (seconds > 0) setCooldown({ deadline: detail.retryAt, seconds });
                }
                return { error: detail };
            }
            return null;
        } finally {
            pending.current = null;
            if (!controller.signal.aborted) setSaving(false);
        }
    }

    return { save, saving, failure, retrySeconds: cooldown?.seconds ?? 0, blocked: Boolean(cooldown || failure?.action === 'reload') };
}
