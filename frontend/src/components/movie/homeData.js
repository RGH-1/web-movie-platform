import api from '../../services/api';
import { getMovieDetails, getPopularMovies, getUpcomingMovies } from '../../services/movies';
import { getMyMovies, getWatchlistTmdbIds } from '../../services/movieStatus';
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

export const loadWatchlist = ({ signal }) => getWatchlistTmdbIds({ signal });
