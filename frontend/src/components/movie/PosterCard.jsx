import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useBrowseGate } from '../../context/BrowseGateContext';
import { isPlainLinkClick } from './browseDestination';
import { movieDetailPath } from './movieDetailPath';

const scoreFormat = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
});

function PosterArtwork({ src, title, year, priority }) {
    const [failed, setFailed] = useState(false);

    return (
        <div className="mp-poster__frame">
            {src && !failed ? (
                <img
                    src={src}
                    alt={`${title} poster`}
                    className="mp-poster__image"
                    loading={priority ? 'eager' : 'lazy'}
                    fetchPriority={priority ? 'high' : undefined}
                    onError={() => setFailed(true)}
                />
            ) : (
                <div className="mp-poster__stand-in" aria-hidden="true">
                    <span>{title}</span>
                    {year && <span className="mp-poster__stand-in-year">{year}</span>}
                </div>
            )}
        </div>
    );
}

export default function PosterCard({ movie, headingAs: Heading = 'h3', size, actions, priority, onOpen, reason }) {
    const gate = useBrowseGate();
    const title = movie.title?.trim() || 'Untitled movie';
    const year = typeof movie.release_date === 'string' ? /^\d{4}/.exec(movie.release_date)?.[0] : null;
    const score = movie.vote_average;
    const metadata = [
        year,
        Number.isFinite(score) ? `TMDB ${scoreFormat.format(score)}` : null,
    ].filter(Boolean).join(' · ');
    const destination = movieDetailPath(movie);
    const content = (
        <>
            <PosterArtwork key={movie.poster_url} src={movie.poster_url} title={title} year={year} priority={priority} />
            <Heading className="mp-poster__title">{title}</Heading>
            {metadata && <p className="mp-poster__meta">{metadata}</p>}
            {!destination && <p className="mp-poster__meta">Details unavailable</p>}
        </>
    );

    return (
        <article className="mp-poster" data-size={size}>
            {destination ? (
                <Link
                    className="mp-poster__link"
                    to={destination}
                    aria-label={`View details for ${title}`}
                    onClick={(event) => {
                        onOpen?.(event);
                        if (isPlainLinkClick(event) && gate?.requestSignIn(
                            { pathname: destination },
                            'Sign in to see the full page for ' + title + '.',
                            event.currentTarget,
                        )) event.preventDefault();
                    }}
                >
                    {content}
                </Link>
            ) : (
                <div className="mp-poster__inactive">{content}</div>
            )}
            {destination && actions && <div className="mp-poster__actions">{actions}</div>}
            {reason && <p className="mp-poster__reason">{reason}</p>}
        </article>
    );
}
