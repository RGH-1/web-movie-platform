import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import MovieDiscovery from '../../src/pages/MovieDiscovery';
import { getPopularMovies, getUpcomingMovies, searchMovies } from '../../src/services/movies';

vi.mock('../../src/services/movies', () => ({
    getPopularMovies: vi.fn(), getUpcomingMovies: vi.fn(), searchMovies: vi.fn(),
}));

const feed = (title = 'Popular film', page = 1, totalPages = 2) => ({
    data: [{ tmdb_id: 596 + page, local_movie_id: '42', title }],
    meta: { page, total_pages: totalPages, total_results: 21 },
});

function History() {
    const navigate = useNavigate();
    const { search } = useLocation();
    return <>
        <output aria-label="Current filters">{search}</output>
        <button type="button" onClick={() => navigate(-1)}>Go back</button>
    </>;
}

const open = (path = '/movies') => render(
    <MemoryRouter initialEntries={[path]}><MovieDiscovery /><History /></MemoryRouter>,
);
const choose = (name) => fireEvent.click(within(screen.getByRole('tablist', {
    name: 'Browse movies',
})).getByRole('tab', { name }));
const searchFor = (title) => {
    fireEvent.change(screen.getByLabelText('Movie title'), { target: { value: title } });
    fireEvent.submit(screen.getByRole('search'));
};
const loadMore = () => fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

beforeEach(() => {
    getPopularMovies.mockResolvedValue(feed());
    getUpcomingMovies.mockResolvedValue(feed('Upcoming film'));
});
afterEach(() => vi.resetAllMocks());

it('appends both feed categories and keeps provider detail links', async () => {
    getPopularMovies.mockResolvedValueOnce(feed()).mockResolvedValueOnce(feed('Page two', 2));
    getUpcomingMovies.mockResolvedValueOnce(feed('Upcoming film')).mockResolvedValueOnce(feed('Upcoming page two', 2));
    open();
    expect(await screen.findByRole('link', { name: 'View details for Popular film' }))
        .toHaveAttribute('href', '/movies/597');
    expect(getPopularMovies).toHaveBeenCalledWith(1);
    loadMore();
    await screen.findByRole('heading', { name: 'Page two' });
    expect(screen.getByRole('heading', { name: 'Popular film' })).toBeVisible();
    expect(getPopularMovies).toHaveBeenLastCalledWith(2);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    choose('Upcoming');
    await screen.findByRole('heading', { name: 'Upcoming film' });
    expect(getUpcomingMovies).toHaveBeenCalledWith(1);
    loadMore();
    await screen.findByRole('heading', { name: 'Upcoming page two' });
    expect(getUpcomingMovies).toHaveBeenLastCalledWith(2);
});

it('links the entire poster card and keeps its title and year when artwork fails', async () => {
    const result = feed();
    Object.assign(result.data[0], {
        poster_url: 'https://example.com/titanic.jpg',
        release_date: '1997-11-18',
        vote_average: 7.9,
        overview: 'Do not show synopsis copy on a poster card.',
    });
    getPopularMovies.mockResolvedValue(result);

    open();
    const grid = await screen.findByRole('list', { name: 'popular movies' });
    const link = within(grid).getByRole('link', { name: 'View details for Popular film' });
    expect(link).toHaveAttribute('href', '/movies/597');
    expect(within(link).getByRole('heading', { name: 'Popular film' })).toBeInTheDocument();
    const poster = within(link).getByRole('img', { name: 'Popular film poster' });
    expect(poster).toHaveAttribute('loading', 'lazy');
    expect(link).toHaveTextContent('1997 · TMDB 7.9');
    expect(link).not.toHaveTextContent(result.data[0].overview);

    fireEvent.error(poster);
    expect(poster).not.toBeInTheDocument();
    const standIn = link.querySelector('.mp-poster__stand-in');
    expect(standIn).toHaveTextContent('Popular film');
    expect(standIn).toHaveTextContent('1997');
    expect(within(link).getByRole('heading', { name: 'Popular film' })).toBeInTheDocument();
});

it('ignores an old category response and shows loading and empty states', async () => {
    let finish;
    getPopularMovies.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    getUpcomingMovies.mockResolvedValue({ data: [], meta: { page: 1, total_pages: 0 } });
    open();
    expect(screen.getByText('Loading movies…')).toBeInTheDocument();
    await act(async () => {});
    choose('Upcoming');
    await screen.findByText('No upcoming movies on this page.');
    await act(async () => finish(feed('Stale film')));
    expect(screen.queryByRole('heading', { name: 'Stale film' })).not.toBeInTheDocument();
});

it.each([503, 502, undefined])('handles feed failure %s and allows retry', async (status) => {
    getPopularMovies.mockRejectedValueOnce({ response: { status } }).mockResolvedValueOnce(feed());
    open();
    expect(await screen.findByRole('alert')).toHaveTextContent(
        status === 503 ? 'Movie listings are busy' : 'Movie listings are temporarily unavailable');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('heading', { name: 'Popular film' });
});

it('restores search results and loaded depth with Back after switching tabs', async () => {
    searchMovies.mockResolvedValueOnce(feed('Search film')).mockResolvedValueOnce(feed('Search page two', 2));
    open();
    expect(screen.queryByRole('tab', { name: 'Search results' })).not.toBeInTheDocument();
    searchFor('Titanic');
    await screen.findByRole('heading', { name: 'Search film' });
    loadMore();
    await screen.findByRole('heading', { name: 'Search page two' });
    choose('Popular');
    await screen.findByRole('heading', { name: 'Popular film' });

    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(await screen.findByRole('heading', { name: 'Search page two' })).toBeVisible();
    expect(screen.getByLabelText('Movie title')).toHaveValue('Titanic');
    expect(screen.getByLabelText('Current filters')).toHaveTextContent('page=2');
    expect(searchMovies).toHaveBeenCalledTimes(2);
    expect(searchMovies).toHaveBeenLastCalledWith('Titanic', 2);
});

it.each(['popular', 'upcoming', 'search'])('restores loaded depth from a %s deep link', async (tab) => {
    const load = tab === 'popular' ? getPopularMovies : tab === 'upcoming' ? getUpcomingMovies : searchMovies;
    load.mockImplementation((...args) => {
        const page = tab === 'search' ? args[1] : args[0];
        return Promise.resolve(feed('Movie from page ' + page, page, 5));
    });
    open('/movies?tab=' + tab + '&page=4' + (tab === 'search' ? '&q=Titanic' : ''));
    await screen.findByRole('heading', { name: 'Movie from page 4' });
    expect(screen.getByRole('heading', { name: 'Movie from page 1' })).toBeVisible();
    expect(load).toHaveBeenCalledTimes(4);
    expect(load).toHaveBeenLastCalledWith(...(tab === 'search' ? ['Titanic', 4] : [4]));
});
