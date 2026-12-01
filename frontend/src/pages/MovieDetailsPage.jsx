import { useEffect, useState } from 'react';
import { ReleaseCalendarAction } from '../components/CalendarActions';
import TrailerAction from '../components/movie/TrailerAction';
import InlineNotice from '../components/ui/InlineNotice';
import PosterRow from '../components/ui/PosterRow';
import { RatingStars } from '../components/ui/StarRating';

const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });
const scores = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const durations = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'minute', unitDisplay: 'short' });
const counts = new Intl.NumberFormat();
const years = new Intl.NumberFormat(undefined, { useGrouping: false });

function TitleImage({ src, alt, placeholder, variant }) {
    const [failed, setFailed] = useState(false);
    return (
        <div className={'mp-title-image mp-title-image--' + variant}>
            {src && !failed ? (
                <img src={src} alt={alt} loading={variant === 'cast' ? 'lazy' : undefined}
                    fetchPriority={variant === 'backdrop' ? 'high' : undefined} onError={() => setFailed(true)} />
            ) : <span>{placeholder}</span>}
        </div>
    );
}

function TitleHero({ movie, title, year, runtime, genres, unavailable, actions, notice, reviewMeta }) {
    return (
        <>
            <TitleImage key={movie.backdrop_url} src={movie.backdrop_url} alt={title + ' backdrop'}
                placeholder="No backdrop available" variant="backdrop" />
            <section className="mp-shell__wrap mp-title-hero" aria-labelledby="title-heading">
                <TitleImage key={movie.poster_url} src={movie.poster_url} alt={title + ' poster'}
                    placeholder="No poster available" variant="poster" />
                <div className="mp-title-hero__copy">
                    <h1 id="title-heading">{title}</h1>
                    <ul className="mp-title-hero__facts" role="list" aria-label="Movie facts">
                        {year && <li>{years.format(year)}</li>}
                        {movie.director && <li>Directed by <strong>{movie.director}</strong></li>}
                        {runtime && <li>{runtime}</li>}
                        {!!genres.length && <li>{genres.map(({ name }) => name).join(', ')}</li>}
                    </ul>
                    <div className="mp-title-hero__ratings">
                        {Number.isFinite(movie.vote_average) && <p className="mp-title-hero__score">
                            <span>TMDB</span> <strong>{scores.format(movie.vote_average)}</strong>
                            <span className="visually-hidden">out of 10</span>
                        </p>}
                        {Number.isFinite(reviewMeta?.rating_average) && (
                            <p className="mp-title-hero__score">
                                <RatingStars value={reviewMeta.rating_average} label="Platform average" />
                                <strong>{scores.format(reviewMeta.rating_average)}</strong>
                                <span>platform ({counts.format(reviewMeta.rating_count)})</span>
                            </p>
                        )}
                    </div>
                    <div className="mp-title-actions" role="group" aria-label="Your actions">
                        {actions}
                        <TrailerAction key={movie.trailer?.key} title={title} trailer={movie.trailer}
                            disabled={unavailable} fallback={<p>No trailer available.</p>} />
                    </div>
                    {notice}
                    {unavailable && <InlineNotice tone="warning">This title is no longer in the catalog.</InlineNotice>}
                </div>
            </section>
        </>
    );
}

function CastInitials({ name }) {
    const initials = name.trim().split(/\s+/).slice(0, 2)
        .map((part) => Array.from(part)[0]?.toLocaleUpperCase()).join('');
    return <><strong aria-hidden="true">{initials}</strong><span className="visually-hidden">No cast photo available</span></>;
}

function CastRow({ cast }) {
    if (!cast.length) return (
        <section aria-labelledby="title-cast-heading">
            <h2 id="title-cast-heading">Principal cast</h2>
            <p>No cast information available.</p>
        </section>
    );
    return (
        <PosterRow title="Principal cast">
            {cast.slice(0, 8).map((person, index) => (
                <article key={person.tmdb_person_id ?? index} className="mp-title-cast">
                    <TitleImage key={person.profile_url} src={person.profile_url} alt={person.name}
                        placeholder={<CastInitials name={person.name} />} variant="cast" />
                    <h3>{person.name}</h3>
                    <p>{person.character || 'Role not available'}</p>
                </article>
            ))}
        </PosterRow>
    );
}

function Details({ movie, runtime, genres }) {
    const release = movie.release_date && Date.parse(movie.release_date);

    return (
        <section className="mp-title-details" aria-labelledby="title-details-heading">
            <h2 id="title-details-heading">Details</h2>
            <dl>
                <dt>Release date</dt>
                <dd>{Number.isFinite(release) ? <time dateTime={movie.release_date}>{dates.format(release)}</time> : 'Not available'}</dd>
                <dt>Runtime</dt>
                <dd>{runtime || 'Not available'}</dd>
                <dt>Director</dt>
                <dd>{movie.director || 'Not available'}</dd>
                <dt>Genres</dt>
                <dd>{genres.length ? genres.map(({ name }, index) => (
                    <span key={index}>{name}{index < genres.length - 1 ? ', ' : ''}</span>
                )) : 'No genres available.'}</dd>
                <dt>TMDB rating</dt>
                <dd>{Number.isFinite(movie.vote_average) ? scores.format(movie.vote_average) + ' / 10' : 'Not available'}</dd>
            </dl>
        </section>
    );
}

export default function MovieDetailsPage({ movie, actions, notice, ticket, reviewMeta, children }) {
    const title = movie.title?.trim() || 'Untitled movie';
    const year = /^\d{4}/.exec(movie.release_date ?? '')?.[0];
    const runtime = movie.runtime_minutes > 0 ? durations.format(movie.runtime_minutes).replace(/ (?=\S+$)/, '\u00a0') : null;
    const genres = movie.genres ?? [];
    const unavailable = movie.catalog_deactivated || movie.is_active === false;

    useEffect(() => {
        const previous = document.title;
        document.title = (year ? title + ' (' + years.format(year) + ')' : title) + ' · Movie Platform';
        return () => { document.title = previous; };
    }, [title, year]);

    return (
        <main className="mp-title">
            <TitleHero movie={movie} title={title} year={year} runtime={runtime} genres={genres}
                unavailable={unavailable} actions={actions} notice={notice} reviewMeta={reviewMeta} />
            <div className="mp-shell__wrap mp-title__layout">
                <div className="mp-title__body">
                    <section aria-labelledby="title-synopsis-heading">
                        <h2 id="title-synopsis-heading">Synopsis</h2>
                        <p className="mp-title-synopsis">{movie.overview?.trim() || 'No synopsis available.'}</p>
                    </section>
                    <CastRow cast={movie.cast ?? []} />
                    {children && <div id="title-reviews" className="mp-title__reviews" tabIndex={-1}>{children}</div>}
                </div>
                <aside className="mp-title__aside" aria-label="Your ticket and details">
                    {ticket}
                    <ReleaseCalendarAction movie={movie} />
                    <Details movie={movie} runtime={runtime} genres={genres} />
                </aside>
            </div>
        </main>
    );
}
