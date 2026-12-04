import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MovieDiscovery from '../../src/pages/MovieDiscovery';
import {
    discoverMovies, getMovieGenres, getPopularMovies, getUpcomingMovies, searchMovies,
} from '../../src/services/movies';

vi.mock('../../src/services/movies', () => ({
    discoverMovies: vi.fn(), getMovieGenres: vi.fn(), searchMovies: vi.fn(),
    getPopularMovies: vi.fn(), getUpcomingMovies: vi.fn(),
}));

const defaults = { genre_id: '', year: '', min_rating: '', sort_by: 'popularity_desc' };
const result = (title = 'Titanic', page = 1) => ({
    data: [{ tmdb_id: 596 + page, title, release_date: '1997-12-19' }],
    meta: { page, total_pages: 3, total_results: 45 },
});

function CurrentUrl() {
    const { search } = useLocation();
    return <output aria-label="Current filters">{search}</output>;
}

function show(path = '/movies?tab=browse') {
    return render(<MemoryRouter initialEntries={[path]}><MovieDiscovery /><CurrentUrl /></MemoryRouter>);
}
const ready = () => screen.findByRole('heading', { name: 'Titanic' });
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const choose = (name) => fireEvent.click(screen.getByRole('tab', { name }));
const applied = () => screen.getByLabelText('Applied filters');
const clear = () => fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
const loadMore = () => fireEvent.click(screen.getByRole('button', { name: 'Load more' }));

beforeEach(() => {
    vi.resetAllMocks();
    getMovieGenres.mockResolvedValue([{ id: 987, name: 'Provider genre' }]);
    discoverMovies.mockImplementation((filters, page) => Promise.resolve(
        result(page === 1 ? 'Titanic' : 'Filtered page ' + page, page),
    ));
    getPopularMovies.mockResolvedValue(result('Popular film'));
    getUpcomingMovies.mockResolvedValue(result('Upcoming film'));
    searchMovies.mockResolvedValue(result('Title result'));
});

describe('filtered movie discovery', () => {
    it('keeps title search available alongside filtered browsing', async () => {
        show('/movies');
        expect(screen.getByRole('searchbox', { name: 'Movie title' })).toBeVisible();
        choose('Browse by filters');
        await ready();
        expect(screen.getByRole('searchbox', { name: 'Movie title' })).toBeVisible();
        expect(screen.getByRole('tab', { name: 'Browse by filters' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.queryByRole('tab', { name: 'Search results' })).not.toBeInTheDocument();
    });

    it('loads default movies and builds the genre selector from Laravel', async () => {
        show();
        await ready();
        expect(discoverMovies).toHaveBeenCalledWith(defaults, 1);
        expect(await screen.findByRole('option', { name: 'Provider genre' })).toHaveValue('987');
        expect(screen.getByRole('link', { name: 'View details for Titanic' })).toHaveAttribute('href', '/movies/597');
    });

    it('combines debounced filters, appends results with those filters, and resets depth on change', async () => {
        show();
        await ready();
        await screen.findByRole('option', { name: 'Provider genre' });
        change('Genre', '987');
        change('Release year', '2024');
        change('Minimum TMDB score', '7');
        change('Sort by', 'rating_desc');
        expect(discoverMovies).toHaveBeenCalledTimes(1);
        const selection = { genre_id: '987', year: '2024', min_rating: '7', sort_by: 'rating_desc' };
        await waitFor(() => expect(discoverMovies).toHaveBeenLastCalledWith(selection, 1));
        await ready();
        expect(discoverMovies).toHaveBeenCalledTimes(2);
        loadMore();
        await screen.findByRole('heading', { name: 'Filtered page 2' });
        expect(discoverMovies).toHaveBeenLastCalledWith(selection, 2);
        expect(screen.getByLabelText('Current filters')).toHaveTextContent('page=2');
        change('Release year', '2020');
        await waitFor(() => expect(discoverMovies).toHaveBeenLastCalledWith({ ...selection, year: '2020' }, 1));
        expect(screen.getByLabelText('Current filters')).not.toHaveTextContent('page=2');
    });

    it('offers all six sorts and shows empty results successfully', async () => {
        discoverMovies.mockResolvedValue({ data: [], meta: { page: 1, total_pages: 0, total_results: 0 } });
        show();
        expect(await screen.findByText('No movies match your filters.')).toBeInTheDocument();
        expect([...screen.getByLabelText('Sort by').options].map((option) => option.value)).toEqual([
            'popularity_desc', 'popularity_asc', 'rating_desc', 'rating_asc', 'release_date_desc', 'release_date_asc',
        ]);
        expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    });

    it('keeps other filters available when genres fail and retries the list', async () => {
        getMovieGenres.mockRejectedValueOnce(new Error('unavailable'));
        show();
        await ready();
        expect(await screen.findByText(/Genres are temporarily unavailable/)).toBeInTheDocument();
        expect(screen.getByLabelText('Genre')).toBeDisabled();
        expect(screen.getByLabelText('Release year')).toBeEnabled();
        fireEvent.click(screen.getByRole('button', { name: 'Retry genres' }));
        expect(await screen.findByRole('option', { name: 'Provider genre' })).toBeInTheDocument();
    });

    it('shows backend validation errors and supports retry after a provider failure', async () => {
        discoverMovies.mockRejectedValueOnce({ response: { status: 422, data: { errors: { year: ['Unsupported release year.'] } } } });
        show();
        expect(await screen.findByText('Unsupported release year.')).toBeInTheDocument();
        discoverMovies.mockRejectedValueOnce({ response: { status: 503 } });
        fireEvent.click(screen.getByRole('button', { name: 'Retry discovery' }));
        expect(await screen.findByText(/Movie discovery is busy/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry discovery' }));
        await ready();
        expect(screen.queryByText(/Movie discovery is busy/)).not.toBeInTheDocument();
    });
});

it.each([
    ['Genre', '987', 'genre_id', 'Provider genre'],
    ['Release year', '2024', 'year', '2024'],
    ['Minimum TMDB score', '8', 'min_rating', 'TMDB 8+'],
])('applies %s independently after the debounce and exposes a removable filter', async (label, value, key, chip) => {
    show();
    await ready();
    await screen.findByRole('option', { name: 'Provider genre' });
    change(label, value);
    expect(discoverMovies).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(discoverMovies).toHaveBeenLastCalledWith({ ...defaults, [key]: value }, 1));
    const button = within(applied()).getByRole('button', { name: 'Remove ' + chip });
    expect(button).toBeVisible();
    fireEvent.click(button);
    expect(screen.getByLabelText('Current filters')).not.toHaveTextContent(key + '=');
    expect(screen.getByLabelText(label)).toHaveValue('');
});

it.each(['popularity_desc', 'popularity_asc', 'rating_desc', 'rating_asc', 'release_date_desc', 'release_date_asc'])(
    'sets sort %s and resets depth to one',
    async (sort) => {
        const initialSort = sort === 'popularity_desc' ? 'rating_desc' : 'popularity_desc';
        show('/movies?tab=browse&sort_by=' + initialSort + '&page=2');
        await screen.findByRole('heading', { name: 'Filtered page 2' });
        change('Sort by', sort);
        await waitFor(() => expect(discoverMovies).toHaveBeenLastCalledWith({ ...defaults, sort_by: sort }, 1));
        expect(screen.getByLabelText('Current filters')).not.toHaveTextContent('page=2');
    },
);

it.each(['1800', '2024.5', '9999'])('rejects invalid year %s before calling Laravel', async (year) => {
    show('/movies?tab=browse&year=' + year);
    expect(screen.getByLabelText('Release year')).toHaveAccessibleDescription(/^Choose a release year from 1874 to /);
    await act(async () => {});
    expect(discoverMovies).not.toHaveBeenCalled();
});

it.each(['-1', '10.1'])('rejects out-of-range TMDB rating %s', async (rating) => {
    show('/movies?tab=browse&min_rating=' + rating);
    expect(screen.getByLabelText('Minimum TMDB score')).toHaveAccessibleDescription(/Choose a TMDB score from 0 to 10/);
    await act(async () => {});
    expect(discoverMovies).not.toHaveBeenCalled();
});

it('groups exact years by decade, restores filtered depth and clears to defaults', async () => {
    show('/movies?tab=browse&min_rating=7.5&year=2024&page=2');
    await screen.findByRole('heading', { name: 'Filtered page 2' });
    expect(screen.getByLabelText('Minimum TMDB score')).toHaveAccessibleDescription('TMDB rating out of 10. Platform user ratings use 1–5.');
    expect(screen.getByLabelText('Minimum TMDB score')).toHaveValue('7.5');
    expect(within(screen.getByRole('group', { name: '2020s' })).getByRole('option', { name: '2024' })).toHaveValue('2024');
    expect(discoverMovies).toHaveBeenLastCalledWith({ ...defaults, min_rating: '7.5', year: '2024' }, 2);
    clear();
    await ready();
    expect(discoverMovies).toHaveBeenLastCalledWith(defaults, 1);
    expect(screen.getByLabelText('Minimum TMDB score')).toHaveValue('');
    expect(screen.getByLabelText('Current filters')).not.toHaveTextContent('page=2');
});

it('offers keyboard tab navigation and ignores filtered results after a tab switch', async () => {
    let finish;
    discoverMovies.mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
    show();
    await act(async () => {});
    const browse = screen.getByRole('tab', { name: 'Browse by filters' });
    browse.focus();
    fireEvent.keyDown(browse, { key: 'ArrowRight' });
    const popular = screen.getByRole('tab', { name: 'Popular' });
    expect(popular).toHaveFocus();
    fireEvent.click(popular);
    await screen.findByRole('heading', { name: 'Popular film' });
    await act(async () => finish(result()));
    expect(screen.queryByRole('heading', { name: 'Titanic' })).not.toBeInTheDocument();
    choose('Upcoming');
    await screen.findByRole('heading', { name: 'Upcoming film' });
    change('Movie title', 'Title');
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByRole('heading', { name: 'Title result' });
    expect(searchMovies).toHaveBeenCalledWith('Title', 1);
});
