import ConfirmDialog from './ui/ConfirmDialog.jsx';
import InlineNotice from './ui/InlineNotice';
import { useEffect, useState } from 'react';
import { finalizeMovieNight, getMovieNightCandidates, proposeMovieNightCandidate, searchCatalogMovies, voteMovieNightCandidate } from '../services/movieNights';

export default function MovieNightShortlist({ night, onFinalized }) {
    const [summary, setSummary] = useState(null); const [query, setQuery] = useState(''); const [results, setResults] = useState([]); const [hasSearched, setHasSearched] = useState(false);
    const [busy, setBusy] = useState(null); const [error, setError] = useState(''); const organizer = night.viewer_role === 'organizer';
    const [finalist, setFinalist] = useState(null);
    const refresh = () => getMovieNightCandidates(night.id).then(setSummary).catch(setError);
    useEffect(() => { refresh(); }, [night.id]);
    async function search(event) { event.preventDefault(); setError(''); setHasSearched(false); try { const response = await searchCatalogMovies(query); setResults((response.data ?? []).filter((movie) => !summary?.candidates?.some((candidate) => candidate.movie.local_movie_id === movie.local_movie_id))); setHasSearched(true); } catch (e) { setError(e); } }
    async function propose(movie) { setBusy(`p${movie.local_movie_id}`); try { setSummary(await proposeMovieNightCandidate(night.id, movie.local_movie_id)); setResults([]); setQuery(''); setHasSearched(false); } catch (e) { setError(e); } finally { setBusy(null); } }
    async function vote(candidate) { setBusy(`v${candidate.id}`); try { setSummary(await voteMovieNightCandidate(night.id, candidate.id)); } catch (e) { setError(e); } finally { setBusy(null); } }
    async function finalize() {
        if (!finalist || busy !== null) return;

        setBusy('finalize');
        setError('');
        try {
            setSummary(await finalizeMovieNight(night.id, finalist.candidateId));
            setFinalist(null);
            onFinalized?.();
        } catch (error) {
            setError(error);
        } finally {
            setBusy(null);
        }
    }
    const canPropose = night.status === 'scheduled' && summary?.voting_open;
    const candidates = Array.isArray(summary?.candidates) ? summary.candidates : [];
    const leaders = candidates.filter((candidate) => summary?.leading_candidate_ids?.includes(candidate.id) && candidate.movie.is_active);
    return <section className="card mb-3" aria-labelledby="shortlist-heading"><div className="card-body"><h2 id="shortlist-heading" className="h5">Shortlist and voting</h2>
        {error && !finalist && <InlineNotice tone="danger" role="alert">{error.response?.data?.message ?? 'Could not update the shortlist. Please try again.'}</InlineNotice>}
        {canPropose && <form onSubmit={search} className="mb-3"><label htmlFor="movie-search" className="form-label">Propose a catalog movie</label><div className="d-flex flex-column flex-sm-row gap-2"><input id="movie-search" className="form-control" value={query} onChange={(e) => setQuery(e.target.value)} required /><button className="btn btn-outline-primary text-nowrap">Search</button></div>{hasSearched && results.length === 0 && <p className="small text-body-secondary mt-2 mb-0">No matching movies found.</p>}{results.map((movie) => <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 border-bottom p-2" key={movie.local_movie_id}><span className="text-break" style={{ minWidth: 0 }}>{movie.title}</span><button type="button" className="btn btn-sm btn-primary flex-shrink-0 text-nowrap" disabled={busy !== null} onClick={() => propose(movie)}>Propose</button></div>)}</form>}
        {!summary ? <p role="status">Loading shortlist…</p> : <><p className="small text-body-secondary">{summary.total_votes} total votes</p>{candidates.length === 0 ? <p>No movies have been proposed.</p> : <div className="list-group mb-3">{candidates.map((candidate) => <div className="list-group-item d-flex flex-wrap justify-content-between align-items-center gap-2" key={candidate.id}><span className="text-break" style={{ minWidth: 0 }}><strong>{candidate.movie.title}</strong> · {candidate.vote_count} votes {!candidate.movie.is_active && <span className="text-danger">(inactive)</span>}</span>{summary.voting_open && candidate.movie.is_active && <button type="button" className={`btn btn-sm flex-shrink-0 text-nowrap ${summary.viewer_candidate_id === candidate.id ? 'btn-success' : 'btn-outline-primary'}`} disabled={busy !== null} onClick={() => vote(candidate)}>{summary.viewer_candidate_id === candidate.id ? 'Your vote' : 'Vote'}</button>}</div>)}</div>}
        {organizer && summary.voting_open && leaders.length > 0 && <div><p className="mb-2">{leaders.length === 1 ? 'Current leader is ready to finalize.' : 'Choose one tied leader to finalize.'}</p>{leaders.map((candidate) => <button type="button" className="btn btn-warning me-2 mb-2" disabled={busy !== null} key={candidate.id} onClick={() => { setError(''); setFinalist({ title: candidate.movie.title, candidateId: leaders.length === 1 ? undefined : candidate.id }); }}>Finalize {candidate.movie.title}</button>)}</div>}
        {finalist && (
            <ConfirmDialog
                title="Finalize this movie as the winner?"
                description={finalist.title}
                confirmLabel="Confirm winner"
                busy={busy === 'finalize'}
                busyLabel="Finalizing…"
                onConfirm={finalize}
                onCancel={() => { setError(''); setFinalist(null); }}
            >
                {error && <p role="alert" className="text-danger">{error.response?.data?.message ?? 'Could not update the shortlist. Please try again.'}</p>}
            </ConfirmDialog>
        )}
        {summary.winning_movie_id && <InlineNotice tone="success" className="mb-0" role={null}>Winner finalized.</InlineNotice>}</>}</div></section>;
}
