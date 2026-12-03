import { useEffect, useState } from 'react';
import InlineNotice from '../components/ui/InlineNotice';
import { Navigate, useLocation } from 'react-router-dom';
import SegmentedTabs from '../components/ui/SegmentedTabs';
import { retryAfterDeadline } from '../components/ui/retryAfter';
import CinemaMap from '../components/CinemaMap';
import ProfileCompletionNotice from '../components/ProfileCompletionNotice';
import { getNearbyCinemas } from '../services/cinemas';
import { resolveRecommendationCity } from '../services/recommendations';
import { completionFromError } from '../utils/profileCompletion';

const SEARCH_RADIUS = 10000;

function directionsUrl({ latitude, longitude }) {
    const params = new URLSearchParams({
        api: '1',
        destination: `${latitude},${longitude}`,
    });

    return `https://www.google.com/maps/dir/?${params}`;
}
export default function NearbyCinemasPage() {
    const location = useLocation();
    const [view, setView] = useState('list');
    const [selectedId, setSelectedId] = useState(null);
    const [seconds, setSeconds] = useState(0);
    const [city, setCity] = useState('');
    const [selection, setSelection] = useState(null);
    const [result, setResult] = useState(null);
    const [locating, setLocating] = useState(false);
    const [locationError, setLocationError] = useState('');

    useEffect(() => {
        if (!selection) return;

        const controller = new AbortController();
        const { signal } = controller;

        async function search() {
            try {
                const coordinates = selection.coordinates
                    ?? await resolveRecommendationCity(selection.city, { signal });

                if (signal.aborted) return;

                if (!coordinates) {
                    setResult({ selection, cityUnavailable: true });
                    return;
                }

                const cinemas = await getNearbyCinemas({
                    ...coordinates,
                    radius: SEARCH_RADIUS,
                }, { signal });

                if (!signal.aborted) setResult({ selection, coordinates, cinemas });
            } catch (error) {
                if (!signal.aborted) setResult({ selection, error });
            }
        }

        search();
        return () => controller.abort();
    }, [selection]);

    function submitCity(event) {
        event.preventDefault();
        const name = city.trim();

        if (!name) {
            setLocationError('Enter a city name.');
            return;
        }

        setLocationError('');
        setSelectedId(null);
        setSelection({ city: name });
    }

    function useDeviceLocation() {
        setLocationError('');

        if (!navigator.geolocation) {
            setLocationError('Device location is unavailable. Enter a city instead.');
            return;
        }

        setLocating(true);
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            setLocating(false);
            setSelectedId(null);
            setSelection({
                coordinates: { latitude: coords.latitude, longitude: coords.longitude },
            });
        }, (error) => {
            setLocating(false);
            setLocationError(error.code === 1
                ? 'Location permission was denied. Enter a city instead.'
                : 'Could not get your location. Enter a city instead.');
        }, { timeout: 8000 });
    }

    const current = result?.selection === selection ? result : null;
    const status = current?.error?.response?.status;
    const failure = current?.error;
    useEffect(() => {
        if (status !== 429) return;
        const deadline = retryAfterDeadline(failure, 60);
        const tick = () => setSeconds(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
        tick();
        const timer = setInterval(tick, 1000);
        return () => clearInterval(timer);
    }, [status, failure]);

    if (status === 401) {
        return <Navigate to="/login" replace state={{ from: location }} />;
    }

    const completion = current?.error ? completionFromError(current.error) : null;

    return (
        <main className="container py-4 py-md-5 text-start">

            <h1 className="h2 mt-3">Nearby cinemas</h1>
            <p>Find cinemas within 10 km of your location or a city.</p>

            <details open={locationError ? true : undefined} className="mp-location mb-4">
              <summary className="btn btn-outline-secondary">Search location</summary>
              <fieldset className="mp-location__panel" disabled={locating}>
                <button type="button" className="btn btn-outline-primary mb-3"
                        onClick={useDeviceLocation}>
                    Use my location
                </button>

                <form onSubmit={submitCity}>
                    <label className="form-label" htmlFor="cinema-city">City</label>
                    <div className="d-flex flex-wrap gap-2">
                        <input id="cinema-city" className="form-control w-auto mw-100"
                               value={city} onChange={(event) => setCity(event.target.value)}
                               placeholder="Beirut, Lebanon" maxLength={120} required />
                        <button type="submit" className="btn btn-primary">Search city</button>
                    </div>
                </form>
              </fieldset>
            </details>

            {locating && <p role="status">Waiting for device location…</p>}
            {locationError && <InlineNotice tone="warning" role="alert">{locationError}</InlineNotice>}
            {selection && !current && <p role="status">Searching for cinemas…</p>}
            {current?.cityUnavailable && (
                <InlineNotice tone="warning" role="alert">
                    Could not look up that city. Try including the country or region.
                </InlineNotice>
            )}
            {completion && <ProfileCompletionNotice completion={completion} />}
            {current?.error && !completion && (
                <InlineNotice tone="danger" role="alert">
                    {status === 429
                        ? 'Too many requests.'
                        : 'Could not load nearby cinemas. Please try again.'}
                    <button type="button" className="btn btn-outline-secondary ms-2"
                        disabled={status === 429 && seconds > 0} onClick={() => setSelection({ ...selection })}>
                        {status === 429 && seconds > 0 ? 'Try again in ' + seconds + 's' : 'Try again'}
                    </button>
                </InlineNotice>
            )}
            {current?.cinemas?.length === 0 && (
                <p role="status">No cinemas found within 10 km of this location.</p>
            )}
            {current?.cinemas?.length > 0 && (
                <div className="mp-cinema-results" data-view={view}>
                    <div className="d-lg-none mb-3"><SegmentedTabs id="cinema-view" active={view} onChange={setView}
                        label="Cinema view" tabs={[{ value: 'list', label: 'List' }, { value: 'map', label: 'Map' }]} /></div>
                    <div className="row g-4" id="cinema-view-panel">
                    <div className="col-lg-7 order-lg-2 mp-cinema-results__map">
                        <CinemaMap {...current.coordinates} cinemas={current.cinemas} selectedId={selectedId}
                            onSelect={setSelectedId} visible={view === 'map'} />
                    </div>
                    <section className="col-lg-5 mp-cinema-results__list" aria-labelledby="cinema-results">
                        <h2 id="cinema-results" className="h4">Cinemas near {selection.city || 'you'}</h2>
                        <ul className="list-group">
                            {current.cinemas.map((cinema) => (
                                <li key={cinema.id} className="mp-cinema-result" data-selected={selectedId === cinema.id || undefined}>
                                    <h3 className="h6 mb-1"><button type="button" className="btn btn-link text-start p-0"
                                        aria-pressed={selectedId === cinema.id} onClick={() => setSelectedId(cinema.id)}>{cinema.name}</button></h3>
                                    <p className="mb-1">{cinema.address || 'Address unavailable'}</p>
                                    <a href={directionsUrl(cinema)} target="_blank" rel="noopener noreferrer"
                                       aria-label={`Directions to ${cinema.name} (opens in a new tab)`}>
                                        Directions
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>
                    </div>
                </div>
            )}
        </main>
    );
}

