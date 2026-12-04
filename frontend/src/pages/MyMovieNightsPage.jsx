import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SegmentedTabs from '../components/ui/SegmentedTabs';
import Sheet from '../components/ui/Sheet';
import Stub from '../components/ui/Stub';
import MovieNightWinnerPoster from '../components/MovieNightWinnerPoster';
import MovieNightError from '../components/MovieNightError';
import MovieNightForm from '../components/MovieNightForm';
import MoviePagination from '../components/MoviePagination';
import { getMovieNights, getMyMovieNightInvitations, respondToInvitation } from '../services/movieNights';
import { formatMovieNightStart, meetingLink, movieNightStatus } from '../utils/movieNights';

export default function MyMovieNightsPage() {
    const navigate = useNavigate();
    const [creating, setCreating] = useState(false);
    const [request, setRequest] = useState({ page: 1 });
    const [result, setResult] = useState(null);
    const [eventsVersion, setEventsVersion] = useState(0);
    const [tab, setTab] = useState('events');
    const [invitationStatus, setInvitationStatus] = useState('pending');
    const [inbox, setInbox] = useState(null);
    const [rsvpId, setRsvpId] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        getMovieNights(request.page, { signal: controller.signal }).then((response) => {
            if (controller.signal.aborted) return;
            if (request.page > response.meta.last_page) {
                setRequest({ page: response.meta.last_page });
                return;
            }
            setResult({ request, response, loadedAt: Date.now() });
        }).catch((error) => {
            if (!controller.signal.aborted) setResult({ request, error });
        });
        return () => controller.abort();
    }, [request, eventsVersion]);

    function loadInbox() {
        getMyMovieNightInvitations().then(setInbox).catch((error) => setInbox({ error }));
    }

    useEffect(() => { loadInbox(); }, []);

    const current = result?.request === request ? result : null;
    const nights = current?.response?.data?.filter((night) => {
        const past = night.status === 'cancelled' || (night.status !== 'draft' && Date.parse(night.starts_at) < current.loadedAt);
        return tab === 'past' ? past : !past;
    });
    const meta = current?.response?.meta;
    const invitations = inbox?.data ?? [];
    const pendingCount = invitations.filter((invitation) => invitation.status === 'pending').length;
    const visibleInvitations = invitations.filter((invitation) => invitation.status === invitationStatus);

    async function rsvp(invitation, status) {
        if (rsvpId !== null) return;
        setRsvpId(invitation.id);
        try {
            await respondToInvitation(invitation.movie_night_id, status);
            setInvitationStatus(status);
            loadInbox();
            setEventsVersion((value) => value + 1);
        } catch (error) {
            setInbox((value) => ({ ...value, actionError: error }));
        } finally {
            setRsvpId(null);
        }
    }

    return (
        <main className="container py-4 py-md-5 text-start">
            <header className="d-flex flex-wrap justify-content-between align-items-center gap-3 my-3">
                <h1 className="h2 mb-0">Movie Nights</h1>
                {tab === 'events' && nights && !creating && (
                    <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>Plan a movie night</button>
                )}
            </header>

            <div className="mb-4">
                <SegmentedTabs id="night-index" label="Movie night sections" active={tab}
                    onChange={(next) => { setTab(next); setRequest({ page: 1 }); }}
                    tabs={[
                        { value: 'events', label: 'Upcoming' },
                        { value: 'invitations', label: <>Invitations{pendingCount > 0 && <>{' '}<span className="mp-pill mp-pill--warning">{pendingCount}<span className="visually-hidden">{' pending'}</span></span></>}</> },
                        { value: 'past', label: 'Past & cancelled' },
                    ]} />
            </div>
            <div role="tabpanel" id="night-index-panel" aria-labelledby={'night-index-' + tab}>
            {tab !== 'invitations' && !current && <p role="status">Loading movie nights…</p>}
            {tab !== 'invitations' && current?.error && <MovieNightError error={current.error} message="Could not load your movie nights."
                onRetry={() => setRequest({ page: request.page })} />}
            {tab === 'events' && creating && <Sheet title="Plan a movie night" onClose={() => setCreating(false)}><MovieNightForm inSheet onCancel={() => setCreating(false)}
                onSaved={(night) => navigate(`/movie-nights/${night.id}`, { state: { movieNightCreated: true } })} /></Sheet>}
            {tab !== 'invitations' && nights?.length === 0 && <p role="status">{tab === 'past' ? 'No past or cancelled movie nights on this page.' : "You don't have any movie nights yet."}</p>}
            {tab !== 'invitations' && nights?.length > 0 && (
                <div className="row g-3">
                    {nights.map((night) => (
                        <div className="col-12 col-md-6 col-xl-4" key={night.id}>
                            <Stub tone={night.status === 'cancelled' ? 'neutral' : 'rose'} date={night.starts_at}
                                timeZone={night.timezone} entityId={night.id}
                                title={<Link className="text-reset" to={'/movie-nights/' + night.id}>
                                    {night.status === 'cancelled' ? <s>{night.title}</s> : night.title}
                                </Link>}>
                                <p><span className="mp-pill mp-pill--secondary">{movieNightStatus[night.status]}</span>{' '}
                                    {night.viewer_role === 'organizer' ? "You're hosting" : night.organizer.name}</p>
                                <p><time dateTime={night.starts_at}>{formatMovieNightStart(night)} ({night.timezone})</time></p>
                                <p>{night.location || 'Online'}</p>
                                {night.status === 'draft' && <p>Only you can see this.</p>}
                                <MovieNightWinnerPoster key={night.winning_movie?.local_movie_id} movie={night.winning_movie} />
                            </Stub>
                        </div>
                    ))}
                </div>
            )}
            {tab !== 'invitations' && meta?.last_page > 1 && <MoviePagination page={meta.current_page} totalPages={meta.last_page}
                loading={creating} onPageChange={(page) => setRequest({ page })} label="Movie night pagination" />}

            {tab === 'invitations' && <section aria-labelledby="my-invitations-heading"><h2 id="my-invitations-heading" className="h4">My Invitations</h2>
                <div className="d-flex flex-wrap gap-2 mb-3" role="group" aria-label="Invitation history"><button type="button" className={`btn btn-sm ${invitationStatus === 'pending' ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={invitationStatus === 'pending'} onClick={() => setInvitationStatus('pending')}>Pending</button><button type="button" className={`btn btn-sm ${invitationStatus === 'accepted' ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={invitationStatus === 'accepted'} onClick={() => setInvitationStatus('accepted')}>Accepted</button><button type="button" className={`btn btn-sm ${invitationStatus === 'declined' ? 'btn-primary' : 'btn-outline-primary'}`} aria-pressed={invitationStatus === 'declined'} onClick={() => setInvitationStatus('declined')}>Declined</button></div>
                {!inbox && <p role="status">Loading invitations…</p>}
                {inbox?.error && <MovieNightError error={inbox.error} message="Could not load your invitations." onRetry={loadInbox} />}
                {inbox?.actionError && <MovieNightError error={inbox.actionError} message="Could not update this invitation." onRetry={loadInbox} />}
                {inbox && !inbox.error && visibleInvitations.length === 0 && <p role="status">{invitations.length === 0 ? 'You do not have any movie night invitations yet.' : `No ${invitationStatus} invitations.`}</p>}
                <div className="row g-3">{visibleInvitations.map((invitation) => {
                    const preview = invitation.movie_night_preview; const meeting = meetingLink(preview.meeting_url); const readOnly = preview.status === 'cancelled';
                    return (
                        <div className="col-12 col-md-6" key={invitation.id}>
                            <Stub tone={readOnly ? 'neutral' : 'rose'} date={preview.starts_at} timeZone={preview.timezone}
                                entityId={preview.id ?? invitation.movie_night_id}
                                title={readOnly ? <s>{preview.title}</s> : preview.title}
                                actions={!readOnly && <>
                                    {invitation.status !== 'accepted' && <button type="button" className="btn mp-stub__button"
                                        disabled={rsvpId !== null} onClick={() => rsvp(invitation, 'accepted')}>Accept</button>}
                                    {invitation.status !== 'declined' && <button type="button" className="btn mp-stub__button"
                                        disabled={rsvpId !== null} onClick={() => rsvp(invitation, 'declined')}>Decline</button>}
                                    {invitation.status === 'accepted' && <Link className="btn mp-stub__button"
                                        to={'/movie-nights/' + invitation.movie_night_id}>View Movie Night</Link>}
                                </>}>
                                <p><span className="mp-pill mp-pill--secondary">{invitation.status}</span></p>
                                <p>Invited by {preview.organizer.name}</p>
                                <p><time dateTime={preview.starts_at}>{formatMovieNightStart(preview)} ({preview.timezone})</time></p>
                                <p>{preview.location || 'Online'}</p>
                                {preview.description && <p className="mp-preserve-lines">{preview.description}</p>}
                                {meeting && <a className="text-reset" href={meeting} target="_blank" rel="noreferrer">Open meeting link</a>}
                                <p>Event: {movieNightStatus[preview.status]}{readOnly && ' (read-only)'}</p>
                            </Stub>
                        </div>
                    );
                })}</div>
            </section>}
            </div>
        </main>
    );
}
