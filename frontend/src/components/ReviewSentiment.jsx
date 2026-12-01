import { getReviewSentiment } from '../utils/reviewSentiment.js';

export default function ReviewSentiment({ review }) {
    const sentiment = getReviewSentiment(review);
    const color = { positive: 'success', negative: 'danger' }[sentiment.state] ?? 'secondary';

    return (
        <p className="mt-2 mb-0" aria-live="polite" aria-atomic="true">
            <span className={`mp-pill mp-pill--${color}`}>
                Text sentiment: {sentiment.label}
            </span>
        </p>
    );
}