import Skeleton from '../components/ui/Skeleton';
import { useEffect, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { getProfile } from '../services/profile';
import ProfileEditForm from '../components/ProfileEditForm';
import { useAuth } from '../hooks/useAuth';
import SettingsNav from '../components/SettingsNav';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';



export default function ProfilePage() {
  const location = useLocation();
  const { setUser, profileCompletion } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const section = searchParams.get('section') === 'privacy' ? 'privacy' : 'profile';
  const [success, setSuccess] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState({ status: 'loading', profile: null });

  useEffect(() => {
    const controller = new AbortController();

    async function loadProfile() {
      try {
        const profile = await getProfile({ signal: controller.signal });
        if (!controller.signal.aborted) {
          setState({ status: profile ? 'ready' : 'empty', profile });
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            status: error.response?.status === 401 ? 'unauthenticated' : 'error',
            profile: null,
          });
        }
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [attempt]);

  if (state.status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  function saved(profile) {
    setState({ status: 'ready', profile });
    setUser((current) => current ? { ...current, name: profile.name, email: profile.email } : current);
    if (searchParams.has('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
    setSuccess('Your profile was saved.');
  }

  function retry() {
    setState({ status: 'loading', profile: null });
    setAttempt((value) => value + 1);
  }

  return (
    <main className="container py-4 py-md-5 text-start" aria-labelledby="profile-heading">
      <div className="mp-settings">
        <SettingsNav section={section} />
        <div className="mp-settings__content">
          <Link to="/" className="d-inline-block mb-3">Back to home</Link>
          <h1 id="profile-heading" className="h2 mb-2">My profile</h1>
          <p className="text-body-secondary mb-4">
            Your account information and movie preferences.
          </p>

          {state.status === 'loading' && <Skeleton label="Loading your profile…" />}

          {state.status === 'error' && (
            <InlineNotice tone="danger" role="alert">
              <p className="mb-3">We couldn’t load your profile. Please try again.</p>
              <button type="button" className="btn btn-outline-danger" onClick={retry}>
                Try again
              </button>
            </InlineNotice>
          )}

          {state.status === 'empty' && (
            <InlineNotice tone="info" role="status">
              <p className="mb-3">No profile information was returned.</p>
              <button type="button" className="btn btn-outline-primary" onClick={retry}>
                Try again
              </button>
            </InlineNotice>
          )}

          {state.status === 'ready' && (
            <ProfileCompletionNotice
              completion={profileCompletion}
              showAction={false}
            />
          )}


          {success && <InlineNotice tone="success" role="status">{success}</InlineNotice>}

          {state.status === 'ready' && (
            <div className="mp-settings__panel">
              <ProfileEditForm
                profile={state.profile}
                section={section}
                focusName={searchParams.get('edit') === '1'}
                onSaved={saved}
                onUnauthenticated={() => setState({ status: 'unauthenticated', profile: null })}
              />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
