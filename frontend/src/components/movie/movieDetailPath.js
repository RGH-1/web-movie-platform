export function movieDetailPath(movie) {
    if (movie.is_active === false) return null;

    const tmdbId = Number(movie.tmdb_id);
    if (Number.isSafeInteger(tmdbId) && tmdbId > 0) return `/movies/${tmdbId}`;

    const localId = movie.local_movie_id;
    const validLocalId = typeof localId === 'string' && /^[1-9][0-9]{0,18}$/.test(localId) &&
        (localId.length < 19 || localId <= '9223372036854775807');
    return validLocalId ? `/movies/local/${localId}` : null;
}
