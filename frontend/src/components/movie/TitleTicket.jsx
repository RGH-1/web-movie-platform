import { Link } from 'react-router-dom';
import Stub from '../ui/Stub';
import { RatingStars } from '../ui/StarRating';

export default function TitleTicket({ movie, status, tear, added, rating = movie.viewer_review?.rating }) {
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
                {rating != null && <p>Your rating <RatingStars value={rating} label="Your rating" /></p>}
                {added && <p>Added to <Link to={'/lists/' + added.id}>{added.name}</Link></p>}
                <p><Link to="/my-lists">My Lists</Link></p>
            </Stub>
        </section>
    );
}
