import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Search, Loader2, X, MapPin } from 'lucide-react';

/** Casablanca — sensible default center for Moroccan schools. */
const DEFAULT = { lat: 33.5731, lng: -7.5898 };
const parse = (lat: string, lng: string) => {
  const la = Number(lat), ln = Number(lng);
  return lat !== '' && lng !== '' && Number.isFinite(la) && Number.isFinite(ln) ? { lat: la, lng: ln } : null;
};
const pinHtml = (color: string) =>
  `<svg width="30" height="30" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="1.5"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z"/><circle cx="12" cy="9" r="2.5" fill="white" stroke="none"/></svg>`;

/** Pick a point: click the map or drag the marker. `address` enables geocoding. */
export function MapPicker({ lat, lng, onChange, address }: { lat: string; lng: string; onChange: (lat: string, lng: string) => void; address?: string }) {
  const elRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const cbRef = useRef(onChange);
  cbRef.current = onChange;
  const [geocoding, setGeocoding] = useState(false);
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ label: string; lat: string; lon: string }[]>([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const start = parse(lat, lng) ?? DEFAULT;
    const map = L.map(elRef.current, { scrollWheelZoom: false }).setView([start.lat, start.lng], parse(lat, lng) ? 15 : 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
    const icon = L.divIcon({ className: 'skolia-pin', html: pinHtml('#1A7A6D'), iconSize: [30, 30], iconAnchor: [15, 28] });
    const marker = L.marker([start.lat, start.lng], { draggable: true, icon }).addTo(map);
    const emit = (p: L.LatLng) => cbRef.current(p.lat.toFixed(6), p.lng.toFixed(6));
    marker.on('dragend', () => emit(marker.getLatLng()));
    map.on('click', (e: L.LeafletMouseEvent) => { marker.setLatLng(e.latlng); emit(e.latlng); });
    mapRef.current = map; markerRef.current = marker;
    setTimeout(() => map.invalidateSize(), 80);
    return () => { map.remove(); mapRef.current = null; markerRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker in sync when the user types coordinates manually.
  useEffect(() => {
    const p = parse(lat, lng);
    if (p && markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([p.lat, p.lng]);
      mapRef.current.setView([p.lat, p.lng], Math.max(mapRef.current.getZoom(), 14));
    }
  }, [lat, lng]);

  const locateMe = () => {
    if (!navigator.geolocation) { setMsg('Géolocalisation indisponible.'); return; }
    setLocating(true); setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => { onChange(pos.coords.latitude.toFixed(6), pos.coords.longitude.toFixed(6)); setLocating(false); },
      () => { setMsg('Position refusée ou indisponible.'); setLocating(false); },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const runSearch = async () => {
    if (!query.trim()) return;
    setSearching(true); setMsg(null); setResults([]);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=6&countrycodes=ma`, { headers: { 'Accept-Language': 'fr' } });
      const data = (await res.json()) as { display_name: string; lat: string; lon: string }[];
      setResults(data.map((d) => ({ label: d.display_name, lat: d.lat, lon: d.lon })));
      if (!data.length) setMsg('Aucun résultat — affinez la recherche ou placez le point manuellement.');
    } catch { setMsg('Recherche indisponible.'); }
    finally { setSearching(false); }
  };
  const pickResult = (r: { label: string; lat: string; lon: string }) => {
    onChange(Number(r.lat).toFixed(6), Number(r.lon).toFixed(6));
    setResults([]); setQuery(r.label.split(',').slice(0, 2).join(',').trim());
  };

  const geocode = async () => {
    if (!address?.trim()) { setMsg('Saisissez d’abord une adresse.'); return; }
    setGeocoding(true); setMsg(null);
    try {
      const q = encodeURIComponent(`${address}, Maroc`);
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${q}&format=json&limit=1`, { headers: { 'Accept-Language': 'fr' } });
      const data = (await res.json()) as { lat: string; lon: string }[];
      if (data[0]) onChange(Number(data[0].lat).toFixed(6), Number(data[0].lon).toFixed(6));
      else setMsg('Adresse introuvable — placez le point manuellement.');
    } catch { setMsg('Recherche indisponible.'); }
    finally { setGeocoding(false); }
  };

  return (
    <div>
      {/* Free-text search */}
      <div className="relative mb-2">
        <div className="flex items-center gap-2">
          <div className="t-surface ring-focus flex flex-1 items-center gap-2 rounded-xl border t-border px-3 py-2.5">
            <Search size={14} className="t-text-3 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); runSearch(); } }}
              placeholder="Rechercher un lieu ou une adresse…"
              className="t-text w-full bg-transparent text-[13px] outline-none"
            />
            {query && <button type="button" onClick={() => { setQuery(''); setResults([]); }} className="t-text-3 hover:t-text"><X size={14} /></button>}
          </div>
          <button type="button" onClick={runSearch} disabled={searching || !query.trim()} className="ring-focus flex items-center gap-1.5 rounded-xl px-3 py-2.5 text-[12px] font-medium text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}>
            {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Rechercher
          </button>
        </div>
        {results.length > 0 && (
          <ul className="t-surface absolute z-[10] mt-1.5 max-h-56 w-full overflow-y-auto rounded-xl border t-border py-1 shadow-lg">
            {results.map((r, i) => (
              <li key={i}>
                <button type="button" onClick={() => pickResult(r)} className="t-hover flex w-full items-start gap-2 px-3 py-2 text-left text-[12.5px] transition">
                  <MapPin size={13} className="t-text-3 mt-0.5 shrink-0" /><span className="t-text-2">{r.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mb-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={geocode} disabled={geocoding} className="t-hover ring-focus flex items-center gap-1.5 rounded-lg border t-border px-2.5 py-1.5 text-[11.5px] font-medium transition disabled:opacity-60" style={{ color: 'var(--role)' }}>
          {geocoding ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />} Localiser l’adresse saisie
        </button>
        <button type="button" onClick={locateMe} disabled={locating} className="t-hover ring-focus flex items-center gap-1.5 rounded-lg border t-border px-2.5 py-1.5 text-[11.5px] font-medium transition disabled:opacity-60">
          {locating ? <Loader2 size={13} className="animate-spin" /> : <LocateFixed size={13} />} Ma position
        </button>
        <span className="t-text-3 text-[11px]">…ou cliquez sur la carte / déplacez le repère.</span>
      </div>
      <div ref={elRef} className="overflow-hidden rounded-xl border t-border" style={{ height: 280, zIndex: 0 }} />
      {msg && <p className="mt-1.5 text-[11px]" style={{ color: 'var(--rose)' }}>{msg}</p>}
    </div>
  );
}
