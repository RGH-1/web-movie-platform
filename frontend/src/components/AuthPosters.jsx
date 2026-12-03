import { useEffect, useState } from 'react';
import { getPopularMovies } from '../services/movies';

export default function AuthPosters() {
    const [posters, setPosters] = useState([]);

    useEffect(() => {
        const desktop = window.matchMedia?.('(min-width: 992px)');
        if (!desktop) return;
        let active = true;
        let requested = false;
        async function load() {
            if (!desktop.matches || requested) return;
            requested = true;
            try {
                const { data } = await getPopularMovies();
                if (active) setPosters((data ?? []).filter((movie) => movie.poster_url).slice(0, 12));
            } catch {
                // Authentication remains available when poster artwork cannot load.
            }
        }
        void load();
        desktop.addEventListener('change', load);
        return () => {
            active = false;
            desktop.removeEventListener('change', load);
        };
    }, []);

    if (!posters.length) return null;
    return (
        <div className="mp-auth-posters" aria-hidden="true">
            <div className="mp-auth-posters__track">
                {[0, 1].map((copy) => <div className="mp-auth-posters__group" key={copy}>
                    {posters.map((movie) => <img key={movie.tmdb_id ?? movie.local_movie_id}
                        src={movie.poster_url} alt="" width="148" height="222" decoding="async" />)}
                </div>)}
            </div>
        </div>
    );
}
