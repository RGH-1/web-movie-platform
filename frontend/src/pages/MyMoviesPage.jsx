import { useCallback, useContext, useEffect, useRef, useState } from "react";
import InlineNotice from '../components/ui/InlineNotice';
import { Link, useSearchParams } from "react-router-dom";

import { LuBookmark, LuBookmarkMinus, LuCheck, LuEyeOff, LuStar } from "react-icons/lu";
import PosterCard from "../components/movie/PosterCard";
import { movieDetailPath } from "../components/movie/movieDetailPath";
import EmptyState from "../components/ui/EmptyState";
import PosterGrid from "../components/ui/PosterGrid";
import SegmentedTabs from "../components/ui/SegmentedTabs";
import Skeleton from "../components/ui/Skeleton";
import { RatingStars } from "../components/ui/StarRating";
import Stub from "../components/ui/Stub";
import { ToastContext } from "../context/ToastContext";
import { useAuth } from "../hooks/useAuth.js";
import { getLocalMovieDetails } from "../services/movies";
import { getMovieCollectionCount, getMyMovies, updateMovieStatus } from "../services/movieStatus.js";

function formatWatchedDate(value) {
    if (!value) return null;

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Date unavailable";
    }

    return new Intl.DateTimeFormat(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
    }).format(date);
}

function MyMoviesCollection({ filter, page, onPageChange, onRefresh, sort, onTotal }) {
    const showToast = useContext(ToastContext);
    const [result, setResult] = useState(null);
    const [ratings, setRatings] = useState({});
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [savingMovieId, setSavingMovieId] = useState(null);

    const busyRef = useRef(false);

    const mountedRef = useRef(false);

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
        };
    }, []);

    useEffect(() => {
        let active = true;

        getMyMovies(filter, page, 12)
            .then((response) => {
                if (!active) return;

                if (!Array.isArray(response?.data) || !response?.meta) {
                    throw new Error("Invalid collection response.");
                }

                setResult(response);
                onTotal(filter, response.meta.total);
            })
            .catch((err) => {
                if (!active) return;

                if (err.response?.status === 403) {
                    setError("PROFILE_INCOMPLETE");
                } else {
                    setError("Could not load your movies. Please try again.");
                }
            });

        return () => {
            active = false;
        };
    }, [filter, page, onTotal]);

    useEffect(() => {
        if (filter !== "watched" || !result?.data.length) return;
        let active = true;

        async function loadRatings() {
            const entries = await Promise.all(result.data.map(async ({ movie_id }) => {
                try {
                    const movie = await getLocalMovieDetails(movie_id);
                    return [movie_id, movie.viewer_review?.rating ?? null];
                } catch {
                    return [movie_id, undefined];
                }
            }));
            if (active) setRatings(Object.fromEntries(entries));
        }

        void loadRatings();
        return () => { active = false; };
    }, [filter, result]);

    async function handleStatusChange(entry, field, value) {
        if (busyRef.current) return;

        busyRef.current = true;
        setSavingMovieId(entry.movie_id);
        setActionError("");

        try {
            const updated = await updateMovieStatus(entry.movie_id, {
                [field]: value,
            });
            if (!mountedRef.current) return;
            const stillInCollection =
                filter === "watchlist"
                    ? updated.in_watchlist
                    : updated.is_watched;

            if (!value) {
                showToast?.({
                    message: field === "in_watchlist" ? "Removed from watchlist." : "Removed from watched history.",
                    undo: async () => {
                        await updateMovieStatus(entry.movie_id, { [field]: true });
                        onRefresh();
                    },
                });
            }

            if (!stillInCollection && result.data.length === 1 && page > 1) {
                onPageChange(page - 1);
            } else {
                onRefresh();
            }
        } catch (err) {
            if (!mountedRef.current) return;
            if (err.response?.status === 403) {
                setActionError(
                    "Please complete your profile before updating movies.",
                );
            } else if (err.response?.status === 401) {
                setActionError("Please sign in again.");
            } else {
                setActionError(
                    "Could not update the movie. Your saved status has not been changed on this page.",
                );
            }
        } finally {
            busyRef.current = false;

            if (mountedRef.current) {
                setSavingMovieId(null);
            }
        }
    }

    if (error) {
        return (
            <InlineNotice tone="danger" role="alert">
                {error === "PROFILE_INCOMPLETE" ? (
                    <>
                        Please complete your profile.{" "}
                        <Link to="/profile?edit=1">Complete profile</Link>
                    </>
                ) : (
                    <>
                        <p>{error}</p>
                        <button
                            type="button"
                            className="btn btn-outline-danger"
                            onClick={onRefresh}
                        >
                            Try again
                        </button>
                    </>
                )}
            </InlineNotice>
        );
    }

    if (!result) {
        const label = filter === "watchlist" ? "Loading your watchlist..." : "Loading your watched history...";
        return <Skeleton variant={filter === "watchlist" ? "poster" : "row"} count={4} label={label} />;
    }

    const { data, meta } = result;
    const entries = sort === "added" ? data : [...data].sort((left, right) => {
        if (sort === "title") return left.movie.title.localeCompare(right.movie.title);
        return (right.movie.release_date ?? "").slice(0, 4).localeCompare((left.movie.release_date ?? "").slice(0, 4));
    });
    const lastPage = Math.max(1, Number(meta.last_page) || 1);
    const isWatchlist = filter === "watchlist";

    function renderEntry(entry) {
        const movie = { ...entry.movie, local_movie_id: entry.movie_id };
        const path = movieDetailPath(movie);
        const saving = savingMovieId === entry.movie_id;
        const watchlistLabel = entry.in_watchlist ? "Remove from Watchlist" : "Add to Watchlist";
        const watchedLabel = entry.is_watched ? "Mark as Unwatched" : "Mark as Watched";
        const BookmarkIcon = entry.in_watchlist ? LuBookmarkMinus : LuBookmark;
        const rating = ratings[entry.movie_id];
        const WatchedIcon = entry.is_watched ? LuEyeOff : LuCheck;
        const buttonClass = isWatchlist ? "mp-poster__quick-action" : "btn mp-stub__button";
        const actions = (
            <>
                <button type="button" className={buttonClass} disabled={savingMovieId !== null}
                    title={watchlistLabel}
                    onClick={() => handleStatusChange(entry, "in_watchlist", !entry.in_watchlist)}>
                    {isWatchlist ? <><BookmarkIcon aria-hidden="true" /><span className="visually-hidden">{watchlistLabel}</span></> : watchlistLabel}
                </button>
                <button type="button" className={buttonClass} disabled={savingMovieId !== null}
                    title={watchedLabel}
                    onClick={() => handleStatusChange(entry, "is_watched", !entry.is_watched)}>
                    {isWatchlist ? <><WatchedIcon aria-hidden="true" /><span className="visually-hidden">{watchedLabel}</span></> : watchedLabel}
                </button>
            </>
        );

        if (isWatchlist) {
            return (
                <div key={entry.movie_id}>
                    <PosterCard movie={movie} actions={actions} />
                    {!path && <div className="d-flex gap-2">{actions}</div>}
                    {saving && <p role="status">Saving...</p>}
                </div>
            );
        }

        return (
            <li key={entry.movie_id} className="col">
                <Stub tone="sea" date={entry.watched_at}
                    title={path ? <Link to={path} className="text-reset">{movie.title}</Link> : movie.title}
                    actions={<>
                        {path && <Link to={{ pathname: path, hash: "#rate" }} className="btn mp-stub__button">
                            <LuStar aria-hidden="true" /> Rate
                        </Link>}
                        {actions}
                    </>}>
                    <div className="d-flex gap-2 align-items-start">
                        {movie.poster_url && <img src={movie.poster_url} alt="" width="40" height="60"
                            loading="lazy" onError={(event) => { event.currentTarget.hidden = true; }} />}
                        {entry.watched_at && <p>Watched: {formatWatchedDate(entry.watched_at)}</p>}
                    </div>
                    {Number.isInteger(rating) && <RatingStars value={rating} label="Your rating" />}
                    {rating === null && <p>Not rated yet</p>}
                    {saving && <p role="status">Saving...</p>}
                </Stub>
            </li>
        );
    }

    return (
        <div>
            <p className="text-body-secondary">
                {meta.total} {meta.total === 1 ? "movie" : "movies"}
            </p>

            {actionError && <InlineNotice tone="danger" role="alert">{actionError}</InlineNotice>}

            {entries.length === 0 ? (
                <EmptyState
                    headingAs="h2"
                    heading={isWatchlist ? "Your watchlist is empty" : "No watched movies yet"}
                    description={isWatchlist
                        ? "Save films from Discover or any title page."
                        : "Mark a film as watched to start your history."}
                    action={<Link to="/movies" className="btn btn-primary">Discover Movies</Link>}
                />
            ) : isWatchlist ? (
                <PosterGrid label="Watchlist films">{entries.map(renderEntry)}</PosterGrid>
            ) : (
                <ul className="row row-cols-1 row-cols-md-2 g-3 list-unstyled" aria-label="Watched films">
                    {entries.map(renderEntry)}
                </ul>
            )}

            {lastPage > 1 && (
                <nav
                    className="d-flex justify-content-center align-items-center gap-3 mt-5"
                    aria-label="My movies pagination"
                >
                    <button
                        type="button"
                        className="btn btn-outline-primary"
                        disabled={page <= 1 || savingMovieId !== null}
                        onClick={() => onPageChange(page - 1)}
                    >
                        Previous
                    </button>

                    <span>
                        Page {page} of {lastPage}
                    </span>

                    <button
                        type="button"
                        className="btn btn-outline-primary"
                        disabled={page >= lastPage || savingMovieId !== null}
                        onClick={() => onPageChange(page + 1)}
                    >
                        Next
                    </button>
                </nav>
            )}
        </div>
    );
}

export default function MyMoviesPage() {
    const { user } = useAuth();

    const [searchParams, setSearchParams] = useSearchParams();
    const filter = searchParams.get("tab") === "watched" ? "watched" : "watchlist";
    const [sort, setSort] = useState("added");
    const [pagination, setPagination] = useState({ filter, page: 1 });
    const page = pagination.filter === filter ? pagination.page : 1;
    const setPage = (nextPage) => setPagination({ filter, page: nextPage });
    const [refreshCount, setRefreshCount] = useState(0);

    const [totals, setTotals] = useState({});
    const userId = user?.id;
    const saveTotal = useCallback((tab, total) => {
        if (Number.isSafeInteger(total) && total >= 0) {
            setTotals((current) => ({ ...current, [tab]: total }));
        }
    }, []);

    useEffect(() => {
        if (!userId) return;
        let active = true;
        const otherTab = filter === "watchlist" ? "watched" : "watchlist";
        getMovieCollectionCount(otherTab)
            .then((total) => { if (active) saveTotal(otherTab, total); })
            .catch(() => {});
        return () => { active = false; };
    }, [filter, refreshCount, saveTotal, userId]);

    function changeTab(nextFilter) {
        if (nextFilter === filter) return;

        const nextParams = new URLSearchParams(searchParams);
        nextParams.set("tab", nextFilter);
        setSearchParams(nextParams);
        setPagination({ filter: nextFilter, page: 1 });
    }

    function refreshCollection() {
        setRefreshCount((count) => count + 1);
    }

    return (
        <main className="container py-4 py-md-5">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
                <h1 className="mb-0">My Movies</h1>

                <Link to="/movies" className="btn btn-outline-primary">
                    Discover Movies
                </Link>
            </div>

            <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-4">
                <SegmentedTabs
                    id="my-movies"
                    label="Movie collections"
                    tabs={[
                        { value: "watchlist", label: <>Watchlist{totals.watchlist !== undefined && <span aria-hidden="true"> ({totals.watchlist})</span>}</> },
                        { value: "watched", label: <>Watched History{totals.watched !== undefined && <span aria-hidden="true"> ({totals.watched})</span>}</> },
                    ]}
                    active={filter}
                    onChange={changeTab}
                />
                <div className="d-flex align-items-center gap-2">
                    <label htmlFor="my-movies-sort">Sort</label>
                    <select id="my-movies-sort" className="form-select w-auto" value={sort}
                        onChange={(event) => setSort(event.target.value)}>
                        <option value="added">{filter === "watchlist" ? "Date added" : "Date watched"}</option>
                        <option value="title">Title</option>
                        <option value="year">Year</option>
                    </select>
                </div>
            </div>

            <section role="tabpanel" id="my-movies-panel" aria-labelledby={"my-movies-" + filter}>
                <MyMoviesCollection
                    key={`${user?.id}:${filter}:${page}:${refreshCount}`}
                    filter={filter}
                    page={page}
                    sort={sort}
                    onTotal={saveTotal}
                    onPageChange={setPage}
                    onRefresh={refreshCollection}
                />
            </section>
        </main>
    );
}
