import { Link } from 'react-router-dom';

export default function SettingsNav({ section = 'profile' }) {
    return (
        <nav className="mp-settings-nav" aria-label="Account settings">
            <Link to="/profile" aria-current={section === 'profile' ? 'page' : undefined}>Profile</Link>
            <Link to="/profile?section=privacy" aria-current={section === 'privacy' ? 'page' : undefined}>Privacy</Link>
            <Link to="/account/password" aria-current={section === 'password' ? 'page' : undefined}>Password &amp; security</Link>
        </nav>
    );
}
