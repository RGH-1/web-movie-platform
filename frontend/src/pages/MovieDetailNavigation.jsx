import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";

import { getMovieDetails, getLocalMovieDetails } from "../services/movies";
import MovieDetailsPage from "./MovieDetailsPage";
import MovieReviewsPanel from "../components/MovieReviewsPanel.jsx";
import MovieStatusActions from "../components/MovieStatusActions.jsx";
import AddToList from "../components/AddToList";
import ErrorState from "../components/ui/ErrorState";
import InlineNotice from "../components/ui/InlineNotice";
import Skeleton from "../components/ui/Skeleton";
import { retryAfterDeadline } from "../components/ui/retryAfter";

function MovieDetailNavigation() {
    const { tmdbId, movieId: localMovieId } = useParams();
    const isLocal = localMovieId !== undefined;
    const routeId = isLocal ? `local-${localMovieId}` : tmdbId;
    const location = useLocation();
    const movieId = Number(tmdbId);
    const isValidId = isLocal
        ? /^[1-9][0-9]{0,18}$/.test(localMovieId) && (localMovieId.length < 19 || localMovieId <= '9223372036854775807')
        : /^\d+$/.test(tmdbId || "") &&
        Number.isSafeInteger(movieId) &&
        movieId > 0 &&
        movieId <= 2147483647;

    const [attempt, setAttempt] = useState(0);
    const [result, setResult] = useState({
        tmdbId: null,
        attempt: null,
        movie: null,
        error: null,
    });

    useEffect(() => {
        if (!isValidId) return;
        let isCurrent = true;

        (isLocal ? getLocalMovieDetails(localMovieId) : getMovieDetails(movieId))
            .then((movie) => {
                if (!isCurrent) return;
                setResult({ tmdbId: routeId, attempt, movie, error: null });
            })
            .catch((error) => {
                if (!isCurrent) return;
                const status = error.response?.status;
                let message = "Unable to load movie details. Please try again.";

                if (status === 404) {
                    message = "Movie not found.";
                } else if (status === 422) {
                    message = "Invalid movie identifier.";
                } else if (status === 403) {
                    message =
                        "Please complete your profile to view movie details.";
                } else if (status === 429 || status === 502 || status === 503) {
                    message = "Movie information is temporarily unavailable.";
                }

                const retryAt = retryAfterDeadline(error, status === 503 ? 30 : 0);

                setResult({
                    tmdbId: routeId,
                    attempt,
                    movie: null,
                    error: message,
                    status,
                    retryAt,
                });
            });

        return () => {
            isCurrent = false;
        };
    }, [tmdbId, movieId, isValidId, attempt, isLocal, localMovieId, routeId]);

    const backLink = (
        <Link to="/movies" className="btn btn-outline-primary">
            Back to Movie Discovery
        </Link>
    );

    if (!isValidId) {
        return (
            <main className="container py-5">
                <InlineNotice tone="warning" role="alert">
                    Invalid movie identifier.
                </InlineNotice>
                {backLink}
            </main>
        );
    }

    if (result.tmdbId !== routeId || result.attempt !== attempt) {
        return (
            <main className="container py-5">
                <Skeleton variant="title-hero" label="Loading movie details…" />
            </main>
        );
    }

    if (result.status === 401) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    if (result.error) {
        const retryable = ![401, 403, 404, 422].includes(result.status);

        return (
            <main className="container py-5">
                <ErrorState
                    message={result.error}
                    retryAt={result.retryAt}
                    onRetry={retryable ? () => setAttempt((value) => value + 1) : undefined}
                />
                <div className="d-flex flex-wrap justify-content-center gap-2">
                    {result.status === 403 && (
                        <Link to="/profile?edit=1" className="btn btn-primary">
                            Complete profile
                        </Link>
                    )}
                    {backLink}
                </div>
            </main>
        );
    }

    return (
        <>
            <div className="container pt-4">{backLink}</div>

            <MovieDetailsPage movie={result.movie}>
                <MovieStatusActions
                    key={result.movie.local_movie_id ?? tmdbId}
                    movie={result.movie}
                />

                <AddToList key={`lists-${routeId}`} movie={result.movie} />

                {Object.hasOwn(result.movie, "local_movie_id") && (
                    <MovieReviewsPanel
                        movie={result.movie}
                        onReload={() => setAttempt((value) => value + 1)}
                    />
                )}
            </MovieDetailsPage>
        </>
    );
}

export default MovieDetailNavigation;
