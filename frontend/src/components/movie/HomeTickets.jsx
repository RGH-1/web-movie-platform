import { useContext, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { LuTicket } from 'react-icons/lu';
import { ToastContext } from '../../context/ToastContext';
import { respondToInvitation } from '../../services/movieNights';
import { completionFromError } from '../../utils/profileCompletion';
import { formatMovieNightStart } from '../../utils/movieNights';
import ErrorState from '../ui/ErrorState';
import Skeleton from '../ui/Skeleton';
import Stub from '../ui/Stub';
import { movieDetailPath } from './movieDetailPath';

function InvitationStub({ invitation }) {
    const night = invitation.movie_night_preview;
    const toast = useContext(ToastContext);
    const notifyShell = useOutletContext();
    const [status, setStatus] = useState('pending');
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const busy = useRef(false);

    async function respond(next) {
        if (busy.current) return;
        busy.current = true;
        setStatus(next);
        setSaving(true);
        setError('');
        try {
            await respondToInvitation(invitation.id, next);
            notifyShell?.();
            toast?.({ message: next === 'accepted' ? 'Invitation accepted.' : 'Invitation declined.' });
        } catch {
            setStatus('pending');
            setError('Could not respond to this invitation. Try again.');
            toast?.({ tone: 'error', message: 'Could not respond to this invitation.' });
        } finally {
            busy.current = false;
            setSaving(false);
        }
    }

    const actions = status === 'pending' ? (
        <>
            <button type="button" className="btn mp-stub__button" onClick={() => respond('accepted')}>Accept</button>
            <button type="button" className="btn mp-stub__button" onClick={() => respond('declined')}>Decline</button>
        </>
    ) : status === 'accepted' && !saving ? (
        <Link className="btn mp-stub__button" to={'/movie-nights/' + night.id}>Open night</Link>
    ) : null;
    return (
        <Stub title={night.title} tone={status === 'accepted' ? 'sea' : 'rose'} date={night.starts_at}
            timeZone={night.timezone} entityId={invitation.id} actions={actions} responding={saving || status !== 'pending'}>
            <p>{status === 'accepted' ? 'Accepted' : status === 'declined' ? 'Declined' : 'Invited by ' + night.organizer.name}</p>
            <p>{formatMovieNightStart(night)}{night.location && ' · ' + night.location}</p>
            {error && <p role="alert">{error}</p>}
        </Stub>
    );
}

export default function HomeTickets({ member, invitations, nights, watched }) {
    const heading = (
        <header className="mp-home-section-head">
            <h2 id="home-tickets-title">Your tickets</h2>
            {member && <Link to="/movie-nights">Movie Nights</Link>}
        </header>
    );
    const [now] = useState(Date.now);
    if (!member) {
        return (
            <section aria-labelledby="home-tickets-title">
                {heading}
                <Stub title="Your tickets live here" block={<LuTicket aria-hidden="true" />} actions={
                    <>
                        <Link className="btn btn-primary" to="/login">Sign in</Link>
                        <Link className="btn mp-stub__button" to="/register">Create account</Link>
                    </>
                }>
                    <p>Movie nights, invitations and everything you watch.</p>
                </Stub>
            </section>
        );
    }
    const pending = invitations.data?.data.filter(({ status, movie_night_preview }) =>
        status === 'pending' && movie_night_preview).slice(0, 2) ?? [];
    const next = nights.data?.data.filter(({ starts_at, status }) =>
        Date.parse(starts_at) > now && ['scheduled', 'finalized'].includes(status)).at(-1);
    const recent = watched.data?.data[0];
    const recentMovie = recent?.movie;
    const recentPath = recentMovie && movieDetailPath({ ...recentMovie, local_movie_id: recent.movie_id });
    const loading = invitations.loading || nights.loading || watched.loading;
    const errors = [
        ['invitations', invitations], ['movie nights', nights], ['watched history', watched],
    ].filter(([, source]) => source.error && !completionFromError(source.error));

    return (
        <section aria-labelledby="home-tickets-title">
            {heading}
            <div className="mp-home-tickets">
                {pending.map((invitation) => <InvitationStub key={invitation.id} invitation={invitation} />)}
                {next && (
                    <Stub title={next.title} tone="rose" date={next.starts_at} timeZone={next.timezone}
                        entityId={next.id} actions={<Link className="btn mp-stub__button" to={'/movie-nights/' + next.id}>Open night</Link>}>
                        <p>{next.viewer_role === 'organizer' ? 'You’re hosting' : 'Next movie night'}</p>
                        <p>{formatMovieNightStart(next)}{next.location && ' · ' + next.location}</p>
                    </Stub>
                )}
                {recentMovie && (
                    <Stub title={recentMovie.title} tone="sea" date={recent.watched_at} entityId={recent.movie_id}
                        actions={recentPath && <Link className="btn mp-stub__button" to={recentPath}>See details</Link>}>
                        <p>Last watched</p>
                    </Stub>
                )}
                {loading && <Skeleton label="Loading tickets…" />}
                {!loading && !errors.length && !pending.length && !next && !recentMovie && (
                    <Stub title="No tickets yet" block={<LuTicket aria-hidden="true" />}>
                        <p>Plan a movie night or mark a film as watched.</p>
                    </Stub>
                )}
            </div>
            {errors.map(([label, source]) => <ErrorState key={label} message={'Could not load ' + label + '.'}
                onRetry={source.retry} retryAt={source.retryAt} retryLabel={'Retry ' + label} />)}
        </section>
    );
}
