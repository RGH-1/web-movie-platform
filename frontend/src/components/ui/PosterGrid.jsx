import { Children } from 'react';

export default function PosterGrid({ children, label, loading = false, onLoadMore }) {
    return (
        <div className="mp-poster-grid" aria-busy={loading}>
            <ul className="mp-poster-grid__items" role="list" aria-label={label}>
                {Children.map(children, (child) => child && <li>{child}</li>)}
            </ul>
            {onLoadMore && (
                <button className="btn btn-outline-secondary" type="button" onClick={onLoadMore} disabled={loading}>
                    {loading ? 'Loading…' : 'Load more'}
                </button>
            )}
        </div>
    );
}
