import { useEffect, useRef } from 'react';
import L from 'leaflet';
import markerImage from 'leaflet/dist/images/marker-icon.png';
import markerRetinaImage from 'leaflet/dist/images/marker-icon-2x.png';
import 'leaflet/dist/leaflet.css';

const cinemaIcon = L.icon({
    iconUrl: markerImage,
    iconRetinaUrl: markerRetinaImage,
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [0, -38],
});

export default function CinemaMap({ latitude, longitude, cinemas, selectedId, onSelect, visible }) {
    const container = useRef(null);
    const mapRef = useRef(null);
    const markers = useRef(new Map());

    useEffect(() => {
        const center = [latitude, longitude];
        const map = L.map(container.current).setView(center, 12);

        mapRef.current = map;
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: [
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
                'Cinema data powered by <a href="https://www.geoapify.com/">Geoapify</a>',
            ].join(' | '),
        }).addTo(map);

        const bounds = L.latLngBounds([center]);

        for (const cinema of cinemas) {
            const position = [cinema.latitude, cinema.longitude];
            const label = document.createElement('span');
            label.textContent = cinema.name;

            const marker = L.marker(position, {
                icon: cinemaIcon,
                alt: cinema.name,
                title: cinema.name,
            }).addTo(map).bindPopup(label);

            marker.on("click", () => onSelect?.(cinema.id));
            markers.current.set(cinema.id, marker);
            bounds.extend(position);
        }

        let hasFitted = false;
        function fitVisibleMap() {
            if (map.getContainer().clientWidth === 0) return;
            map.invalidateSize();
            if (hasFitted || cinemas.length === 0) return;
            map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
            hasFitted = true;
        }

        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fitVisibleMap);
        observer?.observe(map.getContainer());
        fitVisibleMap();

        const currentMarkers = markers.current;
        return () => {
            observer?.disconnect();
            currentMarkers.clear();
            mapRef.current = null;
            map.remove();
        };
    }, [latitude, longitude, cinemas, onSelect]);

    useEffect(() => {
        const marker = markers.current.get(selectedId);
        if (!marker) return;
        mapRef.current?.invalidateSize();
        marker.openPopup();
    }, [selectedId, visible, cinemas]);

    return (
        <div
            ref={container}
            role="region"
            aria-label="Nearby cinemas map"
            className="rounded border mp-cinema-map"
        />
    );
}