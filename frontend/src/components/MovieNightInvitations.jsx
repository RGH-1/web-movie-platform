import { LuChevronRight } from 'react-icons/lu';
import { useCallback, useEffect, useState } from 'react';
import PersonAvatar from './PersonAvatar';
import InlineNotice from './ui/InlineNotice';
import { getUserRelationshipList } from '../services/profile';
import { getInvitations, inviteToMovieNight, respondToInvitation } from '../services/movieNights';
import { formatMovieNightStart, meetingLink, movieNightStatus } from '../utils/movieNights';

const statuses = ['pending', 'accepted', 'declined'];

export default function MovieNightInvitations({ nightId, organizer, status, onAccepted, invitation = null }) {
    const [data, setData] = useState(null); const [people, setPeople] = useState([]);
    const [inviteeId, setInviteeId] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
    const [copyStatus, setCopyStatus] = useState('');
    const [previewInvitation, setPreviewInvitation] = useState(invitation);
    const own = organizer?.viewer_role === 'organizer';
    const refresh = useCallback(() => getInvitations(nightId).then(setData).catch(setError), [nightId]);
    useEffect(() => { void refresh(); }, [refresh]);
    useEffect(() => {
        if (!own || !organizer?.id) return;
        const controller = new AbortController();
        Promise.all(['following', 'followers'].map((kind) => getUserRelationshipList(String(organizer.id), kind, 1, { signal: controller.signal })))
            .then((rows) => { if (!controller.signal.aborted) setPeople([...new Map(rows.flatMap((row) => row.data).filter((p) => String(p.id) !== String(organizer.id)).map((p) => [p.id, p])).values()]); })
            .catch(() => {});
        return () => controller.abort();
    }, [own, organizer?.id]);
    async function invite(event) { event.preventDefault(); if (!inviteeId || busy) return; setBusy(true); setError(''); try { await inviteToMovieNight(nightId, inviteeId); setInviteeId(''); await refresh(); } catch (e) { setError(e); } finally { setBusy(false); } }
    async function copyInvite() {
        try {
            await navigator.clipboard.writeText(new URL('/movie-nights/' + nightId, window.location.origin).href);
            setCopyStatus('Invite link copied.');
        } catch {
            setCopyStatus('Could not copy the invite link.');
        }
    }
    async function rsvp(next) { if (busy) return; setBusy(true); setError(''); try { const updatedInvitation = await respondToInvitation(nightId, next); if (invitation) setPreviewInvitation(updatedInvitation); await refresh(); if (next === 'accepted') onAccepted?.(updatedInvitation); } catch (e) { setError(e); } finally { setBusy(false); } }
    const ownInvitation = statuses.flatMap((key) => data?.[key] ?? [])[0];
    const displayedInvitation = previewInvitation ?? ownInvitation;
    const preview = displayedInvitation?.movie_night_preview;
    const previewMeeting = meetingLink(preview?.meeting_url);
    const canAccept = displayedInvitation?.status !== 'accepted';
    const canDecline = displayedInvitation?.status !== 'declined';
    if (invitation && preview) return <section className="mp-night-panel mp-night-invitation" aria-labelledby="invitation-preview-heading"><div className="card-body"><h1 id="invitation-preview-heading" className="h3 text-break">{preview.title}</h1><p>Invited by <strong>{preview.organizer?.name}</strong></p><dl className="row mb-3"><dt className="col-sm-3">Date and time</dt><dd className="col-sm-9 text-break"><time dateTime={preview.starts_at}>{formatMovieNightStart(preview)} ({preview.timezone})</time></dd>{preview.location && <><dt className="col-sm-3">Location</dt><dd className="col-sm-9 text-break">{preview.location}</dd></>}{preview.description && <><dt className="col-sm-3">Description</dt><dd className="col-sm-9 text-break mp-preserve-lines">{preview.description}</dd></>}{previewMeeting && <><dt className="col-sm-3">Meeting</dt><dd className="col-sm-9 text-break"><a href={previewMeeting} target="_blank" rel="noreferrer">Open meeting link</a></dd></>}</dl><InlineNotice tone={preview.status === 'cancelled' ? 'warning' : 'info'} role={null}>Event: {movieNightStatus[preview.status]} · Invitation: {displayedInvitation.status}</InlineNotice>{preview.status !== 'cancelled' && <div className="d-flex flex-wrap gap-2">{canAccept && <button className="btn btn-success flex-grow-1 flex-sm-grow-0 text-nowrap" disabled={busy} onClick={() => rsvp('accepted')}>Accept invitation</button>}{canDecline && <button className="btn btn-outline-danger flex-grow-1 flex-sm-grow-0 text-nowrap" disabled={busy} onClick={() => rsvp('declined')}>Decline</button>}</div>}{error && <InlineNotice tone="danger" className="mt-3" role="alert">Could not update invitation.</InlineNotice>}</div></section>;
    return <section className="mp-night-panel mb-3" aria-labelledby="invitations-heading"><div className="card-body"><h2 id="invitations-heading" className="h5">Guests</h2>
        {error && <InlineNotice tone="danger" role="alert">{error.response?.data?.message ?? 'Could not update invitations. Please try again.'}</InlineNotice>}
        {own && status !== 'cancelled' && <form onSubmit={invite} className="mb-3"><label className="form-label" htmlFor="invitee">Invite a follower</label><div className="d-flex flex-column flex-sm-row gap-2"><select id="invitee" className="form-select" value={inviteeId} onChange={(e) => setInviteeId(e.target.value)}><option value="">Choose a follower</option>{people.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select><button className="btn btn-primary text-nowrap" disabled={busy || !inviteeId}>Invite</button></div><details className="mt-2"><summary><LuChevronRight className="mp-disclosure-icon" aria-hidden="true" /> More options</summary><label className="form-label mt-2" htmlFor="invitee-id">Or invite exact user ID</label><input id="invitee-id" className="form-control" value={inviteeId} onChange={(e) => setInviteeId(e.target.value.replace(/\D/g, ''))} inputMode="numeric" /></details></form>}
        {!own && ownInvitation && <InlineNotice tone="info" className="text-break" role={null}>Your invitation is <strong>{ownInvitation.status}</strong>. {status !== 'cancelled' && <div className="d-flex flex-wrap gap-2 mt-2">{ownInvitation.status !== 'accepted' && <button className="btn btn-sm btn-success flex-grow-1 flex-sm-grow-0 text-nowrap" disabled={busy} onClick={() => rsvp('accepted')}>Accept</button>}{ownInvitation.status !== 'declined' && <button className="btn btn-sm btn-outline-danger flex-grow-1 flex-sm-grow-0 text-nowrap" disabled={busy} onClick={() => rsvp('declined')}>Decline</button>}</div>}</InlineNotice>}
        {own && status !== 'cancelled' && <div className="mb-3">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={copyInvite}>Copy invite link</button>
            {copyStatus && <p role="status" className="small mb-0">{copyStatus}</p>}
        </div>}
        {own && statuses.map((key) => <div key={key}><h3 className="h6 text-capitalize">{key}</h3>{data ? (data[key]?.length ? <ul className="list-group mb-2">{data[key].map((item) => <li className="list-group-item" key={item.id}><div className="d-flex align-items-center gap-2"><PersonAvatar person={item.invitee} />{item.invitee.name}</div></li>)}</ul> : <p className="small text-body-secondary">None.</p>) : <p role="status">Loading invitations…</p>}</div>)}
        <button type="button" className="btn btn-link p-0" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}/movie-nights/${nightId}`)}>Copy invitation link</button>
    </div></section>;
}
