import { useEffect, useState } from 'react';
import { getLocalMovieDetails } from '../services/movies';

export default function MovieNightWinnerPoster({ movie }) {
    const id = movie?.is_active ? movie.local_movie_id : null;
    const provided = movie?.poster_url;
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (!id || provided) return;
        let active = true;
        async function load() {
            try {
                const detail = await getLocalMovieDetails(id);
                if (active) setResult({ id, url: detail.poster_url });
            } catch {
                // The title and winner status remain available if its artwork cannot load.
            }
        }
        void load();
        return () => { active = false; };
    }, [id, provided]);

    const url = provided || (result?.id === id ? result.url : null);
    // Typographic stand-in (design doc 5.6); the title is also written beside it, so it is decorative.
    if (!url) return movie?.title ? <div className="mp-night-thumbnail mp-night-thumbnail--standin" aria-hidden="true">{movie.title}</div> : null;
    return <img className="mp-night-thumbnail" src={url} alt={movie.title + ' poster'} loading="lazy"
        onError={(event) => { event.currentTarget.hidden = true; }} />;
}
