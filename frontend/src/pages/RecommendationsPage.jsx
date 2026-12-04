import { useEffect, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Link, Navigate, useLocation } from 'react-router-dom';
import PosterCard from '../components/movie/PosterCard';
import PosterGrid from '../components/ui/PosterGrid';
import EmptyState from '../components/ui/EmptyState';
import { LuChevronRight } from 'react-icons/lu';
import Skeleton from '../components/ui/Skeleton';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { getRecommendations, resolveRecommendationCity } from '../services/recommendations';
import { completionFromError } from '../utils/profileCompletion';

export default function RecommendationsPage() {
    const location = useLocation();
    const [city, setCity] = useState('');
    const [selection, setSelection] = useState({});
    const [locating, setLocating] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [result, setResult] = useState(null);

    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;

        async function load() {
            try {
                let coordinates = selection.coordinates;
                if (selection.city) {
                    try {
                        coordinates = await resolveRecommendationCity(selection.city, { signal });
                    } catch (error) {
                        if ([401, 403].includes(error.response?.status)) throw error;
                        coordinates = null;
                    }
                }
                if (signal.aborted) return;

                const response = await getRecommendations(coordinates, { signal });
                if (!signal.aborted) setResult({ selection, response, cityUnavailable: selection.city && !coordinates });
            } catch (error) {
                if (!signal.aborted) setResult({ selection, error });
            }
        }

        load();
        return () => controller.abort();
    }, [selection]);

    function setLocation(nextSelection) {
        setLocationError('');
        setSelection(nextSelection);
    }

    function submitCity(event) {
        event.preventDefault();
        const name = city.trim();
        if (!name) {
            setLocationError('Enter a city name.');
            return;
        }
        setLocation({ city: name });
    }

    function useDeviceLocation() {
        if (!navigator.geolocation) {
            setLocationError('Device location is unavailable. You can enter a city instead.');
            return;
        }
        setLocationError('');
        setLocating(true);
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            setLocating(false);
            setLocation({ coordinates: {
                latitude: Number(coords.latitude.toFixed(2)),
                longitude: Number(coords.longitude.toFixed(2)),
            } });
        }, () => {
            setLocating(false);
            setLocationError('Could not use your device location. You can enter a city or browse without location.');
        }, { timeout: 8000 });
    }

    const current = result?.selection === selection ? result : null;
    if (current?.error?.response?.status === 401) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    const completion = current?.error ? completionFromError(current.error) : null;
    const response = current?.response;
    const weather = response?.meta.weather;
    const place = selection.city || 'your approximate device location';
    const retry = () => setSelection({ ...selection });

    return (
        <main className="container py-4 py-md-5 text-start">
            <h1 className="h2">{response?.meta.personalization === 'personalized' ? 'Picked for you' : 'Popular picks'}</h1>
            {response && <p className="text-body-secondary">{response.meta.personalization === 'personalized'
                ? 'Based on your ratings, watched history and favorite genres.' : 'Popular films to explore while we learn what you like.'}</p>}

            {completion ? <ProfileCompletionNotice completion={completion} /> : (
                <>
                    <details className="mp-location mb-3">
                      <summary className="btn btn-outline-secondary">Location for weather</summary>
                      <fieldset className="mp-location__panel" disabled={locating}>
                        <div className="d-flex flex-wrap gap-2 mb-3">
                            <button type="button" className="btn btn-outline-primary" onClick={useDeviceLocation}>
                                Use my location
                            </button>
                            {(selection.coordinates || selection.city) && (
                                <button type="button" className="btn btn-outline-secondary" onClick={() => setLocation({})}>
                                    Browse without location
                                </button>
                            )}
                        </div>
                        <form onSubmit={submitCity}>
                            <label className="form-label" htmlFor="recommendation-city">City</label>
                            <div className="d-flex flex-wrap gap-2">
                                <input id="recommendation-city" className="form-control w-auto mw-100" value={city}
                                    onChange={(event) => setCity(event.target.value)} placeholder="Beirut, Lebanon"
                                    maxLength={120} required />
                                <button type="submit" className="btn btn-outline-primary">Use city</button>
                            </div>
                        </form>
                      </fieldset>
                    </details>
                    {locating && <p role="status">Waiting for device location…</p>}
                    {locationError && <p className="text-body-secondary" role="status">{locationError}</p>}
                    {!current && <Skeleton variant="poster" count={6} label="Loading recommendations…" />}
                    {current?.error && (
                        <InlineNotice tone="danger" role="alert">
                            <p>{current.error.response?.status === 429
                                ? 'Too many requests. Wait a minute and try again.'
                                : 'Could not load recommendations. Please try again.'}</p>
                            <button type="button" className="btn btn-outline-danger" disabled={locating} onClick={retry}>
                                Try again
                            </button>
                        </InlineNotice>
                    )}
                    {response && (
                        <>
                            {current.cityUnavailable ? (
                                <InlineNotice tone="warning" role="status">
                                    <p>Could not confirm that city. Try including the country or region. Showing recommendations without weather.</p>
                                    <button type="button" className="btn btn-sm btn-outline-dark"
                                        disabled={locating} onClick={retry}>Retry city lookup</button>
                                </InlineNotice>
                            ) : weather.status === 'available' ? (
                                <p className="mp-weather-chip text-break">
                                    <strong>Weather for {place}</strong>{' · '}
                                    <span className="text-capitalize">{weather.condition}</span>{' · '}
                                    {weather.temperature_c} °C <span className="small">(<a href="https://open-meteo.com/">Open-Meteo</a>)</span>
                                </p>
                            ) : (
                                <p className="text-body-secondary">{weather.status === 'unavailable'
                                    ? `Weather is unavailable for ${place}. Showing recommendations without weather.`
                                    : 'Showing recommendations without location.'}</p>
                            )}

                            {response.data.length > 0 && response.meta.warnings.some((warning) => warning !== 'WEATHER_UNAVAILABLE') && (
                                <InlineNotice tone="warning">Some recommendation sources are temporarily unavailable.</InlineNotice>
                            )}
                            {response.data.length === 0 ? response.meta.empty_reason !== 'sources_unavailable' ? (
                                <EmptyState heading="No eligible movies to recommend yet." description="Rate a few films or pick favorite genres so we can suggest more." action={<Link to="/profile?edit=1">Edit profile</Link>} />
                            ) : (
                                <InlineNotice tone="info" role="status">
                                    <p className="mb-0">{response.meta.empty_reason === 'sources_unavailable'
                                        ? 'Recommendation sources are temporarily unavailable.' : 'No eligible movies to recommend yet.'}</p>
                                    {response.meta.empty_reason === 'sources_unavailable' && (
                                        <button type="button" className="btn btn-sm btn-outline-dark mt-2"
                                            disabled={locating} onClick={retry}>Try again</button>
                                    )}
                                </InlineNotice>
                            ) : (
                                <PosterGrid label="Recommended films">
                                    {response.data.map((movie) => {
                                        const [first, ...rest] = movie.recommendation.reasons;
                                        return <div key={movie.local_movie_id ?? 'tmdb-' + movie.tmdb_id}>
                                            <PosterCard movie={movie} reason={first?.message} />
                                            {rest.length > 0 && <details className="mp-rec-reasons">
                                                <summary><LuChevronRight className="mp-disclosure-icon" aria-hidden="true" /> {rest.length} more {rest.length === 1 ? 'reason' : 'reasons'}</summary>
                                                <ul>{rest.map(({ code, message }) => <li key={code}>{message}</li>)}</ul>
                                            </details>}
                                        </div>;
                                    })}
                                </PosterGrid>
                            )}
                        </>
                    )}
                </>
            )}
        </main>
    );
}
