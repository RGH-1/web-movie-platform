import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LuCheck, LuPlay, LuPlus } from 'react-icons/lu';
import { useBrowseGate } from '../../context/BrowseGateContext';
import { isPlainLinkClick } from './browseDestination';
import { movieDetailPath } from './movieDetailPath';
import TrailerDialog from './TrailerDialog';
import Skeleton from '../ui/Skeleton';

const scoreFormat = new Intl.NumberFormat(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const yearFormat = new Intl.NumberFormat(undefined, { useGrouping: false });
const runtimeFormat = new Intl.NumberFormat(undefined, { style: 'unit', unit: 'minute', unitDisplay: 'short' });

function youtubeTrailerKey(trailer) {
    return trailer?.site === 'YouTube' && typeof trailer.key === 'string' &&
        /^[A-Za-z0-9_-]{11}$/.test(trailer.key) ? trailer.key : null;
}

export function HomeBillboardLoading() {
    return (
        <section className="mp-home-billboard">
            <h1 className="visually-hidden">Movie Platform</h1>
            <div className="mp-shell__wrap mp-home-billboard__content">
                <Skeleton variant="title-hero" label="Loading featured movie…" />
            </div>
        </section>
    );
}

function BillboardArtwork({ backdrop, poster }) {
    const [failed, setFailed] = useState(null);
    if (backdrop && failed !== backdrop) {
        return <img className="mp-home-billboard__backdrop" src={backdrop} alt="" fetchPriority="high"
            onError={() => setFailed(backdrop)} />;
    }
    if (!poster || failed === poster) return null;
    return (
        <>
            <img className="mp-home-billboard__poster-wash" src={poster} alt="" aria-hidden="true" />
            <img className="mp-home-billboard__poster" src={poster} alt="" fetchPriority="high"
                onError={() => setFailed(poster)} />
        </>
    );
}

export default function HomeBillboard({ movie, details, watchlist, onWatchlist }) {
    const gate = useBrowseGate();
    const [openTrailer, setOpenTrailer] = useState(false);
    const to = movieDetailPath(movie);
    const title = details?.title || movie.title;
    const year = /^(\d{4})/.exec(movie.release_date ?? '')?.[1];
    const runtime = details?.runtime_minutes;
    const genres = details?.genres?.map(({ name }) => name).filter(Boolean).join(', ');
    const facts = [
        year && yearFormat.format(year),
        runtime > 0 && runtimeFormat.format(runtime).replace(/ (?!.* )/, '\u00a0'),
        genres,
        Number.isFinite(movie.vote_average) && 'TMDB ' + scoreFormat.format(movie.vote_average),
    ].filter(Boolean);
    const trailer = youtubeTrailerKey(details?.trailer);

    return (
        <section className="mp-home-billboard" aria-labelledby="featured-title">
            <BillboardArtwork key={details?.backdrop_url + '|' + movie.poster_url}
                backdrop={details?.backdrop_url} poster={movie.poster_url} />
            <div className="mp-shell__wrap mp-home-billboard__content">
                <div className="mp-home-billboard__copy">
                    <h1 id="featured-title">{title}</h1>
                    <p className="mp-home-billboard__facts">
                        <span className="mp-home-billboard__badge">Most popular this week</span>
                        {facts.map((fact) => <span key={fact}>{fact}</span>)}
                    </p>
                    {(details?.overview || movie.overview) && (
                        <p className="mp-home-billboard__synopsis">{details?.overview || movie.overview}</p>
                    )}
                    <div className="mp-home-billboard__actions">
                        {to && <button type="button" className="btn btn-primary" onClick={onWatchlist}
                            aria-pressed={watchlist.active} disabled={watchlist.saving}>
                            {watchlist.active ? <LuCheck aria-hidden="true" /> : <LuPlus aria-hidden="true" />}
                            {watchlist.active ? 'On watchlist' : 'Add to watchlist'}
                        </button>}
                        {to && <Link to={to} className="btn mp-home-billboard__secondary" onClick={(event) => {
                            if (isPlainLinkClick(event) && gate?.requestSignIn(
                                { pathname: to }, 'Sign in to see the full page for ' + title + '.', event.currentTarget,
                            )) event.preventDefault();
                        }}>See details</Link>}
                        {trailer && <button type="button" className="btn mp-home-billboard__secondary" onClick={(event) => {
                            event.currentTarget.focus();
                            setOpenTrailer(true);
                        }}><LuPlay aria-hidden="true" /> Watch trailer</button>}
                    </div>
                </div>
            </div>
            {openTrailer && <TrailerDialog title={title} videoKey={trailer} onClose={() => setOpenTrailer(false)} />}
        </section>
    );
}
