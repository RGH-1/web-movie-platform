import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    LuCalendarDays,
    LuChevronDown,
    LuClapperboard,
    LuCompass,
    LuHouse,
    LuSearch,
    LuSparkles,
    LuUser,
    LuX,
} from 'react-icons/lu';
import { useAuth } from '../hooks/useAuth';
import Skeleton from '../components/ui/Skeleton';
import { useBrowseGate } from '../context/BrowseGateContext';
import { browseSearchDestination } from '../components/movie/browseDestination';
import { getMyMovieNightInvitations } from '../services/movieNights';

const primaryLinks = [
    { to: '/', label: 'Home', icon: LuHouse, end: true },
    { to: '/movies', label: 'Discover', icon: LuCompass },
    { to: '/my-movies', label: 'My Movies', icon: LuClapperboard },
    { to: '/my-lists', label: 'Lists' },
    { to: '/movie-nights', label: 'Movie Nights', icon: LuCalendarDays },
    { to: '/feed', label: 'Following' },
];

const mobileLinks = [primaryLinks[0], primaryLinks[1], primaryLinks[2], primaryLinks[4]];
const countFormat = new Intl.NumberFormat();

function InvitationBadge({ count }) {
    if (!count) return null;

    return (
        <span className="mp-shell__badge">
            <span aria-hidden="true">{countFormat.format(count)}</span>
            <span className="visually-hidden">, {countFormat.format(count)} pending {count === 1 ? 'invitation' : 'invitations'}</span>
        </span>
    );
}

function usePendingInvitations(userId, pathname, refresh) {
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (userId == null) return;

        const controller = new AbortController();
        async function loadCount() {
            try {
                const first = await getMyMovieNightInvitations(1, { signal: controller.signal });
                let count = first.data.filter(({ status }) => status === 'pending').length;

                for (let page = 2; page <= first.meta?.last_page && !controller.signal.aborted; page += 1) {
                    const response = await getMyMovieNightInvitations(page, { signal: controller.signal });
                    count += response.data.filter(({ status }) => status === 'pending').length;
                }

                if (!controller.signal.aborted) setResult({ userId, count });
            } catch {
                if (!controller.signal.aborted) setResult({ userId, count: 0 });
            }
        }

        loadCount();
        return () => controller.abort();
    }, [userId, pathname, refresh]);

    return result?.userId === userId ? result?.count ?? 0 : 0;
}

function ShellSearch() {
    const gate = useBrowseGate();
    const [expanded, setExpanded] = useState(false);
    const navigate = useNavigate();
    const input = useRef(null);
    const toggle = useRef(null);

    useEffect(() => {
        if (expanded) input.current?.focus();
    }, [expanded]);

    function closeSearch() {
        setExpanded(false);
        toggle.current?.focus();
    }

    function submit(event) {
        event.preventDefault();
        const q = input.current.value.trim();
        if (!q || q.length > 200) return;

        const destination = browseSearchDestination(q);
        const trigger = event.nativeEvent.submitter ?? input.current;
        if (gate?.requestSignIn(destination, 'Sign in to search for movies.', trigger)) return;

        if (expanded) closeSearch();
        navigate(destination);
    }

    return (
        <>
            <button
                ref={toggle}
                type="button"
                className="mp-shell__icon-button mp-shell__search-toggle"
                aria-label={expanded ? 'Close search' : 'Search titles'}
                title={expanded ? 'Close search' : 'Search titles'}
                aria-expanded={expanded}
                aria-controls="shell-search"
                onClick={() => expanded ? closeSearch() : setExpanded(true)}
            >
                {expanded ? <LuX aria-hidden="true" /> : <LuSearch aria-hidden="true" />}
            </button>
            <form
                id="shell-search"
                className="mp-shell__search"
                role="search"
                aria-label="Site search"
                data-expanded={expanded}
                onSubmit={submit}
                onKeyDown={(event) => {
                    if (event.key === 'Escape' && expanded) closeSearch();
                }}
            >
                <button className="mp-shell__search-submit" type="submit" aria-label="Submit title search" title="Submit title search">
                    <LuSearch aria-hidden="true" />
                </button>
                <label htmlFor="shell-query" className="visually-hidden">Search titles</label>
                <input
                    ref={input}
                    id="shell-query"
                    name="q"
                    type="search"
                    placeholder="Search titles…"
                    autoComplete="off"
                    maxLength={200}
                    required
                />
            </form>
        </>
    );
}

function AccountMenu({ user, signOut }) {
    const [signingOut, setSigningOut] = useState(false);
    const [error, setError] = useState('');
    const [open, setOpen] = useState(false);
    const menu = useRef(null);
    const trigger = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        if (!open) return;
        const closeOutside = (event) => {
            if (!menu.current?.contains(event.target)) setOpen(false);
        };
        document.addEventListener('pointerdown', closeOutside);
        document.addEventListener('focusin', closeOutside);
        return () => {
            document.removeEventListener('pointerdown', closeOutside);
            document.removeEventListener('focusin', closeOutside);
        };
    }, [open]);

    async function handleSignOut() {
        setSigningOut(true);
        setError('');
        try {
            await signOut();
            navigate('/', { replace: true });
        } catch {
            setError('Couldn’t sign out. Try again.');
        } finally {
            setSigningOut(false);
        }
    }

    const initials = (user?.name ?? '').trim().split(/\s+/).slice(0, 2)
        .map((name) => Array.from(name)[0]?.toLocaleUpperCase()).join('');
    const color = Number(String(user?.id ?? '0').slice(-1)) % 5;
    const links = [
        ['/profile', 'My profile'],
        ['/recommendations', 'Recommendations'],
        ['/cinemas/nearby', 'Nearby cinemas'],
        ['/lists/public', 'Public movie lists'],
        ['/account/password', 'Password & security'],
    ];
    if (user?.can_access_admin === true) links.push(['/admin/dashboard', 'Admin']);

    return (
        <div
            ref={menu}
            className="mp-shell__account"
            onKeyDown={(event) => {
                if (event.key === 'Escape' && open) {
                    event.preventDefault();
                    setOpen(false);
                    trigger.current?.focus();
                }
            }}
        >
            <button
                ref={trigger}
                className="mp-shell__account-button"
                type="button"
                aria-label="Account menu"
                title="Account menu"
                aria-expanded={open}
                aria-controls="shell-account-menu"
                onClick={() => setOpen((value) => !value)}
            >
                <span className="mp-shell__avatar" data-roll={color} aria-hidden="true">
                    {initials || <LuUser />}
                </span>
                <LuChevronDown aria-hidden="true" className="mp-shell__account-chevron" />
            </button>
            <div id="shell-account-menu" className="mp-shell__account-menu" hidden={!open}>
                {links.map(([to, label]) => <Link key={to} to={to} onClick={() => setOpen(false)}>{label}</Link>)}
                <Link className="mp-shell__menu-extra" to="/my-lists" onClick={() => setOpen(false)}>Lists</Link>
                <Link className="mp-shell__menu-extra" to="/feed" onClick={() => setOpen(false)}>Following</Link>
                <button type="button" disabled={signingOut} onClick={handleSignOut}>
                    {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
                {error && <p className="mp-shell__account-error" role="alert">{error}</p>}
            </div>
        </div>
    );
}

function ShellFooter() {
    return (
        <footer className="mp-shell__footer" aria-label="About the project">
            <div className="mp-shell__wrap mp-shell__credits">
                <a href="https://www.themoviedb.org">
                    <img src={import.meta.env.BASE_URL + 'tmdb-logo.svg'} width="80" height="10" alt="TMDB" loading="lazy" />
                </a>
                <span>This product uses the TMDB API but is not endorsed or certified by TMDB.</span>
                <a href="https://open-meteo.com">Weather by Open-Meteo</a>
            </div>
        </footer>
    );
}

export default function AppShell() {
    const { user, isAuthenticated, loading, signOut } = useAuth();
    const location = useLocation();
    const [inviteRevision, setInviteRevision] = useState(0);
    const refreshInvitations = useCallback(() => setInviteRevision((value) => value + 1), []);
    const count = usePendingInvitations(isAuthenticated ? user?.id : null, location.pathname, inviteRevision);
    const desktopLinks = isAuthenticated ? primaryLinks : primaryLinks.slice(0, 2);
    const tabs = isAuthenticated
        ? [...mobileLinks, { to: '/profile', label: 'You', icon: LuUser }]
        : mobileLinks.slice(0, 2);

    if (/^[/]movie-nights[/][^/]+[/]watch-room[/]?$/.test(location.pathname)) {
        return (
            <div className="mp-room-shell" data-bs-theme="dark" id="main-content">
                <Suspense fallback={<Skeleton label="Loading watch room…" />}>
                    <Outlet context={refreshInvitations} />
                </Suspense>
            </div>
        );
    }

    return (
        <div className="mp-shell">
            <a className="mp-shell__skip" href="#main-content">Skip to content</a>
            <header className="mp-shell__header">
                <div className="mp-shell__wrap mp-shell__bar">
                    <Link className="mp-shell__wordmark" to="/">Binge<span>It.</span></Link>
                    <nav className="mp-shell__nav" aria-label="Main">
                        {desktopLinks.map(({ to, label, end }) => (
                            <NavLink
                                key={to}
                                to={to}
                                end={end}
                                className={to === '/my-lists' && location.pathname.startsWith('/lists/') ? 'mp-shell__section-active' : undefined}
                            >
                                {label}
                                {to === '/movie-nights' && <InvitationBadge count={count} />}
                            </NavLink>
                        ))}
                    </nav>
                    <ShellSearch key={location.pathname} />
                    {isAuthenticated ? (
                        <div className="mp-shell__member-actions">
                            <NavLink className="mp-shell__chat-link" to="/ai-chat">
                                <LuSparkles aria-hidden="true" /> AI Chat
                            </NavLink>
                            <AccountMenu key={location.key} user={user} signOut={signOut} />
                        </div>
                    ) : !loading && (
                        <div className="mp-shell__guest">
                            <Link className="mp-shell__guest-signin" to="/login">Sign in</Link>
                            <Link className="mp-shell__register" to="/register">Create account</Link>
                        </div>
                    )}
                </div>
            </header>
            <div className="mp-shell__content" id="main-content" tabIndex={-1}>
                <Suspense fallback={
                    <main className="mp-shell__wrap mp-shell__loading">
                        <Skeleton />
                    </main>
                }>
                    <Outlet context={refreshInvitations} />
                </Suspense>
            </div>
            <ShellFooter />
            <nav className="mp-shell__tabs" aria-label="Mobile">
                {tabs.map(({ to, label, icon: Icon, end }) => (
                    <NavLink key={to} to={to} end={end}>
                        <Icon aria-hidden="true" />
                        <span>{label}</span>
                        {to === '/movie-nights' && <InvitationBadge count={count} />}
                    </NavLink>
                ))}
            </nav>
        </div>
    );
}
