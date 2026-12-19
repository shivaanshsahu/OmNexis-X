import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { useTheme } from '../context/ThemeContext';

interface LocationPickerMapProps {
  latitude: number;
  longitude: number;
  accuracyM?: number;
  onChange: (lat: number, lng: number) => void;
}

export function LocationPickerMap({
  latitude,
  longitude,
  accuracyM = 8,
  onChange,
}: LocationPickerMapProps) {
  const { isDark } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 15,
      zoomControl: true,
    });

    tileRef.current = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: isDark ? 'civix-dark-tiles' : '',
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = tileRef.current?.getContainer();
    if (el) {
      el.classList.toggle('civix-dark-tiles', isDark);
    }
  }, [isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) markerRef.current.remove();
    if (circleRef.current) circleRef.current.remove();

    const accent = isDark ? '#00D5FF' : '#1D4ED8';
    const ring = isDark ? '#F4F7FC' : '#FFFFFF';

    circleRef.current = L.circle([latitude, longitude], {
      radius: Math.max(accuracyM, 4),
      color: accent,
      weight: 1.5,
      fillColor: accent,
      fillOpacity: 0.14,
    }).addTo(map);

    markerRef.current = L.circleMarker([latitude, longitude], {
      radius: 8,
      color: ring,
      weight: 2.5,
      fillColor: accent,
      fillOpacity: 1,
    })
      .bindTooltip('Pinned grievance location', { permanent: false })
      .addTo(map);

    map.panTo([latitude, longitude], { animate: true });
  }, [latitude, longitude, accuracyM, isDark]);

  return (
    <div className="relative h-64 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]">
      <div ref={containerRef} className="h-full w-full z-0" />
      <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[10px] font-medium text-[#1D4ED8] backdrop-blur-md dark:text-[#38BDF8]">
        Click map to place pin · ±{accuracyM}m accuracy
      </div>
    </div>
  );
}
