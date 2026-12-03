import { Link, NavLink } from 'react-router-dom';

export function ListsNav() {
    return (
        <nav className="mp-collection-nav mb-4" aria-label="Lists">
            <NavLink to="/my-lists" end>Yours</NavLink>
            <NavLink to="/lists/public" end>Community</NavLink>
        </nav>
    );
}

export default function ListCover({ list, showAuthor = false, linkDescription, compact = false, children }) {
    return (
        <article className="mp-list-cover h-100" data-compact={compact || undefined} aria-label={list.name}>
            <div className="mp-list-cover__body">
                <h3 className="mp-list-cover__title text-break"><Link to={'/lists/' + encodeURIComponent(list.id)} aria-describedby={linkDescription}>{list.name}</Link></h3>
                {showAuthor && list.author && <p>By <Link to={'/users/' + encodeURIComponent(list.author.id)}>{list.author.name}</Link></p>}
                <p className="mp-list-cover__description">{list.description || 'No description.'}</p>
                <div className="mp-list-cover__meta">
                    <span className="mp-pill mp-pill--secondary">{showAuthor || list.is_public ? 'Public' : 'Private'}</span>
                    <span>{list.movie_count} {list.movie_count === 1 ? 'movie' : 'movies'}</span>
                    {list.updated_at && <time dateTime={list.updated_at}>{new Date(list.updated_at).toLocaleDateString()}</time>}
                </div>
                {children}
            </div>
        </article>
    );
}
