import { Link } from 'react-router-dom';
import Stub from '../ui/Stub';

export default function TitleTicket({ movie, status, tear, added }) {
    const watched = status?.is_watched;
    const watchlist = status?.in_watchlist;
    const inactive = movie.catalog_deactivated || movie.is_active === false;

    return (
        <section aria-labelledby="title-ticket-heading">
            <h2 id="title-ticket-heading">Your ticket</h2>
            <Stub title={movie.title} tone={watched ? 'sea' : watchlist ? 'butter' : 'neutral'}
                date={status?.watched_at} entityId={status?.movie_id ?? movie.local_movie_id}
                responding={tear} block={watched ? 'Watched' : inactive ? 'Unavailable' : 'Not watched'}>
                {watchlist && <p>On your watchlist</p>}
                {movie.viewer_review && <p>Your rating {movie.viewer_review.rating} / 5</p>}
                {added && <p>Added to <Link to={'/lists/' + added.id}>{added.name}</Link></p>}
                <p><Link to="/my-lists">My Lists</Link></p>
            </Stub>
        </section>
    );
}
