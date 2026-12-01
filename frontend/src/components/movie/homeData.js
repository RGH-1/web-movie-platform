import api from '../../services/api';
import { getMovieDetails, getPopularMovies, getUpcomingMovies } from '../../services/movies';
import { getMyMovies } from '../../services/movieStatus';
import { getMovieNights, getMyMovieNightInvitations } from '../../services/movieNights';
import { getRecommendations } from '../../services/recommendations';

export const loadPopular = () => getPopularMovies(1);
export const loadUpcoming = () => getUpcomingMovies(1);
export const loadDetails = ({ key }) => getMovieDetails(key);
export const loadRecommendations = ({ signal }) => getRecommendations(undefined, { signal });
export const loadNights = ({ signal }) => getMovieNights(1, { signal });
export const loadInvitations = ({ signal }) => getMyMovieNightInvitations(1, { signal });
export const loadWatched = () => getMyMovies('watched', 1, 1);
export const loadActivity = async ({ signal }) => {
    const { data } = await api.get('/v1/feed', { params: { page: 1 }, signal });
    return data.data;
};

export async function loadWatchlist({ signal }) {
    const first = await getMyMovies('watchlist', 1, 50);
    const entries = [...first.data];
    for (let page = 2; page <= first.meta?.last_page && !signal.aborted; page += 4) {
        const size = Math.min(4, first.meta.last_page - page + 1);
        const batch = await Promise.all(Array.from({ length: size }, (_, offset) => getMyMovies('watchlist', page + offset, 50)));
        entries.push(...batch.flatMap(({ data }) => data));
    }
    return new Set(entries.map(({ movie }) => movie.tmdb_id).filter(Boolean));
}
