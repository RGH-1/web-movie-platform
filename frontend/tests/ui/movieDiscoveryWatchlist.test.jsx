import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MovieDiscovery from '../../src/pages/MovieDiscovery';
import BrowseGateProvider from '../../src/components/movie/BrowseGateProvider';
import ToastProvider from '../../src/components/ui/ToastProvider';
import { AuthContext } from '../../src/context/AuthContext';
import { getPopularMovies } from '../../src/services/movies';
import { getWatchlistTmdbIds } from '../../src/services/movieStatus';

vi.mock('../../src/services/movies', () => ({
    getPopularMovies: vi.fn(), getUpcomingMovies: vi.fn(), searchMovies: vi.fn(),
}));
vi.mock('../../src/services/movieStatus', () => ({ getWatchlistTmdbIds: vi.fn(), updateMovieStatus: vi.fn() }));

afterEach(() => vi.resetAllMocks());

it('marks discover cards that are already in the member watchlist from the IDs endpoint', async () => {
    getPopularMovies.mockResolvedValue({
        data: [{ tmdb_id: 1, local_movie_id: '11', title: 'Saved film' }, { tmdb_id: 2, local_movie_id: '12', title: 'New film' }],
        meta: { page: 1, total_pages: 1, total_results: 2 },
    });
    getWatchlistTmdbIds.mockResolvedValue(new Set([1]));

    render(
        <AuthContext.Provider value={{ user: { id: '42', name: 'Rana' }, loading: false, isAuthenticated: true }}>
            <MemoryRouter initialEntries={['/movies']}>
                <ToastProvider><BrowseGateProvider><MovieDiscovery /></BrowseGateProvider></ToastProvider>
            </MemoryRouter>
        </AuthContext.Provider>,
    );

    expect(await screen.findByRole('button', { name: 'Remove Saved film from watchlist' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /New film/ })).toHaveAttribute('aria-pressed', 'false');
    expect(getWatchlistTmdbIds).toHaveBeenCalledTimes(1);
});
