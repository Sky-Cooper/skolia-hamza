import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapPoint { lat: number; lng: number; label: string; sub?: string }
const DEFAULT: [number, number] = [33.5731, -7.5898]; // Casablanca

const dotIcon = (color: string, size = 12) =>
  L.divIcon({ className: '', html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid white;box-shadow:0 1px 4px rgba(0,0,0,.35)"></span>`, iconSize: [size, size], iconAnchor: [size / 2, size / 2] });
const pinIcon = (color: string) =>
  L.divIcon({ className: '', html: `<svg width="26" height="26" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.5" fill="white" stroke="none"/></svg>`, iconSize: [26, 26], iconAnchor: [13, 24] });
const busIcon = (color: string) =>
  L.divIcon({ className: '', html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;background:${color};border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4)"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M4 6h16v9H4z"/><path d="M4 11h16M8 15v2M16 15v2"/></svg></div>`, iconSize: [28, 28], iconAnchor: [14, 14] });

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c] as string));

/** Read-only map plotting stops (teal pins), student homes (navy dots) and live buses (gold). */
export function TransportMap({ stops, students, buses, height = 460 }: { stops: MapPoint[]; students: MapPoint[]; buses: MapPoint[]; height?: number }) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, { scrollWheelZoom: true }).setView(DEFAULT, 11);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 80);
    return () => { map.remove(); mapRef.current = null; layerRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current, group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();
    const bounds: [number, number][] = [];
    const add = (pts: MapPoint[], icon: L.DivIcon) => pts.forEach((p) => {
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;
      L.marker([p.lat, p.lng], { icon }).bindPopup(`<b>${esc(p.label)}</b>${p.sub ? `<br>${esc(p.sub)}` : ''}`).addTo(group);
      bounds.push([p.lat, p.lng]);
    });
    add(students, dotIcon('#1E2A78', 11));
    add(stops, pinIcon('#1A7A6D'));
    add(buses, busIcon('#C99A3B'));
    if (bounds.length) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    setTimeout(() => map.invalidateSize(), 60);
  }, [stops, students, buses]);

  return <div ref={elRef} className="overflow-hidden rounded-2xl border t-border" style={{ height, zIndex: 0 }} />;
}
