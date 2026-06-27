import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Eye, Pencil, Trash2, Heart, Droplet, AlertTriangle, Stethoscope, Phone, User, Syringe, Plus, FileText, CalendarDays, Maximize2, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  GridTable, Pill, DetailView, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import { StudentDetailView } from '../academic/MatieresAffectationPage';
import { fetchStudentProfile, type StudentProfileFull } from '../users/api';
import {
  fetchHealthRecords, fetchAllHealthRecords, fetchHealthRecord, createHealthRecord, updateHealthRecord, deleteHealthRecord,
  createVaccination, updateVaccination, deleteVaccination, fetchStudentOptions, BLOOD_TYPES,
  type HealthRecord, type Vaccination, type Option, type FilterParams,
} from './api';

const dt = (s?: string | null) => (s ? new Date(s).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

function Breadcrumb({ items }: { items: { label: string; onClick?: () => void }[] }) {
  return (
    <nav className="flex flex-wrap items-center gap-1.5 text-[12px]">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={13} className="t-text-3" />}
          {it.onClick ? <button type="button" onClick={it.onClick} className="t-text-3 hover:t-text transition">{it.label}</button> : <span className="t-text font-medium">{it.label}</span>}
        </span>
      ))}
    </nav>
  );
}
const BackBtn = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl border t-border transition"><ChevronLeft size={18} /></button>
);
function InfoCard({ title, rows }: { title: string; rows: { label: string; value: string; icon: ReactNode }[] }) {
  return (
    <div className="t-surface rounded-2xl border t-border p-4">
      <div className="t-text-3 mb-3 text-[11px] font-medium uppercase tracking-wide">{title}</div>
      <div className="flex flex-col gap-2.5">
        {rows.map((r, i) => (
          <div key={i} className="flex items-start gap-2.5">
            <span className="t-text-3 mt-0.5 shrink-0">{r.icon}</span>
            <div className="min-w-0">
              <div className="t-text-3 text-[11px]">{r.label}</div>
              <div className="t-text-2 whitespace-pre-wrap text-[13px]">{r.value}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HealthPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [students, setStudents] = useState<Option[]>([]);
  const [all, setAll] = useState<HealthRecord[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: HealthRecord }>('list');
  const [detail, setDetail] = useState<HealthRecord | null>(null);
  const [studentDetail, setStudentDetail] = useState<StudentProfileFull | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [confirm, setConfirm] = useState<HealthRecord | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<HealthRecord>(
    (p) => fetchHealthRecords(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => { fetchAllHealthRecords().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length,
    allergies: all.filter((r) => r.allergies.trim()).length,
    chronic: all.filter((r) => r.chronic_conditions.trim()).length,
    noEmergency: all.filter((r) => !r.emergency_contact_phone.trim() && !r.emergency_contact_name.trim()).length,
  }), [all]);

  const recordedIds = useMemo(() => new Set(all.map((r) => r.student)), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteHealthRecord(confirm.id); fire('success', 'Dossier supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  const openStudent = (id: number) => { setDetailLoading(true); fetchStudentProfile(id).then(setStudentDetail).catch(() => {}).finally(() => setDetailLoading(false)); };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const available = editing ? students : students.filter((s) => !recordedIds.has(s.value));
    const rows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: available.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, required: true, disabled: !!editing },
      [
        { kind: 'select', name: 'blood_type', label: 'Groupe sanguin', options: [{ value: '', label: '— Inconnu —' }, ...BLOOD_TYPES] },
        { kind: 'info', name: '_s', render: () => <div /> },
      ],
      { kind: 'textarea', name: 'allergies', label: 'Allergies', placeholder: 'Arachides, pénicilline…', rows: 2 },
      { kind: 'textarea', name: 'chronic_conditions', label: 'Maladies chroniques', placeholder: 'Asthme, diabète…', rows: 2 },
      { kind: 'textarea', name: 'medications', label: 'Traitements en cours', placeholder: 'Médicaments réguliers…', rows: 2 },
      [
        { kind: 'text', name: 'physician_name', label: 'Médecin traitant', placeholder: 'Dr. …', icon: Stethoscope },
        { kind: 'tel', name: 'physician_phone', label: 'Téléphone médecin', placeholder: '06 …', icon: Phone },
      ],
      [
        { kind: 'text', name: 'emergency_contact_name', label: 'Contact d’urgence', placeholder: 'Nom du contact', icon: User },
        { kind: 'tel', name: 'emergency_contact_phone', label: 'Téléphone d’urgence', placeholder: '06 …', icon: Phone },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Informations complémentaires…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le dossier santé' : 'Nouveau dossier santé'} subtitle={editing ? editing.student_full_name : 'Créer le dossier médical d’un élève.'} onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { student: String(editing.student), blood_type: editing.blood_type, allergies: editing.allergies, chronic_conditions: editing.chronic_conditions, medications: editing.medications, physician_name: editing.physician_name, physician_phone: editing.physician_phone, emergency_contact_name: editing.emergency_contact_name, emergency_contact_phone: editing.emergency_contact_phone, notes: editing.notes }
            : {}}
          submitLabel={editing ? 'Enregistrer' : 'Créer le dossier'} successMessage={editing ? 'Dossier mis à jour.' : 'Dossier créé.'}
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = {
              blood_type: String(v.blood_type || ''), allergies: String(v.allergies || ''), chronic_conditions: String(v.chronic_conditions || ''),
              medications: String(v.medications || ''), physician_name: String(v.physician_name || ''), physician_phone: String(v.physician_phone || ''),
              emergency_contact_name: String(v.emergency_contact_name || ''), emergency_contact_phone: String(v.emergency_contact_phone || ''), notes: String(v.notes || ''),
            };
            if (editing) await updateHealthRecord(editing.id, body); else await createHealthRecord({ student: Number(v.student), ...body });
          }}
        />
      </FormShell>
    );
  }

  if (studentDetail) return <StudentDetailView student={studentDetail} className={studentDetail.current_classroom_name ?? undefined} onBack={() => setStudentDetail(null)} />;

  if (detail) return <HealthDetail record={detail} loadingStudent={detailLoading} onBack={() => setDetail(null)} onEdit={(r) => setMode({ edit: r })} onDelete={(r) => setConfirm(r)} onOpenStudent={() => openStudent(detail.student)} fire={fire}
    confirmSlot={<ConfirmDialog open={!!confirm} title="Supprimer le dossier" message={`Supprimer le dossier santé de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />}
    toastSlot={toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>} />;

  const yesNo = (s: string, tone: 'rose' | 'gold') => s.trim() ? <Pill tone={tone} dot>Oui</Pill> : <span className="t-text-3 text-[12px]">—</span>;

  const columns: Column<HealthRecord>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, allergie…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'blood', header: 'Groupe', width: '0.8fr', sort: 'blood_type', filter: { type: 'select', key: 'blood_type', options: BLOOD_TYPES }, render: (r) => r.blood_type ? <span className="num inline-flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: 'var(--rose)' }}><Droplet size={12} />{r.blood_type}</span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'allergies', header: 'Allergies', width: '0.9fr', render: (r) => yesNo(r.allergies, 'rose') },
    { key: 'chronic', header: 'Chronique', width: '0.9fr', render: (r) => yesNo(r.chronic_conditions, 'gold') },
    { key: 'physician', header: 'Médecin', width: '1.2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.physician_name || '—'}</span> },
    { key: 'emergency', header: 'Contact urgence', width: '1.2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.emergency_contact_phone || r.emergency_contact_name || '—'}</span> },
    { key: 'vacc', header: 'Vaccins', width: '0.7fr', align: 'right', render: (r) => <span className="num t-text-2 inline-flex items-center gap-1 text-[12px]"><Syringe size={11} />{r.vaccinations.length}</span> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (r) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="sante-dossiers" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Dossiers santé</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les dossiers médicaux des élèves et leur suivi vaccinal.</p>
        </div>
        <AddButton label="Nouveau dossier" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Dossiers médicaux" value={kpis.total} tone="navy" />
        <KpiCard label="Avec allergies" value={kpis.allergies} tone={kpis.allergies > 0 ? 'rose' : 'role'} />
        <KpiCard label="Maladies chroniques" value={kpis.chronic} tone="gold" />
        <KpiCard label="Sans contact d’urgence" value={kpis.noEmergency} tone={kpis.noEmergency > 0 ? 'rose' : 'teal'} />
      </KpiGrid>

      <GridTable loading={loading || detailLoading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1180} emptyMessage={error ?? 'Aucun dossier santé.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le dossier" message={`Supprimer le dossier santé de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/* ------------------------------ Record detail ------------------------------ */
function HealthDetail({ record, loadingStudent, onBack, onEdit, onDelete, onOpenStudent, fire, confirmSlot, toastSlot }: {
  record: HealthRecord; loadingStudent: boolean; onBack: () => void; onEdit: (r: HealthRecord) => void; onDelete: (r: HealthRecord) => void;
  onOpenStudent: () => void; fire: (t: ToastType, m: string) => void; confirmSlot: ReactNode; toastSlot: ReactNode;
}) {
  const r = record;
  const [vacs, setVacs] = useState<Vaccination[]>(record.vaccinations);
  const [vmode, setVmode] = useState<'list' | 'create' | { edit: Vaccination }>('list');
  const [vdetail, setVdetail] = useState<Vaccination | null>(null);
  const [vfilters, setVfilters] = useState<FilterValues>({});
  const [removeVac, setRemoveVac] = useState<Vaccination | null>(null);

  const reloadVacs = () => fetchHealthRecord(record.id).then((rec) => setVacs(rec.vaccinations)).catch(() => {});
  const delVac = async () => {
    if (!removeVac) return;
    try { await deleteVaccination(removeVac.id); setRemoveVac(null); setVdetail(null); reloadVacs(); fire('success', 'Vaccin supprimé.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
  };

  const upcoming = useMemo(() => vacs.filter((v) => v.next_due_on && new Date(v.next_due_on) >= new Date()).length, [vacs]);
  const filteredVacs = useMemo(() => {
    const f = vfilters;
    return vacs.filter((v) => !f.search || v.vaccine_name.toLowerCase().includes(String(f.search).toLowerCase()));
  }, [vacs, vfilters]);

  // Add / edit a vaccine — reuse the standard creation component.
  if (vmode !== 'list') {
    const editing = typeof vmode === 'object' ? vmode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'vaccine_name', label: 'Nom du vaccin', placeholder: 'BCG, ROR, Hépatite B…', icon: Syringe, required: true },
      [
        { kind: 'number', name: 'dose_number', label: 'Numéro de dose', placeholder: '1', icon: Syringe },
        { kind: 'info', name: '_s', render: () => <div /> },
      ],
      [
        { kind: 'date', name: 'administered_on', label: 'Administré le' },
        { kind: 'date', name: 'next_due_on', label: 'Prochain rappel' },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Lot, réaction, observations…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le vaccin' : 'Nouveau vaccin'} subtitle={r.student_full_name} onBack={() => setVmode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { vaccine_name: editing.vaccine_name, dose_number: String(editing.dose_number), administered_on: editing.administered_on ?? '', next_due_on: editing.next_due_on ?? '', notes: editing.notes } : { dose_number: '1' }}
          submitLabel={editing ? 'Enregistrer' : 'Ajouter le vaccin'} successMessage={editing ? 'Vaccin mis à jour.' : 'Vaccin ajouté.'}
          validate={(v) => { if (!v.vaccine_name) return 'Saisissez le nom du vaccin.'; return null; }}
          onCancel={() => setVmode('list')} onSuccess={() => { setVmode('list'); reloadVacs(); }}
          onSubmit={async (v) => {
            const body = { vaccine_name: String(v.vaccine_name), dose_number: Number(v.dose_number || 1), administered_on: v.administered_on ? String(v.administered_on) : null, next_due_on: v.next_due_on ? String(v.next_due_on) : null, notes: String(v.notes || '') };
            if (editing) await updateVaccination(editing.id, body); else await createVaccination({ health_record: record.id, ...body });
          }}
        />
      </FormShell>
    );
  }

  // Vaccine detail.
  if (vdetail) {
    const v = vdetail;
    const due = v.next_due_on ? new Date(v.next_due_on) >= new Date() : false;
    return (
      <>
        <DetailView
          title={v.vaccine_name} subtitle={`${r.student_full_name} · dose ${v.dose_number}`} onBack={() => setVdetail(null)} avatar={{ name: v.vaccine_name }}
          badge={<Pill tone={due ? 'gold' : 'teal'} dot>{due ? 'Rappel à venir' : 'À jour'}</Pill>}
          actions={<>
            <button type="button" onClick={() => { setVdetail(null); setVmode({ edit: v }); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setRemoveVac(v)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Vaccination', fields: [
            { label: 'Vaccin', value: v.vaccine_name, icon: <Syringe size={15} /> },
            { label: 'Numéro de dose', value: String(v.dose_number), icon: <Syringe size={15} /> },
            { label: 'Administré le', value: dt(v.administered_on), icon: <CalendarDays size={15} /> },
            { label: 'Prochain rappel', value: dt(v.next_due_on), icon: <CalendarDays size={15} /> },
            { label: 'Notes', value: v.notes || '—', icon: <FileText size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!removeVac} title="Supprimer le vaccin" message={`Supprimer « ${removeVac?.vaccine_name} » ?`} tone="danger" confirmLabel="Supprimer" onConfirm={delVac} onCancel={() => setRemoveVac(null)} />
        {confirmSlot}{toastSlot}
      </>
    );
  }

  const columns: Column<Vaccination>[] = [
    { key: 'name', header: 'Vaccin', width: '1.8fr', sortClient: (a, b) => a.vaccine_name.localeCompare(b.vaccine_name), filter: { type: 'search', key: 'search', placeholder: 'Nom du vaccin…' }, render: (v) => <span className="flex items-center gap-2"><Syringe size={14} className="t-text-3" /><span className="t-text text-[13px] font-medium">{v.vaccine_name}</span></span> },
    { key: 'dose', header: 'Dose', width: '0.7fr', render: (v) => <span className="num t-text-2 text-[12px]">{v.dose_number}</span> },
    { key: 'admin', header: 'Administré le', width: '1.1fr', sortClient: (a, b) => (a.administered_on ?? '').localeCompare(b.administered_on ?? ''), render: (v) => <span className="num t-text-2 text-[12px]">{dt(v.administered_on)}</span> },
    { key: 'due', header: 'Prochain rappel', width: '1.1fr', sortClient: (a, b) => (a.next_due_on ?? '').localeCompare(b.next_due_on ?? ''), render: (v) => v.next_due_on ? <span className="num text-[12px] font-medium" style={{ color: new Date(v.next_due_on) >= new Date() ? 'var(--gold)' : 'var(--teal)' }}>{dt(v.next_due_on)}</span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'notes', header: 'Notes', width: '1.4fr', render: (v) => <span className="t-text-3 truncate text-[12px]">{v.notes || '—'}</span> },
    { key: 'actions', header: '', width: '92px', align: 'right', render: (v) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail" onClick={() => setVdetail(v)}><Eye size={15} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setRemoveVac(v)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="sante-dossiers" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Dossiers santé', onClick: onBack }, { label: r.student_full_name }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <Avatar name={r.student_full_name} size={40} />
        <div>
          <h1 className="t-text text-[22px] font-semibold">{r.student_full_name}</h1>
          <p className="t-text-3 text-[12.5px]">Dossier médical{r.physician_name ? ` · ${r.physician_name}` : ''}</p>
        </div>
        {r.blood_type && <Pill tone="rose" dot>{r.blood_type}</Pill>}
        {r.allergies.trim() && <Pill tone="rose"><AlertTriangle size={11} /> Allergies</Pill>}
        {r.chronic_conditions.trim() && <Pill tone="gold">Maladie chronique</Pill>}
        <div className="flex-1" />
        <button type="button" onClick={onOpenStudent} disabled={loadingStudent} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition disabled:opacity-60" style={{ color: 'var(--navy)' }}><Maximize2 size={13} /> {loadingStudent ? 'Chargement…' : 'Dossier élève'}</button>
        <button type="button" onClick={() => onEdit(r)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={() => onDelete(r)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </section>

      <KpiGrid>
        <KpiCard label="Vaccins" value={vacs.length} tone="navy" />
        <KpiCard label="Groupe sanguin" value={r.blood_type || '—'} tone="rose" />
        <KpiCard label="Rappels à venir" value={upcoming} tone="gold" />
        <KpiCard label="Allergies" value={r.allergies.trim() ? 'Oui' : 'Non'} tone={r.allergies.trim() ? 'rose' : 'teal'} />
      </KpiGrid>

      <div className="mb-5 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <InfoCard title="Informations médicales" rows={[
          { label: 'Allergies', value: r.allergies || '—', icon: <AlertTriangle size={15} /> },
          { label: 'Maladies chroniques', value: r.chronic_conditions || '—', icon: <Heart size={15} /> },
          { label: 'Traitements en cours', value: r.medications || '—', icon: <FileText size={15} /> },
        ]} />
        <InfoCard title="Contacts & notes" rows={[
          { label: 'Médecin traitant', value: `${r.physician_name || '—'}${r.physician_phone ? ` · ${r.physician_phone}` : ''}`, icon: <Stethoscope size={15} /> },
          { label: 'Contact d’urgence', value: `${r.emergency_contact_name || '—'}${r.emergency_contact_phone ? ` · ${r.emergency_contact_phone}` : ''}`, icon: <Phone size={15} /> },
          { label: 'Notes', value: r.notes || '—', icon: <FileText size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><Syringe size={16} className="t-text-3" /> Vaccinations <span className="t-text-3 ml-1 text-[13px] font-normal">{vacs.length}</span></h2>
        <button type="button" onClick={() => setVmode('create')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Ajouter un vaccin</button>
      </div>

      <GridTable loading={false} data={filteredVacs} rowKey={(v) => v.id} columns={columns} onRowClick={(v) => setVdetail(v)} filters={vfilters} onFiltersChange={setVfilters} minWidth={860} emptyMessage={vacs.length ? 'Aucun vaccin ne correspond aux filtres.' : 'Aucun vaccin enregistré. Ajoutez-en un.'} />

      <ConfirmDialog open={!!removeVac} title="Supprimer le vaccin" message={`Supprimer « ${removeVac?.vaccine_name} » ?`} tone="danger" confirmLabel="Supprimer" onConfirm={delVac} onCancel={() => setRemoveVac(null)} />
      {confirmSlot}
      {toastSlot}
    </div>
  );
}
