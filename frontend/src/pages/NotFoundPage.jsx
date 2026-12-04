import { Link, useNavigate } from 'react-router-dom';

export default function NotFoundPage() {
    const navigate = useNavigate();

    function search(event) {
        event.preventDefault();
        const query = new FormData(event.currentTarget).get('q')?.trim();
        if (query) navigate('/movies?' + new URLSearchParams({ q: query }));
    }

    return (
        <main className="container py-5 text-start">
            <h1 className="mp-not-found__title">This page isn't playing.</h1>
            <p className="text-body-secondary mb-4">We couldn't find that page. Search for a title or head back home.</p>
            <form className="mp-not-found__search mb-4" onSubmit={search}>
                <label htmlFor="not-found-query" className="form-label">Search for a title</label>
                <div className="input-group">
                    <input id="not-found-query" name="q" type="search" className="form-control" required maxLength={100} />
                    <button className="btn btn-primary">Search</button>
                </div>
            </form>
            <div className="d-flex flex-wrap gap-2">
                <Link to="/" className="btn btn-outline-secondary">Go home</Link>
                <Link to="/movies" className="btn btn-outline-secondary">Discover movies</Link>
            </div>
        </main>
    );
}
