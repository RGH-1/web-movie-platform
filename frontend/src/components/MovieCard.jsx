
import { Link } from 'react-router-dom';
import { movieDetailPath } from './movie/movieDetailPath';

function MovieCard({ movie, children }) {
    const releaseYear = movie.release_date
        ? movie.release_date.slice(0, 4)
        : 'Unknown year';

    const detailUrl = movieDetailPath(movie);

    return (
        <article className="card h-100 ">
            {movie.poster_url ? (
                <img
                    src={movie.poster_url}
                    alt={`${movie.title} poster`}
                    className="card-img-top mp-poster-frame object-fit-cover"
                    loading="lazy"
                />
            ) : (
                <div
                    className="mp-bg-surface d-flex align-items-center justify-content-center text-body-secondary mp-poster-frame"
                    role="img"
                    aria-label={`No poster available for ${movie.title}`}
                >
                    No poster available
                </div>
            )}

            <div className="card-body text-start d-flex flex-column">
                <h2 className="card-title fs-5 mb-2">
                    {movie.title}
                </h2>

                <p className="text-body-secondary small mb-2">
                    {releaseYear}
                </p>

                <p className="card-text">
                    {movie.overview?.trim() || 'No overview available.'}
                </p>

                {children}

                <div className="mt-auto pt-3">
                    {detailUrl ? (
                        <Link
                            to={detailUrl}
                            className="btn btn-primary w-100"
                            aria-label={`View details for ${movie.title}`}
                        >
                            View Details
                        </Link>
                    ) : (
                        <button
                            type="button"
                            className="btn btn-secondary w-100"
                            disabled
                        >
                            Details unavailable
                        </button>
                    )}
                </div>
            </div>
        </article>
    );
}

export default MovieCard;
