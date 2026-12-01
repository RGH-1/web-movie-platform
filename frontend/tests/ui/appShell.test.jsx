import { StrictMode, useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import ToastProvider from '../../src/components/ui/ToastProvider';
import WelcomeToast from '../../src/components/ui/WelcomeToast';
import { AuthContext } from '../../src/context/AuthContext';
import { getMyMovieNightInvitations } from '../../src/services/movieNights';
import { getMovieDetails, getPopularMovies, getUpcomingMovies, searchMovies } from '../../src/services/movies';
import { getMyMovies, updateMovieStatus } from '../../src/services/movieStatus';
import { prepareReviewWrite, resolveMovieForReview } from '../../src/services/reviews';

vi.mock('../../src/services/movies', async (importOriginal) => ({
    ...await importOriginal(),
    searchMovies: vi.fn(),
    getPopularMovies: vi.fn(),
    getUpcomingMovies: vi.fn(),
    getMovieDetails: vi.fn(),
}));
vi.mock('../../src/services/movieStatus', async (importOriginal) => ({
    ...await importOriginal(), getMyMovies: vi.fn(), updateMovieStatus: vi.fn(),
}));
vi.mock('../../src/services/reviews', async (importOriginal) => ({
    ...await importOriginal(), prepareReviewWrite: vi.fn(), resolveMovieForReview: vi.fn(),
}));
vi.mock('../../src/services/movieNights', async (importOriginal) => ({
    ...await importOriginal(),
    getMyMovieNightInvitations: vi.fn(),
}));


vi.mock('../../src/components/ApiHealthCheck', () => ({ default: () => <p>Backend diagnostic fixture</p> }));
vi.mock('../../src/components/TmdbIntegrationTest', () => ({ default: () => <p>TMDB diagnostic fixture</p> }));

const demoUser = { id: '42', name: 'Rana G.', can_access_admin: true };

function Session({ signedIn, path = '/missing' }) {
    const [user, setUser] = useState(signedIn ? demoUser : null);
    return (
        <AuthContext.Provider value={{
            user,
            isAuthenticated: !!user,
            loading: false,
            signUp: async () => {
                setUser(demoUser);
                return demoUser;
            },
            signIn: async () => {
                setUser(demoUser);
                return demoUser;
            },
        }}>
            <MemoryRouter initialEntries={[path]}>
                <ToastProvider>
                    <WelcomeToast />
                    <App />
                </ToastProvider>
            </MemoryRouter>
        </AuthContext.Provider>
    );
}

beforeEach(() => {
    getMyMovieNightInvitations.mockResolvedValue({ data: [], meta: { last_page: 1 } });
    getPopularMovies.mockResolvedValue({
        data: [{ tmdb_id: 597, title: 'Titanic' }],
        meta: { page: 1, total_pages: 1, total_results: 1 },
    });
    getUpcomingMovies.mockResolvedValue({ data: [] });
    getMovieDetails.mockResolvedValue({ tmdb_id: 597, title: 'Titanic' });
    getMyMovies.mockResolvedValue({ data: [] });
    prepareReviewWrite.mockResolvedValue(undefined);
    resolveMovieForReview.mockResolvedValue('42');
    updateMovieStatus.mockResolvedValue({ in_watchlist: true });
    searchMovies.mockResolvedValue({
        data: [],
        meta: { page: 1, total_pages: 1, total_results: 0 },
    });
});

afterEach(() => {
    sessionStorage.clear();
    vi.resetAllMocks();
});

function submitShellSearch(value) {
    const search = within(screen.getByRole('search', { name: 'Site search' }));
    fireEvent.change(search.getByRole('searchbox', { name: 'Search titles' }), { target: { value } });
    fireEvent.click(search.getByRole('button', { name: 'Submit title search' }));
}

it('loads a shell search on Discover and submits a second query from the same page', async () => {
    render(<StrictMode><Session signedIn /></StrictMode>);
    submitShellSearch('  Arrival  ');
    expect(await screen.findByRole('heading', { name: 'Results for “Arrival”' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Arrival', 1);

    submitShellSearch('Dune & Part Two');
    expect(await screen.findByRole('heading', { name: 'Results for “Dune & Part Two”' })).toBeVisible();
    expect(searchMovies).toHaveBeenLastCalledWith('Dune & Part Two', 1);
});

it('returns a guest to the submitted search after sign-in', async () => {
    render(<Session />);
    submitShellSearch('Arrival');
    const gate = screen.getByRole('dialog', { name: 'Sign in to continue' });
    expect(gate).toHaveAccessibleDescription('Sign in to search for movies.');
    fireEvent.click(within(gate).getByRole('link', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'Welcome back' });
    const login = screen.getByRole('main');
    expect(searchMovies).not.toHaveBeenCalled();
    fireEvent.change(within(login).getByLabelText(/email/i), { target: { value: 'rana@example.com' } });
    fireEvent.change(within(login).getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(within(login).getByRole('button', { name: 'Log in' }));

    expect(await screen.findByText('Welcome back, Rana G.!')).toBeVisible();

    expect(await screen.findByRole('heading', { name: 'Results for “Arrival”' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Arrival', 1);
});

it('counts pending invitations and closes the account menu with Escape', async () => {
    getMyMovieNightInvitations
        .mockResolvedValueOnce({ data: [{ status: 'pending' }], meta: { last_page: 2 } })
        .mockResolvedValueOnce({ data: [{ status: 'accepted' }, { status: 'pending' }] });
    render(<Session signedIn />);
    const nav = within(screen.getByRole('navigation', { name: 'Main' }));
    expect(await nav.findByRole('link', { name: /Movie Nights.*2 pending invitations/ })).toBeVisible();

    const trigger = screen.getByRole('button', { name: 'Account menu' });
    fireEvent.click(trigger);
    expect(screen.getByRole('link', { name: 'Public movie lists' })).toHaveAttribute('href', '/lists/public');
    const admin = screen.getByRole('link', { name: 'Admin' });
    expect(admin).toHaveAttribute('href', '/admin/dashboard');
    admin.focus();
    fireEvent.keyDown(admin, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
});

it('allows public browsing and closes the title gate with Escape without leaving the grid', async () => {
    render(<Session path="/movies" />);
    const poster = await screen.findByRole('link', { name: 'View details for Titanic' });
    poster.focus();
    fireEvent.click(poster);

    const gate = screen.getByRole('dialog', { name: 'Sign in to continue' });
    expect(gate).toHaveAccessibleDescription('Sign in to see the full page for Titanic.');
    expect(within(gate).getByRole('link', { name: 'Sign in' })).toHaveFocus();
    fireEvent(gate, new Event('cancel', { cancelable: true }));
    expect(gate).not.toBeInTheDocument();
    expect(poster).toHaveFocus();
    expect(searchMovies).not.toHaveBeenCalled();
});

it('preserves the guest search through account creation', async () => {
    render(<Session />);
    submitShellSearch('Arrival');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Create account' }));
    const form = await screen.findByRole('button', { name: 'Create account' });
    const registration = within(form.closest('form'));
    fireEvent.change(registration.getByLabelText('Full name'), { target: { value: 'Rana G.' } });
    fireEvent.change(registration.getByLabelText(/email/i), { target: { value: 'rana@example.com' } });
    fireEvent.change(registration.getByLabelText(/^password$/i), { target: { value: 'GreatPassword42!' } });
    fireEvent.change(registration.getByLabelText(/confirm password/i), { target: { value: 'GreatPassword42!' } });
    fireEvent.click(form);

    expect(await screen.findByRole('heading', { name: 'Results for “Arrival”' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Arrival', 1);
});

it('restores a pending social search exactly once after the existing callback lands on Home', async () => {
    const guest = render(<Session />);
    submitShellSearch('Dune & Part Two');
    const provider = within(screen.getByRole('dialog')).getByRole('link', { name: 'Continue with Google' });
    expect(provider).toHaveAttribute('href', 'http://127.0.0.1:8000/auth/google/redirect');
    document.addEventListener('click', event => event.preventDefault(), { once: true });
    fireEvent.click(provider);
    guest.unmount();

    const callback = render(<StrictMode><Session signedIn path="/" /></StrictMode>);
    expect(await screen.findByRole('heading', { name: 'Results for “Dune & Part Two”' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Dune & Part Two', 1);
    callback.unmount();

    render(<Session signedIn path="/" />);
    expect(await screen.findByRole('heading', { name: 'Titanic', level: 1 })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledTimes(1);
});

it('keeps the backend and TMDB checks on the development diagnostics route', async () => {
    const home = render(<Session path="/" />);
    await screen.findByRole('heading', { name: 'Titanic', level: 1 });
    expect(screen.queryByText('Backend diagnostic fixture')).not.toBeInTheDocument();
    expect(screen.queryByText('TMDB diagnostic fixture')).not.toBeInTheDocument();
    home.unmount();

    render(<Session path="/dev/diagnostics" />);
    expect(await screen.findByRole('heading', { name: 'Development diagnostics' })).toBeVisible();
    expect(screen.getByText('Backend diagnostic fixture')).toBeVisible();
    expect(screen.getByText('TMDB diagnostic fixture')).toBeVisible();
});
it('returns a guest to Home and applies the selected watchlist action once after login', async () => {
    render(<Session path="/" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Add to watchlist' }));
    const gate = screen.getByRole('dialog', { name: 'Sign in to continue' });
    fireEvent.click(within(gate).getByRole('link', { name: 'Sign in' }));
    await screen.findByRole('heading', { name: 'Welcome back' });
    const login = within(screen.getByRole('main'));
    fireEvent.change(login.getByLabelText(/email/i), { target: { value: 'rana@example.com' } });
    fireEvent.change(login.getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(login.getByRole('button', { name: 'Log in' }));

    await waitFor(() => expect(updateMovieStatus).toHaveBeenCalledExactlyOnceWith('42', { in_watchlist: true }));
    expect(await screen.findByRole('button', { name: 'On watchlist' })).toBeVisible();
    expect(screen.getAllByText('Welcome back, Rana G.!')).toHaveLength(1);
    expect(screen.getByText('Added to your watchlist.')).toBeVisible();
});