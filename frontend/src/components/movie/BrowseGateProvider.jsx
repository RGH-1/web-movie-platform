import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { BrowseGateContext } from '../../context/BrowseGateContext';
import { useAuth } from '../../hooks/useAuth';
import { getBrowseDestination, takeBrowseDestination } from './browseDestination';
import SignInGate from './SignInGate';

export default function BrowseGateProvider({ children }) {
    const { user, isAuthenticated, loading } = useAuth();
    const userId = isAuthenticated ? user?.id : null;
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const [request, setRequest] = useState(null);

    const requestSignIn = useCallback((target, reason, trigger) => {
        if (isAuthenticated) return false;

        const destination = getBrowseDestination(target);
        if (!destination) return false;
        setRequest({ destination, reason, trigger });
        return true;
    }, [isAuthenticated]);

    useEffect(() => {
        if (pathname === '/login' && new URLSearchParams(search).has('oauth_error')) {
            takeBrowseDestination();
            return;
        }

        // The existing provider callback returns successful browse sign-ins to Home.
        if (loading || pathname !== '/') return;
        const destination = takeBrowseDestination();
        if (isAuthenticated && destination) {
            navigate(destination, {
                replace: true,
                state: destination.watchlistTmdbId ? { browseWatchlist: destination.watchlistTmdbId } : undefined,
            });
        }
    }, [isAuthenticated, loading, navigate, pathname, search]);

    const value = useMemo(() => ({
        loading,
        isGuest: !isAuthenticated,
        userId,
        requestSignIn,
    }), [isAuthenticated, loading, requestSignIn, userId]);

    return (
        <BrowseGateContext.Provider value={value}>
            {children}
            {request && !isAuthenticated && <SignInGate {...request} onClose={() => setRequest(null)} />}
        </BrowseGateContext.Provider>
    );
}
