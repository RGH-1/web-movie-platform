import { Link, useLocation } from 'react-router-dom';
import InlineNotice from '../ui/InlineNotice';

const seconds = new Intl.NumberFormat();

export default function ReviewSaveNotice({ error, onReload, retrySeconds }) {
    const location = useLocation();
    if (!error?.message) return null;

    return (
        <InlineNotice tone="danger" role="alert">
            <p>{error.message}</p>
            {retrySeconds > 0 && <p>Try again in {seconds.format(retrySeconds)} s.</p>}
            {error.action === 'login' && <Link to="/login" state={{ from: location }}>Sign in</Link>}
            {error.action === 'profile' && <Link to="/profile?edit=1">Complete profile</Link>}
            {error.action === 'reload' && (
                <button type="button" className="btn btn-outline-secondary" onClick={onReload}>Reload movie details</button>
            )}
        </InlineNotice>
    );
}
