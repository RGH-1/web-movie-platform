import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomePage from '../../src/pages/HomePage';
import BrowseGateProvider from '../../src/components/movie/BrowseGateProvider';
import ToastProvider from '../../src/components/ui/ToastProvider';
import { AuthContext } from '../../src/context/AuthContext';
import api from '../../src/services/api';
import { getMovieDetails, getPopularMovies, getUpcomingMovies } from '../../src/services/movies';
import { getMyMovies, getWatchlistTmdbIds, updateMovieStatus } from '../../src/services/movieStatus';
import { getMovieNights, getMyMovieNightInvitations, respondToInvitation } from '../../src/services/movieNights';
import { getRecommendations } from '../../src/services/recommendations';
import { prepareReviewWrite, resolveMovieForReview } from '../../src/services/reviews';

vi.mock('../../src/services/movies', () => ({
    getMovieDetails: vi.fn(), getPopularMovies: vi.fn(), getUpcomingMovies: vi.fn(),
}));
vi.mock('../../src/services/movieStatus', () => ({
    getMyMovies: vi.fn(), getWatchlistTmdbIds: vi.fn(), updateMovieStatus: vi.fn(),
}));
vi.mock('../../src/services/movieNights', () => ({
    getMovieNights: vi.fn(), getMyMovieNightInvitations: vi.fn(), respondToInvitation: vi.fn(),
}));
vi.mock('../../src/services/recommendations', () => ({ getRecommendations: vi.fn() }));
vi.mock('../../src/services/reviews', () => ({ prepareReviewWrite: vi.fn(), resolveMovieForReview: vi.fn() }));
vi.mock('../../src/services/api', () => ({ default: { get: vi.fn(), defaults: { baseURL: 'http://127.0.0.1:8000/api' } } }));

const featured = {
    tmdb_id: 8, local_movie_id: '108', title: 'Featured title',
    poster_url: '/featured.webp', release_date: '2026-06-01', vote_average: 8.6, overview: 'A new adventure.',
};
const popular = { tmdb_id: 9, local_movie_id: '109', title: 'Second title' };
const scheduled = {
    id: '81', title: 'Summer screening', status: 'scheduled', timezone: 'UTC',
    starts_at: '2099-05-23T18:00:00Z', organizer: { id: '42', name: 'Rana' },
};

function show({ member = false, state } = {}) {
    return render(
        <AuthContext.Provider value={{
            user: member ? { id: '42', name: 'Rana' } : null,
            loading: false,
            isAuthenticated: member,
        }}>
            <MemoryRouter initialEntries={[{ pathname: '/', state }]}>
                <ToastProvider><BrowseGateProvider><HomePage /></BrowseGateProvider></ToastProvider>
            </MemoryRouter>
        </AuthContext.Provider>,
    );
}

beforeEach(() => {
    getPopularMovies.mockResolvedValue({ data: [featured, popular] });
    getUpcomingMovies.mockResolvedValue({ data: [{ tmdb_id: 10, title: 'Coming soon' }] });
    getMovieDetails.mockImplementation(async (id) => ({
        ...(id === 8 ? featured : popular),
        backdrop_url: '/backdrop.webp', runtime_minutes: 103, genres: [{ name: 'Adventure' }],
        trailer: { site: 'YouTube', key: 'M7lc1UVf-VE' },
    }));
    getMyMovies.mockResolvedValue({ data: [] });
    getWatchlistTmdbIds.mockResolvedValue(new Set());
    getMovieNights.mockResolvedValue({ data: [] });
    getMyMovieNightInvitations.mockResolvedValue({ data: [] });
    getRecommendations.mockResolvedValue({
        data: [{ tmdb_id: 11, title: 'Your pick', recommendation: { reasons: [{ message: 'Because you like science fiction.' }] } }],
        meta: { personalization: 'personalized' },
    });
    api.get.mockResolvedValue({ data: { data: [] } });
    resolveMovieForReview.mockResolvedValue('108');
    updateMovieStatus.mockResolvedValue({ in_watchlist: true });
    respondToInvitation.mockResolvedValue({});
});

afterEach(() => { sessionStorage.clear(); vi.resetAllMocks(); });

it('shows guests a poster-led film and public rows without requesting personal data', async () => {
    show();
    expect(await screen.findByRole('heading', { level: 1, name: featured.title })).toBeVisible();
    expect(document.title).toBe('Home · BingeIt.');
    expect(document.querySelector('.mp-home-billboard__poster')).toHaveAttribute('src', featured.poster_url);
    const popularRow = within(screen.getByRole('region', { name: 'Popular this week' }));
    expect(popularRow.getByRole('link', { name: 'View details for Second title' })).toBeVisible();
    expect(popularRow.queryByRole('heading', { name: featured.title })).not.toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'See all upcoming' })).toHaveAttribute('href', '/movies?tab=upcoming');
    expect(screen.getByRole('heading', { name: 'Your tickets live here' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Picked for you' })).not.toBeInTheDocument();
    expect(getMovieDetails).not.toHaveBeenCalled();
    expect(getRecommendations).not.toHaveBeenCalled();
    expect(getMyMovies).not.toHaveBeenCalled();
    expect(getWatchlistTmdbIds).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Add to watchlist' }));
    const gate = screen.getByRole('dialog', { name: 'Sign in to continue' });
    expect(gate).toHaveAccessibleDescription('Sign in to add films to your watchlist.');
    expect(updateMovieStatus).not.toHaveBeenCalled();
});

it('loads personal rows and tickets independently, and skips a watchlisted billboard candidate', async () => {
    getWatchlistTmdbIds.mockResolvedValue(new Set([featured.tmdb_id]));
    getMyMovies.mockResolvedValue({
        data: [{ movie_id: '110', watched_at: '2026-06-01T08:00:00Z', movie: { title: 'Last film', tmdb_id: 20 } }],
    });
    getMovieNights.mockResolvedValue({ data: [scheduled] });
    getMyMovieNightInvitations.mockResolvedValue({
        data: [{ id: '1', status: 'pending', movie_night_preview: { ...scheduled, id: '82', title: 'Invitation film' } }],
    });
    api.get.mockResolvedValue({ data: { data: [{
        type: 'rating', target_id: '25', author: { id: '3', name: 'Maya' },
        timestamp: '2026-06-01T08:00:00Z', metadata: { movie_id: '108', title: 'Their film', rating: 4 },
    }] } });

    show({ member: true });
    expect(await screen.findByRole('heading', { level: 1, name: popular.title })).toBeVisible();
    expect(getMovieDetails).toHaveBeenCalledExactlyOnceWith(9);
    expect(document.querySelector('.mp-home-billboard__backdrop')).toHaveAttribute('src', '/backdrop.webp');
    expect(screen.getByRole('heading', { name: 'Picked for you' })).toBeVisible();
    expect(screen.getByText('Because you like science fiction.')).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Invitation film' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Summer screening' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Last film' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Their film' })).toHaveAttribute('href', '/movies/local/108');
    expect(screen.getByRole('link', { name: 'See all picked for you' })).toHaveAttribute('href', '/recommendations');

    const trailerTrigger = screen.getByRole('button', { name: 'Watch trailer' });
    fireEvent.click(trailerTrigger);
    const trailer = screen.getByRole('dialog', { name: 'Second title trailer' });
    expect(within(trailer).getByTitle('Second title trailer'))
        .toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/M7lc1UVf-VE');
    fireEvent(trailer, new Event('cancel', { cancelable: true }));
    expect(trailer).not.toBeInTheDocument();
    expect(trailerTrigger).toHaveFocus();

    fireEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(await screen.findByText('Invitation accepted.')).toBeVisible();
    expect(respondToInvitation).toHaveBeenCalledWith('1', 'accepted');
});

it('keeps browse rows usable when details and recommendations fail, then retries recommendations', async () => {
    getMovieDetails.mockRejectedValue({ response: { status: 503 } });
    getRecommendations.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: [] });
    show({ member: true });
    expect(await screen.findByRole('heading', { level: 1, name: featured.title })).toBeVisible();
    expect(document.querySelector('.mp-home-billboard__poster')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Watch trailer' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all upcoming' })).toBeVisible();
    fireEvent.click(await screen.findByRole('button', { name: 'Retry picked for you' }));
    expect(await screen.findByRole('heading', { name: 'No picks yet' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Edit profile' })).toHaveAttribute('href', '/profile?edit=1');
});

it('offers profile completion when the recommendation endpoint returns the completion contract', async () => {
    getRecommendations.mockRejectedValue({
        response: { status: 403, data: { code: 'PROFILE_INCOMPLETE', incomplete_fields: ['email'] } },
    });
    show({ member: true });
    expect(await screen.findByRole('link', { name: 'Complete profile' })).toHaveAttribute('href', '/profile?edit=1');
    expect(await screen.findByRole('link', { name: 'See all upcoming' })).toBeVisible();
});

it('rolls back an optimistic billboard watchlist change on failure', async () => {
    let fail;
    updateMovieStatus.mockReturnValue(new Promise((resolve, reject) => { fail = reject; }));
    show({ member: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Add to watchlist' }));
    expect(screen.getByRole('button', { name: 'On watchlist' })).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(updateMovieStatus).toHaveBeenCalledWith('108', { in_watchlist: true }));
    fail(new Error('offline'));
    expect(await screen.findByRole('button', { name: 'Add to watchlist' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('alert')).toHaveTextContent('Could not update your watchlist');
});

it('consumes a returned watchlist intent once and resolves its canonical movie ID', async () => {
    show({ member: true, state: { browseWatchlist: 8 } });
    expect(await screen.findByText('Added to your watchlist.')).toBeVisible();
    expect(prepareReviewWrite).toHaveBeenCalledTimes(1);
    expect(resolveMovieForReview).toHaveBeenCalledExactlyOnceWith(8);
    expect(updateMovieStatus).toHaveBeenCalledExactlyOnceWith('108', { in_watchlist: true });
});
