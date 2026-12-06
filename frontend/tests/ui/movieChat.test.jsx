import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import MovieChatPage from '../../src/pages/MovieChatPage';
import { useAuth } from '../../src/hooks/useAuth';
import { sendMovieChat } from '../../src/services/movieChat';

vi.mock('../../src/hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('../../src/services/movieChat', () => ({ sendMovieChat: vi.fn() }));
afterEach(() => {
    cleanup();
    window.sessionStorage.clear();
    vi.resetAllMocks();
});

const context = { filters: { genre_id: 35, max_runtime: 99 }, picks: [{ tmdb_id: 23, title: 'Movie Pick', release_date: '2022-01-01' }] };
const picks = [{ tmdb_id: 23, title: 'Movie Pick', release_date: '2022-01-01' }];

function MovieDetails() {
    const navigate = useNavigate();
    return <button onClick={() => navigate(-1)}>Back to chat</button>;
}

function open(userId = 42) {
    useAuth.mockReturnValue({ user: { id: userId } });
    return render(
        <MemoryRouter initialEntries={['/ai-chat']}>
            <Routes>
                <Route path="/ai-chat" element={<MovieChatPage />} />
                <Route path="/movies/:id" element={<MovieDetails />} />
            </Routes>
        </MemoryRouter>,
    );
}

it('shows movie links, sends the previous turn context, and clears it with New chat', async () => {
    sendMovieChat.mockResolvedValueOnce({
        reply: 'Here is a match.',
        context,
        movies: picks,
    }).mockResolvedValue({ reply: 'Here are newer picks.', context, movies: [] });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Find me a comedy under 100 minutes' }));
    expect(await screen.findByRole('link', { name: 'View details for Movie Pick' })).toHaveAttribute('href', '/movies/23');
    const input = screen.getByRole('textbox', { name: 'Message' });
    fireEvent.change(input, { target: { value: 'Something newer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText('Here are newer picks.')).toBeInTheDocument();
    expect(sendMovieChat).toHaveBeenNthCalledWith(2, 'Something newer', context, { signal: expect.any(AbortSignal) });

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    expect(screen.queryByText('Here is a match.')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show me a recent sci-fi movie' }));
    expect(sendMovieChat).toHaveBeenNthCalledWith(3, 'Show me a recent sci-fi movie', { filters: {}, picks: [] }, { signal: expect.any(AbortSignal) });
    await screen.findByText('Here are newer picks.');
});

it('restores movie picks and follow-up context after going back and refreshing', async () => {
    sendMovieChat.mockResolvedValueOnce({ reply: 'Here is a match.', context, movies: picks })
        .mockResolvedValueOnce({ reply: 'Here are newer picks.', context, movies: [] });
    const view = open();
    fireEvent.click(screen.getByRole('button', { name: 'Find me a comedy under 100 minutes' }));
    fireEvent.click(await screen.findByRole('link', { name: 'View details for Movie Pick' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to chat' }));
    expect(await screen.findByRole('link', { name: 'View details for Movie Pick' })).toBeInTheDocument();

    view.unmount();
    const refreshed = open();
    expect(screen.getByText('Here is a match.')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), { target: { value: 'Something newer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText('Here are newer picks.')).toBeInTheDocument();
    expect(sendMovieChat).toHaveBeenNthCalledWith(2, 'Something newer', context, { signal: expect.any(AbortSignal) });

    fireEvent.click(screen.getByRole('button', { name: 'New chat' }));
    refreshed.unmount();
    open();
    expect(screen.queryByText('Here is a match.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find me a comedy under 100 minutes' })).toBeInTheDocument();
});

it('keeps saved chats separate by account in the same tab', async () => {
    sendMovieChat.mockResolvedValueOnce({ reply: 'Here is a match.', context, movies: picks });
    const first = open();
    fireEvent.click(screen.getByRole('button', { name: 'Find me a comedy under 100 minutes' }));
    await screen.findByText('Here is a match.');
    first.unmount();

    open(43);
    expect(screen.queryByText('Here is a match.')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find me a comedy under 100 minutes' })).toBeInTheDocument();
});

it('keeps an unsent message when the provider reaches its limit', async () => {
    sendMovieChat.mockRejectedValue({ response: { status: 429 } });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Find a highly rated mystery' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Movie chat is busy');
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('Find a highly rated mystery');
    expect(screen.getByRole('button', { name: 'Send message' })).toBeEnabled();
});

it('explains a catalog timeout and preserves the draft', async () => {
    sendMovieChat.mockRejectedValue({ response: { status: 503, data: { code: 'MOVIE_CHAT_CATALOG_TIMEOUT' } } });
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Find a highly rated mystery' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The movie catalog took too long to respond');
    expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue('Find a highly rated mystery');
});
