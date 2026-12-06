import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { LuArrowUp, LuPlus, LuSparkles } from 'react-icons/lu';
import PosterCard from '../components/movie/PosterCard';
import InlineNotice from '../components/ui/InlineNotice';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { useAuth } from '../hooks/useAuth';
import { sendMovieChat } from '../services/movieChat';
import { completionFromError } from '../utils/profileCompletion';
import '../styles/components/movie-chat.css';

const starterPrompts = [
    'Find me a comedy under 100 minutes',
    'Show me a recent sci-fi movie',
    'Find a highly rated mystery',
];

const emptyContext = { filters: {}, picks: [] };

function restoreTurns(storageKey) {
    if (!storageKey) return [];

    try {
        const saved = JSON.parse(window.sessionStorage.getItem(storageKey));
        return Array.isArray(saved) && saved.every(turn => typeof turn?.message === 'string'
            && typeof turn.response?.reply === 'string'
            && Array.isArray(turn.response.movies)) ? saved : [];
    } catch {
        return [];
    }
}

export default function MovieChatPage() {
    const { user } = useAuth();
    const storageKey = user?.id == null ? null : `bingeit:movie-chat:${user.id}`;

    return <MovieChat key={storageKey} storageKey={storageKey} />;
}

function MovieChat({ storageKey }) {
    const location = useLocation();
    const [turns, setTurns] = useState(() => restoreTurns(storageKey));
    const [draft, setDraft] = useState('');
    const [pending, setPending] = useState('');
    const [error, setError] = useState(null);
    const request = useRef(null);
    const input = useRef(null);
    const log = useRef(null);

    useEffect(() => () => request.current?.abort(), []);

    useEffect(() => {
        if (!storageKey) return;

        try {
            if (turns.length) window.sessionStorage.setItem(storageKey, JSON.stringify(turns));
            else window.sessionStorage.removeItem(storageKey);
        } catch {
            // Chat can continue in memory when browser storage is unavailable.
        }
    }, [storageKey, turns]);

    useEffect(() => {
        if ((pending || turns.length) && log.current) log.current.scrollTop = log.current.scrollHeight;
    }, [pending, turns.length]);

    function reset() {
        request.current?.abort();
        request.current = null;
        setPending('');
        setDraft('');
        setTurns([]);
        setError(null);
        input.current?.focus();
    }

    async function send(text) {
        const message = text.trim();
        if (!message || request.current) return;

        const controller = new AbortController();
        request.current = controller;
        setPending(message);
        setDraft(message);
        setError(null);

        try {
            const context = turns.at(-1)?.response.context ?? emptyContext;
            const response = await sendMovieChat(message, context, { signal: controller.signal });
            if (!controller.signal.aborted) {
                setTurns(current => [...current, { message, response }]);
                setDraft('');
            }
        } catch (failure) {
            if (!controller.signal.aborted) setError(failure);
        } finally {
            if (request.current === controller) {
                request.current = null;
                setPending('');
            }
        }
    }

    const status = error?.response?.status;
    if (status === 401) return <Navigate to="/login" replace state={{ from: location }} />;

    const completion = error ? completionFromError(error) : null;
    const errorMessage = error?.response?.data?.code === 'MOVIE_CHAT_CATALOG_TIMEOUT'
        ? 'The movie catalog took too long to respond. Your message is still here. Try sending it again in a moment.'
        : status === 429
            ? 'Movie chat is busy. Give it a moment, then send your message again.'
            : 'I couldn’t get a reply. Try sending again or browse movies.';

    return (
        <main className="mp-shell__wrap mp-chat">
            <header className="mp-chat__hero">
                <div>
                    <p className="mp-chat__label"><LuSparkles aria-hidden="true" /> AI Movie Chat</p>
                    <h1>What are you in the mood for?</h1>
                    <p>Describe your kind of movie, then narrow it down together.</p>
                </div>
                <button type="button" className="mp-chat__reset" onClick={reset} disabled={!turns.length && !pending && !draft}>
                    <LuPlus aria-hidden="true" /> New chat
                </button>
            </header>

            <section className="mp-chat__panel" aria-label="Movie conversation">
                <div ref={log} className="mp-chat__log" role="log" aria-label="Chat messages">
                    {!turns.length && !pending && (
                        <div className="mp-chat__welcome">
                            <p className="mp-chat__bubble">Tell me a genre, a runtime, or how recent you want your picks to be.</p>
                            <div className="mp-chat__starters">
                                {starterPrompts.map(prompt => (
                                    <button key={prompt} type="button" onClick={() => send(prompt)}>{prompt}</button>
                                ))}
                            </div>
                        </div>
                    )}
                    {turns.map(({ message, response }, index) => (
                        <div className="mp-chat__turn" key={index}>
                            <p className="mp-chat__bubble mp-chat__bubble--user"><span className="visually-hidden">You: </span>{message}</p>
                            <div className="mp-chat__response">
                                <p className="mp-chat__bubble"><span className="visually-hidden">AI Movie Chat: </span>{response.reply}</p>
                                {response.movies.length > 0 && (
                                    <ul className="mp-chat__picks" aria-label="Movie picks">
                                        {response.movies.map(movie => (
                                            <li key={movie.tmdb_id}><PosterCard movie={movie} /></li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    ))}
                    {pending && (
                        <div className="mp-chat__turn">
                            <p className="mp-chat__bubble mp-chat__bubble--user"><span className="visually-hidden">You: </span>{pending}</p>
                            <p className="mp-chat__bubble mp-chat__thinking">Thinking<span aria-hidden="true">…</span></p>
                        </div>
                    )}
                </div>

                <div className="mp-chat__composer">
                    {completion ? <ProfileCompletionNotice completion={completion} /> : error && (
                        <InlineNotice tone="danger">
                            {errorMessage}
                            {' '}<Link to="/movies">Open Discover</Link>
                        </InlineNotice>
                    )}
                    <form onSubmit={event => { event.preventDefault(); send(draft); }}>
                        <label className="visually-hidden" htmlFor="movie-chat-message">Message</label>
                        <input
                            id="movie-chat-message"
                            ref={input}
                            value={draft}
                            onChange={event => setDraft(event.target.value)}
                            placeholder={turns.length ? 'Ask a follow-up…' : 'Ask for movie picks…'}
                            maxLength={600}
                            autoComplete="off"
                            readOnly={Boolean(pending)}
                        />
                        <button type="submit" className="mp-chat__send" disabled={Boolean(pending) || !draft.trim()}>
                            <LuArrowUp aria-hidden="true" /><span className="visually-hidden">Send message</span>
                        </button>
                    </form>
                    <p className="mp-chat__privacy">Messages are sent to Gemini. Keep personal details out of chat.</p>
                </div>
            </section>
        </main>
    );
}
