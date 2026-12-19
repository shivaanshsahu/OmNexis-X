import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Grievance, RoadReference } from '../types/contract';
import { STATUS_META } from '../utils/status';
import { cn } from '../utils/cn';

interface MapViewProps {
  grievances: Grievance[];
  selectedId?: string | null;
  roadReference?: RoadReference | null;
  showHeatmap?: boolean;
  heightClass?: string;
  onSelectGrievance?: (g: Grievance) => void;
  className?: string;
}

export function MapView({
  grievances,
  selectedId,
  roadReference,
  showHeatmap = false,
  heightClass = 'h-[420px]',
  onSelectGrievance,
  className,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [18.522, 73.856],
      zoom: 13,
      zoomControl: true,
      preferCanvas: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
      opacity: 0.92,
      className: 'civix-dark-tiles',
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Optional road centerline reference (school-entrance North vs South gate check)
    if (roadReference && roadReference.centerline.length > 1) {
      L.polyline(roadReference.centerline, {
        color: '#00D5FF',
        weight: 4,
        dashArray: '8 6',
        opacity: 0.85,
      })
        .bindTooltip(`Centerline: ${roadReference.name}`, { sticky: true })
        .addTo(group);

      roadReference.landmark_points?.forEach((pt) => {
        const isNorth = pt.side === 'NORTH' || pt.side === 'SIDE_A';
        L.circleMarker([pt.lat, pt.lng], {
          radius: 9,
          color: isNorth ? '#22C98B' : '#FF5B6E',
          weight: 2,
          fillColor: isNorth ? '#22C98B' : '#FF5B6E',
          fillOpacity: 0.35,
        })
          .bindTooltip(`${pt.label} (${pt.side})`, { permanent: false })
          .addTo(group);
      });
    }

    // Optional heatmap intensity layer (layered translucent radial circles)
    if (showHeatmap) {
      grievances.forEach((g) => {
        const intensity =
          g.status === 'DISPUTED' || g.status === 'ESCALATED' || g.priority === 'CRITICAL'
            ? { color: '#FF5B6E', radius: 520, op: 0.22 }
            : g.status === 'PENDING_VERIFICATION' || g.priority === 'HIGH'
              ? { color: '#FFB547', radius: 420, op: 0.17 }
              : { color: '#00D5FF', radius: 340, op: 0.14 };

        L.circle([g.latitude, g.longitude], {
          radius: intensity.radius,
          stroke: false,
          fillColor: intensity.color,
          fillOpacity: intensity.op,
        }).addTo(group);

        L.circle([g.latitude, g.longitude], {
          radius: intensity.radius * 0.45,
          stroke: false,
          fillColor: intensity.color,
          fillOpacity: intensity.op * 1.45,
        }).addTo(group);
      });
    }

    // Custom glowing status markers
    const latLngs: L.LatLngExpression[] = [];
    grievances.forEach((g) => {
      latLngs.push([g.latitude, g.longitude]);
      const meta = STATUS_META[g.status] ?? STATUS_META.OPEN;
      const isSelected = g.id === selectedId;
      const size = isSelected ? 20 : 14;

      const icon = L.divIcon({
        className: 'civix-marker-icon',
        html: `<div style="position:relative;width:${size}px;height:${size}px;">
          <span style="position:absolute;inset:-5px;border-radius:999px;background:${meta.color};opacity:${isSelected ? 0.35 : 0.22};"></span>
          <span style="position:relative;display:block;width:${size}px;height:${size}px;border-radius:999px;background:${meta.color};border:2px solid #F4F7FC;box-shadow:0 0 14px ${meta.color};"></span>
        </div>`,
        iconSize: [size, size],
        iconAnchor: [size / 2, size / 2],
      });

      const marker = L.marker([g.latitude, g.longitude], { icon }).addTo(group);
      marker.bindPopup(
        `<div style="min-width:200px;">
          <div style="font-family:JetBrains Mono,monospace;font-size:10px;color:${meta.color};font-weight:700;">${g.id} · ${meta.label.toUpperCase()}</div>
          <div style="font-weight:600;font-size:13px;color:#F4F7FC;margin-top:4px;line-height:1.3;">${g.title}</div>
          <div style="font-size:11px;color:#94A6C8;margin-top:4px;">${g.location_label ?? g.department}</div>
          <div style="font-family:JetBrains Mono,monospace;font-size:10px;color:#C6D3EA;margin-top:6px;">Side: ${g.side_of_road}${g.gate_label ? ` · ${g.gate_label}` : ''}</div>
        </div>`,
      );
      if (onSelectGrievance) {
        marker.on('click', () => onSelectGrievance(g));
      }
    });

    if (latLngs.length === 1) {
      map.setView(latLngs[0], roadReference ? 17 : 15, { animate: false });
    } else if (latLngs.length > 1) {
      const bounds = L.latLngBounds(latLngs);
      map.fitBounds(bounds.pad(0.22), { maxZoom: 15, animate: false });
    }
  }, [grievances, selectedId, roadReference, showHeatmap, onSelectGrievance]);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-white/12 bg-[#080F1F]',
        heightClass,
        className,
      )}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
}
