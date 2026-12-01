import { StrictMode, useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import App from '../../src/App';
import ToastProvider from '../../src/components/ui/ToastProvider';
import WelcomeToast from '../../src/components/ui/WelcomeToast';
import { AuthContext } from '../../src/context/AuthContext';
import { getMyMovieNightInvitations } from '../../src/services/movieNights';
import { searchMovies } from '../../src/services/movies';

vi.mock('../../src/services/movies', async (importOriginal) => ({
    ...await importOriginal(),
    searchMovies: vi.fn(),
}));
vi.mock('../../src/services/movieNights', async (importOriginal) => ({
    ...await importOriginal(),
    getMyMovieNightInvitations: vi.fn(),
}));

const demoUser = { id: '42', name: 'Rana G.', can_access_admin: true };

function Session({ signedIn, path = '/missing' }) {
    const [user, setUser] = useState(signedIn ? demoUser : null);
    return (
        <AuthContext.Provider value={{
            user,
            isAuthenticated: !!user,
            loading: false,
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
    expect(await screen.findByRole('heading', { name: 'Results for "Arrival"' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Arrival', 1);

    submitShellSearch('Dune & Part Two');
    expect(await screen.findByRole('heading', { name: 'Results for "Dune & Part Two"' })).toBeVisible();
    expect(searchMovies).toHaveBeenLastCalledWith('Dune & Part Two', 1);
});

it('returns a guest to the submitted search after sign-in', async () => {
    render(<Session />);
    submitShellSearch('Arrival');
    await screen.findByRole('heading', { name: 'Welcome back' });
    const login = screen.getByRole('main');
    expect(searchMovies).not.toHaveBeenCalled();
    fireEvent.change(within(login).getByLabelText(/email/i), { target: { value: 'rana@example.com' } });
    fireEvent.change(within(login).getByLabelText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(within(login).getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Results for "Arrival"' })).toBeVisible();
    expect(searchMovies).toHaveBeenCalledExactlyOnceWith('Arrival', 1);
    expect(screen.getByText('Welcome back, Rana G.!')).toBeVisible();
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
    const admin = screen.getByRole('link', { name: 'Admin' });
    expect(admin).toHaveAttribute('href', '/admin/dashboard');
    admin.focus();
    fireEvent.keyDown(admin, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
});
