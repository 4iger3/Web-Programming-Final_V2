import { useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import type { Yacht } from '../types/yacht';
import 'leaflet/dist/leaflet.css';

interface YachtLocationsMapProps {
  yachts: Yacht[];
  onSelect: (yacht: Yacht) => void;
}

const yachtMarkerIcon = L.divIcon({
  className: 'yacht-map__marker',
  html: '<span></span>',
  iconSize: [28, 28],
  iconAnchor: [14, 14],
});

export function YachtLocationsMap({ yachts, onSelect }: YachtLocationsMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const bounds = useMemo(
    () => L.latLngBounds(yachts.map((yacht) => [yacht.coordinates.latitude, yacht.coordinates.longitude])),
    [yachts]
  );

  useEffect(() => {
    const handleZoomShortcut = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

      const zoomOut = event.key === '-' || event.key === '_' || event.code === 'Minus' || event.code === 'NumpadSubtract';
      const zoomIn = event.key === '+' || event.key === '=' || event.code === 'Equal' || event.code === 'NumpadAdd';

      if (!zoomOut && !zoomIn) return;

      event.preventDefault();
      if (zoomOut) mapRef.current?.zoomOut();
      if (zoomIn) mapRef.current?.zoomIn();
    };

    window.addEventListener('keydown', handleZoomShortcut);
    return () => window.removeEventListener('keydown', handleZoomShortcut);
  }, []);

  return (
    <div className="yacht-map" aria-label="Map of yacht home ports">
      <MapContainer
        ref={mapRef}
        bounds={bounds}
        boundsOptions={{ padding: [32, 32], maxZoom: 7 }}
        scrollWheelZoom={false}
        className="yacht-map__canvas"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {yachts.map((yacht) => (
          <Marker
            key={yacht.slug}
            position={[yacht.coordinates.latitude, yacht.coordinates.longitude]}
            icon={yachtMarkerIcon}
          >
            <Popup className="yacht-map__popup">
              <button
                type="button"
                className="yacht-map__preview"
                aria-label={`Open ${yacht.name} details`}
                onClick={() => onSelect(yacht)}
              >
                <img
                  src={yacht.imageUrl}
                  alt={yacht.name}
                  width={150}
                  height={150}
                  loading="lazy"
                />
                <strong>{yacht.name}</strong>
                <span>{yacht.homePort}</span>
              </button>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
