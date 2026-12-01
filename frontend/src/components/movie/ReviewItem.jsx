import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RatingStars } from '../ui/StarRating';
import ReviewSentiment from '../ReviewSentiment';

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function ReviewText({ text }) {
    const id = useId();
    const paragraph = useRef(null);
    const [visible, setVisible] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [clipped, setClipped] = useState(false);

    useEffect(() => {
        const node = paragraph.current;
        if (!visible || expanded || !node) return;
        const measure = () => setClipped(node.scrollHeight > node.clientHeight);
        measure();
        if (!globalThis.ResizeObserver) return;
        const observer = new ResizeObserver(measure);
        observer.observe(node);
        return () => observer.disconnect();
    }, [expanded, text, visible]);

    return (
        <>
            <button type="button" className="mp-review-disclosure" aria-expanded={visible} aria-controls={id}
                onClick={() => { setVisible(!visible); setExpanded(false); }}>
                {visible ? 'Hide review' : 'Read review'}
            </button>
            <div id={id} hidden={!visible}>
                {visible && <>
                    <p ref={paragraph} className="mp-review-item__text" data-expanded={expanded}>{text}</p>
                    {(clipped || expanded) && (
                        <button type="button" className="mp-review-disclosure" aria-expanded={expanded}
                            onClick={() => setExpanded(!expanded)}>{expanded ? 'Read less' : 'Read more'}</button>
                    )}
                </>}
            </div>
        </>
    );
}

export default function ReviewItem({ review }) {
    const author = review.author;
    const name = author?.name ?? 'Former user';
    const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => Array.from(word)[0]?.toLocaleUpperCase()).join('');
    const roll = Number(String(author?.id ?? '0').slice(-1)) % 5;
    const date = Date.parse(review.created_at);
    const text = review.review_text?.trim();

    return (
        <article className="mp-review-item">
            <span className="mp-review-item__avatar" data-roll={roll} aria-hidden="true">{initials}</span>
            <div>
                <header>
                    {author ? <Link to={'/users/' + encodeURIComponent(author.id)}>{name}</Link> : <span>{name}</span>}
                    <RatingStars value={review.rating} />
                    {Number.isFinite(date) && <time dateTime={review.created_at}>{dates.format(date)}</time>}
                    {text && <ReviewSentiment review={review} />}
                </header>
                {text ? <ReviewText text={text} /> : <p className="mp-review-item__rating-only">Rating only</p>}
            </div>
        </article>
    );
}
