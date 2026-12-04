import { startTransition, useEffect, useRef, useState } from 'react';
import { LuSlidersHorizontal, LuX } from 'react-icons/lu';
import { getMovieGenres } from '../services/movies';
import { useModalFocus } from '../hooks/useModalFocus';
import { DEFAULT_FILTERS, DISCOVER_SORTS } from './movie/discoverFilters';
import InlineNotice from './ui/InlineNotice';

const scores = ['5', '6', '7', '8'];
const yearFormat = new Intl.NumberFormat(undefined, { useGrouping: false });

function yearGroups(maximumYear) {
    const groups = [];
    for (let year = maximumYear; year >= 1874; year -= 1) {
        const decade = year - year % 10;
        if (groups.at(-1)?.decade !== decade) groups.push({ decade, years: [] });
        groups.at(-1).years.push(year);
    }
    return groups;
}

function useMobileFilters() {
    const query = '(max-width: 767.98px)';
    const [mobile, setMobile] = useState(() => window.matchMedia?.(query).matches ?? false);

    useEffect(() => {
        const media = window.matchMedia?.(query);
        if (!media) return;
        const change = (event) => setMobile(event.matches);
        media.addEventListener('change', change);
        return () => media.removeEventListener('change', change);
    }, []);

    return mobile;
}

function FilterSheet({ children, onClose }) {
    const dialog = useRef(null);
    const closeButton = useRef(null);
    useModalFocus(dialog, closeButton);

    return (
        <dialog ref={dialog} className="mp-discover-filters__sheet" aria-labelledby="discover-filters-title"
            onCancel={(event) => { event.preventDefault(); onClose(); }}>
            <div className="mp-discover-filters__heading">
                <h2 id="discover-filters-title">Filters</h2>
                <button type="button" ref={closeButton} className="mp-discover-filters__close"
                    aria-label="Close filters" title="Close filters" onClick={onClose}><LuX aria-hidden="true" /></button>
            </div>
            {children}
        </dialog>
    );
}

function FilterFields({ draft, errors, genres, maximumYear, onChange }) {
    const [years] = useState(() => yearGroups(maximumYear));

    function field(name) {
        return {
            id: name, name, value: draft[name],
            className: 'form-select',
            onChange,
            'aria-invalid': errors[name] ? true : undefined,
            'aria-describedby': [name === 'min_rating' ? 'tmdb-rating-help' : null, errors[name] ? name + '-error' : null]
                .filter(Boolean).join(' ') || undefined,
        };
    }

    function error(name) {
        return errors[name] && <p className="mp-text-danger small" id={name + '-error'} role="alert">{errors[name][0]}</p>;
    }

    const customScore = draft.min_rating && !scores.includes(draft.min_rating) && !errors.min_rating;
    const selectedGenreMissing = genres && draft.genre_id && !errors.genre_id &&
        !genres.some(({ id }) => String(id) === draft.genre_id);

    return (
        <div className="mp-discover-filters__fields">
            <div>
                <label className="form-label" htmlFor="genre_id">Genre</label>
                <select {...field('genre_id')} disabled={!genres?.length}>
                    <option value="">All genres</option>
                    {selectedGenreMissing && <option value={draft.genre_id}>Selected genre</option>}
                    {genres?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
                {error('genre_id')}
            </div>
            <div>
                <label className="form-label" htmlFor="year">Release year</label>
                <select {...field('year')}>
                    <option value="">Any year</option>
                    {years.map(({ decade, years: group }) => (
                        <optgroup key={decade} label={yearFormat.format(decade) + 's'}>
                            {group.map((year) => <option key={year} value={year}>{yearFormat.format(year)}</option>)}
                        </optgroup>
                    ))}
                </select>
                {error('year')}
            </div>
            <div>
                <label className="form-label" htmlFor="min_rating">Minimum TMDB score</label>
                <select {...field('min_rating')}>
                    <option value="">Any score</option>
                    {customScore && <option value={draft.min_rating}>{draft.min_rating}+</option>}
                    {scores.map((score) => <option key={score} value={score}>{score}+</option>)}
                </select>
                <p id="tmdb-rating-help" className="visually-hidden">TMDB rating out of 10. Platform user ratings use 1–5.</p>
                {error('min_rating')}
            </div>
            <div>
                <label className="form-label" htmlFor="sort_by">Sort by</label>
                <select {...field('sort_by')}>
                    {DISCOVER_SORTS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                {error('sort_by')}
            </div>
        </div>
    );
}

export default function MovieFilters({ filters, maximumYear, errors, onChange, locationKey }) {
    const [genreResult, setGenreResult] = useState(null);
    const [genreAttempt, setGenreAttempt] = useState(0);
    const mobile = useMobileFilters();
    const [open, setOpen] = useState(false);
    const trigger = useRef(null);
    const timer = useRef(null);
    const [draftState, setDraftState] = useState(null);
    const draft = draftState?.key === locationKey ? draftState.values : filters;

    useEffect(() => () => clearTimeout(timer.current), [locationKey]);

    function update(event) {
        const { name, value } = event.target;
        const next = { ...draft, [name]: value };
        setDraftState({ key: locationKey, values: next });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => startTransition(() => onChange(next)), 300);
    }

    function applyImmediately(next) {
        clearTimeout(timer.current);
        onChange(next);
    }

    useEffect(() => {
        let active = true;
        getMovieGenres().then((genres) => {
            if (active) setGenreResult({ genres });
        }).catch(() => {
            if (active) setGenreResult({ error: true });
        });
        return () => { active = false; };
    }, [genreAttempt]);

    const genres = genreResult?.genres;
    const sortName = DISCOVER_SORTS.find(([sort]) => sort === filters.sort_by)?.[1];
    const labels = {
        genre_id: genres?.find(({ id }) => String(id) === filters.genre_id)?.name ?? 'Selected genre',
        year: filters.year,
        min_rating: 'TMDB ' + filters.min_rating + '+',
        sort_by: sortName ?? 'Sort order',
    };
    const applied = Object.keys(filters).filter((key) => filters[key] !== DEFAULT_FILTERS[key]);
    const fields = <FilterFields draft={draft} errors={errors} genres={genres}
        maximumYear={maximumYear} onChange={update} />;

    return (
        <section className="mp-discover-filters" aria-label="Browse movies by filters">
            {mobile ? (
                <>
                    <button type="button" className="btn btn-outline-secondary mp-discover-filters__toggle"
                        ref={trigger} aria-haspopup="dialog" aria-expanded={open} onClick={() => { trigger.current.focus(); setOpen(true); }}>
                        <LuSlidersHorizontal aria-hidden="true" /> Filters
                    </button>
                    {open && <FilterSheet onClose={() => setOpen(false)}>{fields}</FilterSheet>}
                </>
            ) : fields}
            {genreResult?.error && (
                <InlineNotice tone="warning" role="alert" action={
                    <button type="button" className="btn btn-outline-secondary"
                        onClick={() => { setGenreResult(null); setGenreAttempt((value) => value + 1); }}>Retry genres</button>
                }>
                    Genres are temporarily unavailable. You can still use the other filters.
                </InlineNotice>
            )}
            {applied.length > 0 && (
                <div className="mp-discover-filters__applied" aria-label="Applied filters">
                    {applied.map((key) => (
                        <button type="button" key={key} className="mp-discover-filters__chip" aria-label={'Remove ' + labels[key]}
                            onClick={() => applyImmediately({ ...draft, [key]: DEFAULT_FILTERS[key] })}>
                            {labels[key]} <LuX aria-hidden="true" />
                        </button>
                    ))}
                    <button type="button" className="btn btn-outline-secondary" onClick={() => applyImmediately(DEFAULT_FILTERS)}>
                        Clear all
                    </button>
                </div>
            )}
        </section>
    );
}
