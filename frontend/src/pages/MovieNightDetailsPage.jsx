import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import InlineNotice from '../components/ui/InlineNotice';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import Stub from '../components/ui/Stub';
import Sheet from '../components/ui/Sheet';
import MovieNightWinnerPoster from '../components/MovieNightWinnerPoster';
import MovieNightError from '../components/MovieNightError';
import MovieNightForm from '../components/MovieNightForm';
import { cancelMovieNight, getInvitations, getMovieNight } from '../services/movieNights';
import { formatMovieNightStart, meetingLink, movieNightStatus } from '../utils/movieNights';
import { MovieNightCalendarAction } from '../components/CalendarActions';
import MovieNightInvitations from '../components/MovieNightInvitations';
import MovieNightShortlist from '../components/MovieNightShortlist';


export default function MovieNightDetailsPage() {
    const { nightId } = useParams();
    return <MovieNightDetails key={nightId} nightId={nightId} />;
}

function MovieNightDetails({ nightId }) {
    const { state } = useLocation();
    const [night, setNight] = useState(null);
    const [attempt, setAttempt] = useState(0);
    const [readError, setReadError] = useState(null);
    const [invitation, setInvitation] = useState(null);
    const [cancelError, setCancelError] = useState(null);
    const [mode, setMode] = useState(null);
    const [cancelling, setCancelling] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [notice, setNotice] = useState(state?.movieNightCreated ? 'Movie night created.' : '');
    const mutation = useRef(null);

    useEffect(() => {
        const controller = new AbortController();
        getMovieNight(nightId, { signal: controller.signal }).then((response) => {
            if (!controller.signal.aborted) setNight(response);
        }).catch((error) => {
            if (controller.signal.aborted || error.response?.status !== 404) {
                if (!controller.signal.aborted) setReadError(error);
                return;
            }
            getInvitations(nightId, { signal: controller.signal }).then((grouped) => {
                const own = ['pending', 'accepted', 'declined'].flatMap((key) => grouped[key] ?? [])[0];
                if (!controller.signal.aborted && own) setInvitation(own);
                else if (!controller.signal.aborted) setReadError(error);
            }).catch(() => { if (!controller.signal.aborted) setReadError(error); });
        });
        return () => controller.abort();
    }, [nightId, attempt]);

    useEffect(() => () => mutation.current?.abort(), []);

    function handleCalendarAccessError(error) {
        setNight(null);
        setMode(null);
        setCancelError(null);
        setNotice('');
        setReadError(error);
    }

    async function confirmCancellation() {
        if (mutation.current || exporting || !night.permissions.cancel) return;
        const controller = new AbortController();
        mutation.current = controller;
        setCancelling(true);
        setCancelError(null);
        try {
            const response = await cancelMovieNight(night.id, { signal: controller.signal });
            if (controller.signal.aborted) return;
            setNight(response);
            setMode(null);
            setNotice('Movie night cancelled.');
        } catch (error) {
            if (!controller.signal.aborted) setCancelError(error);
        } finally {
            if (!controller.signal.aborted) {
                mutation.current = null;
                setCancelling(false);
            }
        }
    }

    const meeting = meetingLink(night?.meeting_url);
    const winner = night?.winning_movie;
    return (
        <main className="container py-4 py-md-5 text-start">
            <Link className="btn btn-outline-secondary" to="/movie-nights">Back to My Movie Nights</Link>
            {!night && <h1 className="h2 text-break my-3">Movie night details</h1>}

            {!night && !invitation && !readError && <p role="status">Loading movie night…</p>}
            {readError && <MovieNightError error={readError} message="Could not load this movie night."
                onRetry={() => { setReadError(null); setAttempt(attempt + 1); }} />}
            {notice && <InlineNotice role="status" tone="success">{notice}</InlineNotice>}
            {!night && invitation && <MovieNightInvitations nightId={nightId} invitation={invitation}
                onAccepted={() => { setInvitation(null); setReadError(null); setAttempt((value) => value + 1); }} />}
            {night && (
                <>
                    {mode === 'edit' && <Sheet title="Edit movie night" onClose={() => setMode(null)}><MovieNightForm inSheet night={night} onCancel={() => setMode(null)}
                        onSaved={(updated) => {
                            setNight(updated);
                            setMode(null);
                            setNotice('Movie night saved.');
                        }} /></Sheet>}
                    {mode === 'cancel' && (
                        <ConfirmDialog
                            title="Cancel this movie night?"
                            description="The event will be marked cancelled and will remain in My Movie Nights."
                            confirmLabel="Confirm cancellation"
                            cancelLabel="Keep movie night"
                            busy={cancelling}
                            busyLabel="Cancelling…"
                            onConfirm={confirmCancellation}
                            onCancel={() => { setCancelError(null); setMode(null); }}
                        >
                            {cancelError && <MovieNightError error={cancelError} message="Could not cancel this movie night. Please try again." />}
                        </ConfirmDialog>
                    )}

                    {night.status === 'cancelled' && <InlineNotice tone="warning" role="status">This movie night is cancelled.</InlineNotice>}
                    <div className="my-3 mb-4">
                        <Stub tone={night.status === 'cancelled' ? 'neutral' : 'rose'} date={night.starts_at}
                            timeZone={night.timezone} entityId={night.id} title={night.title} headingAs="h1"
                            actions={<>
                                {!mode && night.permissions.update && (
                                    <button
                                        type="button"
                                        className="btn btn-sm mp-stub__button"
                                        disabled={exporting}
                                        onClick={() => {
                                            if (exporting) return;
                                            setNotice('');
                                            setMode('edit');
                                        }}
                                    >
                                        Edit movie night
                                    </button>
                                )}
                                <Link className="btn btn-sm mp-stub__button" to={'/movie-nights/' + night.id + '/watch-room'}>Open watch room</Link>
                                {!mode && night.permissions.cancel && (
                                    <button
                                        type="button"
                                        className="btn btn-sm mp-stub__button mp-stub__button--danger"
                                        disabled={exporting}
                                        onClick={() => {
                                            if (exporting) return;
                                            setNotice('');
                                            setMode('cancel');
                                        }}
                                    >
                                        Cancel movie night
                                    </button>
                                )}
                            </>}>
                            {night.description && <p className="text-break mp-preserve-lines">{night.description}</p>}
                            <dl className="mp-night-meta mb-0">
                                <dt>Host</dt>
                                <dd className="text-break">{night.viewer_role === 'organizer'
                                    ? "You're hosting"
                                    : <Link to={`/users/${night.organizer.id}`}>{night.organizer.name}</Link>}</dd>
                                <dt>Status</dt>
                                <dd>{movieNightStatus[night.status]}</dd>
                                <dt>Scheduled time</dt>
                                <dd><time dateTime={night.starts_at}>{formatMovieNightStart(night)} ({night.timezone})</time></dd>
                                <dt>Participants</dt>
                                <dd>{night.summaries.participants.count} confirmed, excluding the organizer</dd>
                                {night.location && <><dt>Location</dt><dd className="text-break">{night.location}</dd></>}
                                {meeting && <><dt>Meeting link</dt><dd>
                                    <a href={meeting} target="_blank" rel="noreferrer">Open meeting link</a>
                                </dd></>}
                            </dl>
                        </Stub>
                    </div>
                    <div className="row g-4">
                        <div className="col-12 col-lg-8">
                            {winner && <div className="mp-night-panel d-flex gap-3 align-items-center mb-3">
                                <MovieNightWinnerPoster key={winner.local_movie_id} movie={winner} />
                                <div><h2 className="h5">Winning movie</h2>
                                    {winner.is_active ? <Link to={'/movies/local/' + winner.local_movie_id}>{winner.title}</Link> : winner.title}
                                </div>
                            </div>}
                            {night.status !== 'draft' && <MovieNightShortlist night={night} onFinalized={() => setAttempt((value) => value + 1)} />}
                            <section
                                className="mp-night-panel mt-3"
                                aria-labelledby="night-calendar-title"
                            >
                                <div className="card-body">
                                    <h2 id="night-calendar-title" className="h5">
                                        Calendar export
                                    </h2>

                                    <MovieNightCalendarAction
                                        night={night}
                                        disabled={mode !== null || cancelling}
                                        onBusyChange={setExporting}
                                        onRefresh={(updated) => {
                                            setNight(updated);
                                            setNotice('');
                                        }}
                                        onAccessError={handleCalendarAccessError}
                                    />

                                    <p className="small text-body-secondary mb-0">
                                        Calendar downloads are snapshots. Export again after
                                        schedule changes, and remove cancelled events from
                                        your calendar.
                                    </p>
                                </div>
                            </section>
                        </div>

                        <aside className="col-12 col-lg-4" aria-label="Guests">
                            <MovieNightInvitations nightId={night.id} organizer={{ ...night.organizer, viewer_role: night.viewer_role }}
                                status={night.status} onAccepted={() => setAttempt((value) => value + 1)} />
                        </aside>
                    </div>
                </>
            )}
        </main>
    );
}
