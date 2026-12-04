import { useEffect, useId, useRef, useState } from 'react';
import { StarRating } from './ui/StarRating';
import ReviewSaveNotice from './movie/ReviewSaveNotice';

const maxLength = 2000;
const numberFormat = new Intl.NumberFormat();

export default function MovieReviewForm({ existingReview, writer, onReload, onSaved, onCancel }) {
    const id = useId();
    const formRef = useRef(null);
    const focusOnOpen = Boolean(onCancel);
    const hasRating = existingReview != null;

    useEffect(() => {
        if (focusOnOpen) formRef.current?.querySelector(hasRating ? 'textarea' : 'input[type="radio"]')?.focus();
    }, [focusOnOpen, hasRating]);
    const [reviewId, setReviewId] = useState(existingReview?.id ?? null);
    const [rating, setRating] = useState(existingReview?.rating ?? 0);
    const [reviewText, setReviewText] = useState(existingReview?.review_text ?? '');
    const [validation, setValidation] = useState(null);
    const [success, setSuccess] = useState('');
    const failure = writer.failure?.source === 'form' ? writer.failure : null;
    const error = validation ?? failure;

    async function submit(event) {
        event.preventDefault();
        if (writer.saving || writer.blocked) return;
        setSuccess('');
        const text = reviewText.trim();
        const fields = {};
        if (!Number.isInteger(rating) || rating < 1 || rating > 5) fields.rating = 'Choose a rating from 1 to 5.';
        if (Array.from(text).length > maxLength) fields.reviewText = 'Use 2,000 characters or fewer.';
        setValidation(Object.keys(fields).length ? fields : null);
        if (Object.keys(fields).length) return;

        const saved = await writer.save({ reviewId, rating, reviewText: text || null, source: 'form' });
        if (!saved?.review) return;
        setReviewId(saved.review.id);
        setRating(saved.review.rating);
        setReviewText(saved.review.review_text ?? '');
        setSuccess(reviewId === null ? 'Review submitted.' : 'Review updated.');
        onSaved?.(saved.review, saved.movieId);
    }

    return (
        <form ref={formRef} className="mp-review-form" aria-label="Movie review" aria-busy={writer.saving} noValidate onSubmit={submit}>
            <ReviewSaveNotice error={failure} onReload={onReload} retrySeconds={writer.retrySeconds} />
            <fieldset className="mp-review-form__fields" disabled={writer.saving}>
                <div>
                    <p className="form-label">Rating</p>
                    <StarRating value={rating} onChange={setRating} label="Rating" invalid={error?.rating}
                        descriptionId={error?.rating ? id + '-rating-error' : undefined} />
                    {error?.rating && <p id={id + '-rating-error'} className="mp-text-danger" role="alert">{error.rating}</p>}
                </div>
                <div>
                    <label htmlFor={id + '-text'} className="form-label">Review (optional)</label>
                    <textarea id={id + '-text'} className="form-control" rows={4} value={reviewText}
                        onChange={(event) => setReviewText(event.target.value)} aria-invalid={Boolean(error?.reviewText)}
                        aria-describedby={error?.reviewText ? id + '-text-error' : id + '-text-help'} />
                    <p id={id + '-text-help'} className="form-text">Up to {numberFormat.format(maxLength)} characters.</p>
                    {error?.reviewText && <p id={id + '-text-error'} className="mp-text-danger" role="alert">{error.reviewText}</p>}
                </div>
                <div className="mp-review-actions">
                    <button type="submit" className="btn btn-primary" disabled={writer.blocked}>
                        {writer.saving ? 'Saving…' : reviewId === null ? 'Submit review' : 'Save changes'}
                    </button>
                    {onCancel && <button type="button" className="btn btn-outline-secondary" onClick={onCancel}>Cancel edit</button>}
                </div>
            </fieldset>
            {(writer.saving || success) && (
                <p role="status" className="mp-text-success">{writer.saving ? 'Saving your review…' : success}</p>
            )}
        </form>
    );
}
