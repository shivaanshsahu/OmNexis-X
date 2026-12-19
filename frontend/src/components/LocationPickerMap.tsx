import { useEffect, useRef } from 'react';
import L from 'leaflet';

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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.CircleMarker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [latitude, longitude],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      className: 'civix-dark-tiles',
    }).addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (markerRef.current) markerRef.current.remove();
    if (circleRef.current) circleRef.current.remove();

    circleRef.current = L.circle([latitude, longitude], {
      radius: Math.max(accuracyM, 4),
      color: '#00D5FF',
      weight: 1,
      fillColor: '#00D5FF',
      fillOpacity: 0.14,
    }).addTo(map);

    markerRef.current = L.circleMarker([latitude, longitude], {
      radius: 8,
      color: '#F4F7FC',
      weight: 2.5,
      fillColor: '#00D5FF',
      fillOpacity: 1,
    })
      .bindTooltip('Pinned grievance location', { permanent: false })
      .addTo(map);

    map.panTo([latitude, longitude], { animate: true });
  }, [latitude, longitude, accuracyM]);

  return (
    <div className="relative h-64 overflow-hidden rounded-xl border border-white/15 bg-[#080F1F]">
      <div ref={containerRef} className="h-full w-full z-0" />
      <div className="pointer-events-none absolute bottom-2 left-2 z-[400] rounded-lg border border-[#00D5FF]/35 bg-[#080F1F]/85 px-2.5 py-1 font-mono text-[10px] text-[#00D5FF] backdrop-blur-md">
        Click map to place pin · ±{accuracyM}m accuracy
      </div>
    </div>
  );
}
