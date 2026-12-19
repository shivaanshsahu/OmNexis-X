import { useState } from 'react';
import {
  Check,
  Copy,
  Crosshair,
  ExternalLink,
  Loader2,
  Map as MapIcon,
  MapPin,
} from 'lucide-react';
import { LocationPickerMap } from './LocationPickerMap';

interface GoogleMapLocationCardProps {
  latitude: number;
  longitude: number;
  accuracyM: number;
  locationLabel: string;
  onChangeCoords: (lat: number, lng: number, accuracyM?: number) => void;
  onChangeLabel: (label: string) => void;
}

export function GoogleMapLocationCard({
  latitude,
  longitude,
  accuracyM,
  locationLabel,
  onChangeCoords,
  onChangeLabel,
}: GoogleMapLocationCardProps) {
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [viewMode, setViewMode] = useState<'google' | 'pin'>('google');

  const exactCoords = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
  const googleEmbedUrl = `https://maps.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}&z=17&output=embed`;
  const googleOpenUrl = `https://www.google.com/maps?q=${latitude.toFixed(6)},${longitude.toFixed(6)}`;

  const fetchLiveGps = () => {
    setGpsError(null);
    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported in this browser. Adjust the pin manually.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const acc = Math.round(pos.coords.accuracy * 10) / 10;
        onChangeCoords(lat, lng, acc);
        setLocating(false);
        setViewMode('google');

        // Honest reverse geocode via OpenStreetMap Nominatim (falls back to coords if blocked)
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18`,
            { headers: { Accept: 'application/json' } },
          );
          if (resp.ok) {
            const json = (await resp.json()) as { display_name?: string };
            if (json.display_name && !locationLabel.trim()) {
              onChangeLabel(json.display_name.slice(0, 180));
            }
          }
        } catch {
          // Leave user-provided label or coords untouched
        }
      },
      (err) => {
        setLocating(false);
        setGpsError(
          `GPS error (${err.message}). Allow location permission in your browser or use Fine-Tune Pin.`,
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  const copyCoords = async () => {
    try {
      await navigator.clipboard.writeText(exactCoords);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={locating}
            onClick={fetchLiveGps}
            className="btn-gradient-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
          >
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Crosshair className="h-3.5 w-3.5" />}
            {locating ? 'Getting Live GPS...' : 'Use Live GPS Location'}
          </button>

          <button
            type="button"
            onClick={() => void copyCoords()}
            className="m3-glass-pill inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] text-[#4CE1FF]"
          >
            {copied ? <Check className="h-3 w-3 text-[#22C98B]" /> : <Copy className="h-3 w-3" />}
            {exactCoords}
          </button>

          <span className="rounded-full border border-[#22C98B]/35 bg-[#22C98B]/12 px-2.5 py-1 font-mono text-[10px] text-[#52DBA7]">
            ±{accuracyM}m accuracy
          </span>
        </div>

        <a
          href={googleOpenUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="m3-glass-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-semibold text-[#F4F7FC] hover:text-[#00D5FF]"
        >
          <ExternalLink className="h-3 w-3" />
          Open in Google Maps
        </a>
      </div>

      {gpsError && (
        <p className="rounded-2xl border border-[#FFB547]/40 bg-[#FFB547]/10 px-3.5 py-2 text-xs text-[#FFE0A6]">
          {gpsError}
        </p>
      )}

      {/* Mode Switcher: Exact Google Map vs Fine-Tune Pin */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="m3-glass inline-flex rounded-full p-1">
          <button
            type="button"
            onClick={() => setViewMode('google')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold transition ${
              viewMode === 'google'
                ? 'bg-[#00D5FF]/20 text-[#00D5FF]'
                : 'text-[#94A6C8] hover:text-[#F4F7FC]'
            }`}
          >
            <MapIcon className="h-3 w-3" /> Exact Google Map
          </button>
          <button
            type="button"
            onClick={() => setViewMode('pin')}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[11px] font-semibold transition ${
              viewMode === 'pin'
                ? 'bg-[#00D5FF]/20 text-[#00D5FF]'
                : 'text-[#94A6C8] hover:text-[#F4F7FC]'
            }`}
          >
            <MapPin className="h-3 w-3" /> Fine-Tune Pin
          </button>
        </div>
        <span className="font-mono text-[10px] text-[#94A6C8]">
          {viewMode === 'google'
            ? 'Live Google Maps embed locked to exact coordinates'
            : 'Click map to nudge exact GPS pin coordinates'}
        </span>
      </div>

      {viewMode === 'google' ? (
        <div className="m3-glass-elevated overflow-hidden rounded-[24px] p-1.5">
          <iframe
            title="Exact Google Map Location"
            src={googleEmbedUrl}
            className="h-[300px] w-full rounded-[18px] border-0 bg-[#080F1F]"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      ) : (
        <LocationPickerMap
          latitude={latitude}
          longitude={longitude}
          accuracyM={accuracyM}
          onChange={(lat, lng) => onChangeCoords(lat, lng, accuracyM)}
        />
      )}
    </div>
  );
}
