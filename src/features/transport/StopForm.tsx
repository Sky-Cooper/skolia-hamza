import { MapPin, Building2, Hash, Navigation } from 'lucide-react';
import { EntityForm, type EntityRow } from '../../components/ui';
import { FormShell } from '../finance/shared';
import { MapPicker } from './MapPicker';
import { createStop, updateStop, type BusStop } from './api';

/** Reusable arrêt (bus-stop) form with the map picker. Used by the Arrêts page
 *  and by the bus detail ("Ajouter un arrêt"). */
export function StopForm({ editing, onCancel, onSuccess }: { editing?: BusStop | null; onCancel: () => void; onSuccess: () => void }) {
  const rows: EntityRow[] = [
    { kind: 'text', name: 'name', label: 'Nom de l’arrêt', placeholder: 'Place de la gare', icon: MapPin, required: true },
    { kind: 'text', name: 'address', label: 'Adresse', placeholder: 'Optionnel', icon: Building2 },
    [
      { kind: 'text', name: 'city', label: 'Ville', placeholder: 'Casablanca', icon: Building2 },
      { kind: 'text', name: 'postal_code', label: 'Code postal', placeholder: 'Optionnel', icon: Hash },
    ],
    {
      kind: 'custom', name: '_geo',
      render: ({ values, set }) => (
        <GeoField lat={String(values.latitude ?? '')} lng={String(values.longitude ?? '')} address={String(values.address ?? '')} onChange={(la, ln) => { set('latitude', la); set('longitude', ln); }} />
      ),
    },
    [
      { kind: 'number', name: 'geo_radius_meters', label: 'Rayon géo (m)', placeholder: '50', icon: Navigation },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ],
  ];
  return (
    <FormShell title={editing ? 'Modifier l’arrêt' : 'Nouvel arrêt'} subtitle="Un point de ramassage / dépose utilisé par les trajets." onBack={onCancel}>
      <EntityForm
        rows={rows}
        initial={editing ? { name: editing.name, address: editing.address, city: editing.city, postal_code: editing.postal_code, latitude: editing.latitude ?? '', longitude: editing.longitude ?? '', geo_radius_meters: editing.geo_radius_meters ? String(editing.geo_radius_meters) : '', is_active: String(editing.is_active) } : { is_active: 'true' }}
        submitLabel={editing ? 'Enregistrer' : 'Créer l’arrêt'} successMessage={editing ? 'Arrêt mis à jour.' : 'Arrêt créé.'}
        onCancel={onCancel} onSuccess={onSuccess}
        onSubmit={async (v) => {
          const body = {
            name: String(v.name), address: String(v.address || ''), city: String(v.city || ''), postal_code: String(v.postal_code || ''),
            latitude: v.latitude ? String(v.latitude) : null, longitude: v.longitude ? String(v.longitude) : null,
            geo_radius_meters: v.geo_radius_meters ? Number(v.geo_radius_meters) : null, is_active: v.is_active === 'true',
          };
          if (editing) await updateStop(editing.id, body); else await createStop(body);
        }}
      />
    </FormShell>
  );
}

/* Coordinates: type them manually, or place the point on the map (kept in sync). */
function GeoField({ lat, lng, address, onChange }: { lat: string; lng: string; address: string; onChange: (lat: string, lng: string) => void }) {
  return (
    <div>
      <div className="mb-3 grid grid-cols-2 gap-3">
        <CoordInput label="Latitude" value={lat} onChange={(v) => onChange(v, lng)} placeholder="33.5731" />
        <CoordInput label="Longitude" value={lng} onChange={(v) => onChange(lat, v)} placeholder="-7.5898" />
      </div>
      <MapPicker lat={lat} lng={lng} address={address} onChange={onChange} />
    </div>
  );
}
function CoordInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div>
      <label className="t-text-3 mb-1.5 block text-[11px] font-medium tracking-wide uppercase">{label}</label>
      <div className="t-surface flex items-center gap-2 rounded-xl border t-border px-3 py-2.5">
        <Navigation size={14} className="t-text-3 shrink-0" />
        <input type="number" step="any" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="t-text w-full bg-transparent text-[13px] outline-none" />
      </div>
    </div>
  );
}
