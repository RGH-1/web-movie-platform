import { useId } from 'react';
import { LuStar } from 'react-icons/lu';

const ratings = [1, 2, 3, 4, 5];
const score = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export function StarRating({ value, onChange, label, disabled, invalid, descriptionId, size = 'md' }) {
    const id = useId();

    return (
        <fieldset className="mp-star-rating" data-size={size} disabled={disabled} aria-describedby={descriptionId}>
            <legend className="visually-hidden">{label}</legend>
            {ratings.map((rating) => {
                const field = id + '-' + rating;
                return (
                    <div key={rating} className="mp-star-rating__option">
                        <input id={field} className="visually-hidden" type="radio" name={id}
                            checked={value === rating} aria-invalid={Boolean(invalid)} value={rating}
                            onChange={() => onChange(rating)} required />
                        <label htmlFor={field} data-filled={rating <= value}>
                            <LuStar aria-hidden="true" />
                            <span className="visually-hidden">{rating} out of 5</span>
                        </label>
                    </div>
                );
            })}
        </fieldset>
    );
}

function DisplayStar({ amount }) {
    const id = useId();
    const path = 'M12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26Z';
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <defs><clipPath id={id}><rect width={amount * 24} height="24" /></clipPath></defs>
            <path className="mp-star-rating__fill" d={path} clipPath={'url(#' + id + ')'} />
            <path className="mp-star-rating__outline" d={path} />
        </svg>
    );
}

export function RatingStars({ value, label = 'User rating', size = 'sm' }) {
    const halfSteps = Math.round(value * 2) / 2;
    return (
        <span className="mp-star-display" data-size={size} role="img" aria-label={label + ': ' + score.format(value) + ' out of 5'}>
            {ratings.map((rating) => <DisplayStar key={rating} amount={Math.min(1, Math.max(0, halfSteps - rating + 1))} />)}
        </span>
    );
}
