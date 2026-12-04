import { getReviewSentiment } from '../utils/reviewSentiment.js';

export default function ReviewSentiment({ review }) {
    const sentiment = getReviewSentiment(review);


    return (
        <span className="mp-review-sentiment" aria-live="polite" aria-atomic="true">
            <span className="mp-sentiment-chip" data-tone={sentiment.state}
                title="Automated analysis of the written text, separate from the star rating.">
                Text sentiment: {sentiment.label}
            </span>
        </span>
    );
}