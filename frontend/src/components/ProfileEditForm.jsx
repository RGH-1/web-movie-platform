import { useEffect, useRef, useState } from 'react';
import { useNavigate, useBeforeUnload } from 'react-router-dom';
import ConfirmDialog from './ui/ConfirmDialog';
import InlineNotice from './ui/InlineNotice';
import { updateProfile } from '../services/profile';
import {
  GENRE_OPTIONS, profileToForm, emailIsChanging, validateProfileForm, buildProfileUpdate,
} from '../utils/profileForm';
import {
  ACTIVITY_SHARING_CHOICES,
  readActivitySharing,
  changedActivitySharing,
} from '../utils/activitySharing.js';


function FieldErrors({ field, errors }) {
  const messages = Object.entries(errors)
    .filter(([key]) => key === field || key.startsWith(field + '.'))
    .flatMap(([, value]) => Array.isArray(value) ? value : [String(value)]);

  if (!messages.length) return null;
  return (
    <div id={field + '-errors'} className="invalid-feedback d-block">
      {messages.map((message, index) => <div key={index}>{message}</div>)}
    </div>
  );
}

export default function ProfileEditForm({ profile, section, focusName, onSaved, onUnauthenticated }) {
  const [form, setForm] = useState(() => profileToForm(profile));
  const [sharing, setSharing] = useState(() => readActivitySharing(profile));
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const pending = useRef(null);
  const errorSummary = useRef(null);
  const nameInput = useRef(null);
  const navigate = useNavigate();
  const [destination, setDestination] = useState(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(profileToForm(profile))
    || Object.keys(changedActivitySharing(sharing, profile)).length > 0;
  const changingEmail = emailIsChanging(form, profile);

  useEffect(() => () => pending.current?.abort(), []);

  useEffect(() => {
    if (focusName && section === 'profile') nameInput.current?.focus();
  }, [focusName, section]);

  useBeforeUnload((event) => {
    if (!dirty) return;
    event.preventDefault();
    event.returnValue = '';
  });

  useEffect(() => {
    if (!dirty) return;
    function confirmNavigation(event) {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.target || link.hasAttribute('download')) return;
      const next = new URL(link.href);
      if (next.origin !== window.location.origin || next.pathname === window.location.pathname) return;
      event.preventDefault();
      event.stopPropagation();
      setDestination(next.pathname + next.search + next.hash);
    }
    document.addEventListener('click', confirmNavigation, true);
    return () => document.removeEventListener('click', confirmNavigation, true);
  }, [dirty]);

  function discard() {
    setForm(profileToForm(profile));
    setSharing(readActivitySharing(profile));
    setErrors({});
    setMessage('');
  }

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(([key]) => key !== field && !key.startsWith(field + '.')),
    ));
    setMessage('');
  }

  function changeSharing(field, value) {
    setSharing((current) => ({ ...current, [field]: value }));
    setErrors((current) => Object.fromEntries(
      Object.entries(current).filter(
        ([key]) => key !== field && !key.startsWith(field + '.'),
      ),
    ));
    setMessage('');
  }

  function hasError(field) {
    return Object.keys(errors).some((key) => key === field || key.startsWith(field + '.'));
  }

  function inputProps(field) {
    return {
      id: 'profile-' + field,
      name: field,
      value: form[field],
      onChange: (event) => change(field, event.target.value),
      className: 'form-control' + (hasError(field) ? ' is-invalid' : ''),
      'aria-invalid': hasError(field),
      'aria-describedby': hasError(field) ? field + '-errors' : undefined,
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (pending.current) return;

    const validation = validateProfileForm(form, profile);
    setErrors(validation);
    if (Object.keys(validation).length) {
      setMessage('Please correct the highlighted fields.');
      errorSummary.current?.focus();
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    setSaving(true);
    setMessage('');

    try {
      const fields = buildProfileUpdate(form, profile);
      Object.assign(fields, changedActivitySharing(sharing, profile));
      const saved = await updateProfile(fields, {
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        setForm(profileToForm(saved));
        setSharing(readActivitySharing(saved));
        onSaved(saved);
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = error.response?.status;
      if (status === 401) {
        onUnauthenticated();
        return;
      }
      if (status === 422) {
        setErrors(error.response.data?.errors ?? {});
        setMessage('Please correct the highlighted fields.');
      } else if (status === 419) {
        setMessage('Your security session expired. Submit again to refresh it, or sign in again.');
      } else {
        setMessage('We couldn’t confirm your changes were saved. Your entries are still here. Check your connection and reload your profile before retrying.');
      }
      // Do not retain password confirmations after any failed attempt.
      setForm((current) => ({ ...current, current_password: '' }));
      errorSummary.current?.focus();
    } finally {
      if (!controller.signal.aborted) {
        pending.current = null;
        setSaving(false);
      }
    }
  }

  return (
    <form onSubmit={submit} noValidate aria-labelledby="edit-profile-heading" aria-busy={saving}>
      <h2 id="edit-profile-heading" className="h5 mb-3">Edit profile</h2>
      <div ref={errorSummary} tabIndex={-1}>
        {message && <InlineNotice tone="danger" role="alert">{message}</InlineNotice>}
      </div>

      <fieldset disabled={saving}>
        <div hidden={section === "privacy"}>
        <div className="mb-3">
          <label htmlFor="profile-name" className="form-label">Name</label>
          <input ref={nameInput} {...inputProps('name')} type="text" autoComplete="name" required />
          <FieldErrors field="name" errors={errors} />
        </div>

        <div className="mb-3">
          <label htmlFor="profile-email" className="form-label">Email</label>
          <input {...inputProps('email')} type="email" autoComplete="email" placeholder="Not provided" />
          <FieldErrors field="email" errors={errors} />
        </div>

        {changingEmail && (
          <div className="mb-3">
            <label htmlFor="profile-current_password" className="form-label">
              Current password
            </label>
            <input {...inputProps('current_password')} type="password"
              autoComplete="current-password" required />
            <p className="form-text">Required to confirm a change to your sign-in email.</p>
            <FieldErrors field="current_password" errors={errors} />
          </div>
        )}

        <div className="mb-3">
          <label htmlFor="profile-bio" className="form-label">Bio (optional)</label>
          <textarea {...inputProps('bio')} rows={4} />
          <p className="form-text">{Array.from(form.bio).length} / 500</p>
          <FieldErrors field="bio" errors={errors} />
        </div>

        <fieldset
          className="mb-4"
          aria-describedby={hasError('favorite_genres')
            ? 'genres-help favorite_genres-errors'
            : 'genres-help'}
        >
          <legend className="fs-6">Favorite genres (optional)</legend>
          <p id="genres-help" className="form-text mt-0">
            Choose up to five to personalize your recommendations.
            Clear all selections to remove your preferences.
          </p>

          <p className="small">{form.favorite_genres.length} of 5</p>
          <div className="d-flex flex-wrap gap-2">
            {GENRE_OPTIONS.map(({ id, label }) => (
              <div key={id} className="mp-genre-chip">
                  <input
                    type="checkbox"
                    className="visually-hidden"
                    id={'genre-' + id}
                    checked={form.favorite_genres.includes(id)}
                    disabled={
                      !form.favorite_genres.includes(id) &&
                      form.favorite_genres.length >= 5
                    }
                    onChange={(event) => change(
                      'favorite_genres',
                      event.target.checked
                        ? [...form.favorite_genres, id]
                        : form.favorite_genres.filter((genre) => genre !== id),
                    )}
                  />
                  <label className="form-check-label" htmlFor={'genre-' + id}>
                    {label}
                  </label>
              </div>
            ))}
          </div>

          <FieldErrors field="favorite_genres" errors={errors} />
        </fieldset>

        </div>
        <fieldset className="mb-4" hidden={section === "profile"} aria-describedby="activity-sharing-help">
          <legend className="fs-6">Public activity privacy</legend>

          <p id="activity-sharing-help" className="form-text mt-0">
            Choose what appears on your public profile and in followers’ feeds.
            These choices apply to existing and future activity.
            Your movie-page reviews remain public, and lists marked public remain accessible.
          </p>

          <div className="form-check form-switch mb-2">
            <input
              id="profile-share_activity"
              type="checkbox"
              className="form-check-input"
              checked={sharing.share_activity}
              onChange={(event) => changeSharing(
                'share_activity',
                event.target.checked,
              )}
              aria-invalid={hasError('share_activity')}
              aria-describedby={hasError('share_activity')
                ? 'share_activity-errors'
                : undefined}
            />
            <label className="form-check-label" htmlFor="profile-share_activity">
              Enable selected public activity sharing
            </label>
            <FieldErrors field="share_activity" errors={errors} />
          </div>

          <p className="small text-body-secondary">
            Turn off the main switch to pause all activity sharing without losing
            your category selections.
          </p>

          <fieldset disabled={!sharing.share_activity}>
            <legend className="visually-hidden">Activity categories</legend>

            {ACTIVITY_SHARING_CHOICES.map(({ field, label }) => (
              <div key={field} className="form-check form-switch mb-2">
                <input
                  id={'profile-' + field}
                  type="checkbox"
                  className="form-check-input"
                  checked={sharing[field]}
                  onChange={(event) => changeSharing(field, event.target.checked)}
                  aria-invalid={hasError(field)}
                  aria-describedby={hasError(field) ? field + '-errors' : undefined}
                />
                <label className="form-check-label" htmlFor={'profile-' + field}>
                  {label}
                </label>
                <FieldErrors field={field} errors={errors} />
              </div>
            ))}
          </fieldset>
        </fieldset>

        <FieldErrors field="profile" errors={errors} />
        {dirty && <div className="mp-settings__save d-flex flex-wrap gap-2">
          <button type="submit" className="btn btn-primary">
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={discard}>
            Discard changes
          </button>
        </div>}
      </fieldset>
      {destination && <ConfirmDialog title="Discard unsaved changes?"
        confirmLabel="Discard changes"
        onCancel={() => setDestination(null)}
        onConfirm={() => navigate(destination)} />}
      {saving && <p role="status" className="mt-3">Saving your profile…</p>}
    </form>
  );
}
