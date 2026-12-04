import { NavLink } from 'react-router-dom';

export default function AdminNavigation() {
    return (
        <nav aria-label="Administrator navigation" className="mp-shell__admin-nav">
            <NavLink to="/admin/dashboard">Dashboard</NavLink>
            <NavLink to="/admin/users">Users</NavLink>
            <NavLink to="/admin/movies">Movies</NavLink>
            <NavLink to="/admin/reviews">Reviews</NavLink>
        </nav>
    );
}
