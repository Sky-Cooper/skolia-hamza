import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, PackageSearch, MapPin, CalendarDays, User, GraduationCap, FileText, Check } from 'lucide-react';
import {
  GridTable, Pill, DetailView, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import {
  fetchLostFound, fetchAllLostFound, createLostFound, updateLostFound, deleteLostFound, fetchStudentOptions,
  LF_STATUS, type LostFoundItem, type Option, type FilterParams,
} from './api';

const SL = Object.fromEntries(LF_STATUS.map((s) => [s.value, s.label]));
const TONE: Record<string, PillTone> = { FOUND: 'gold', CLAIMED: 'teal', ARCHIVED: 'slate' };

export function LostFoundPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [students, setStudents] = useState<Option[]>([]);
  const [all, setAll] = useState<LostFoundItem[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: LostFoundItem }>('list');
  const [detail, setDetail] = useState<LostFoundItem | null>(null);
  const [confirm, setConfirm] = useState<LostFoundItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<LostFoundItem>(
    (p) => fetchLostFound(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => { fetchAllLostFound().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    found: all.filter((i) => i.status === 'FOUND').length,
    claimed: all.filter((i) => i.status === 'CLAIMED').length,
    archived: all.filter((i) => i.status === 'ARCHIVED').length,
    total: all.length,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteLostFound(confirm.id); fire('success', 'Objet supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };
  const setStatus = async (i: LostFoundItem, status: string) => {
    try { const u = await updateLostFound(i.id, { status }); setDetail(u); fire('success', 'Statut mis à jour.'); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Objet', placeholder: 'Gourde bleue, trousse…', icon: PackageSearch, required: true },
      [
        { kind: 'text', name: 'found_location', label: 'Lieu', placeholder: 'Cour, salle 12…', icon: MapPin },
        { kind: 'date', name: 'found_at', label: 'Trouvé le' },
      ],
      [
        { kind: 'select', name: 'student', label: 'Élève concerné', options: [{ value: '', label: '— Inconnu —' }, ...students.map((s) => ({ value: String(s.value), label: s.label }))], searchable: true },
        { kind: 'select', name: 'status', label: 'Statut', options: LF_STATUS },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Couleur, marque, détails…', rows: 3 },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’objet' : 'Nouvel objet trouvé'} subtitle="Objets perdus / trouvés." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, found_location: editing.found_location, found_at: editing.found_at ? editing.found_at.slice(0, 10) : '', student: editing.student ? String(editing.student) : '', status: editing.status, description: editing.description }
            : { status: 'FOUND', found_at: new Date().toISOString().slice(0, 10) }}
          submitLabel={editing ? 'Enregistrer' : 'Enregistrer'} successMessage={editing ? 'Objet mis à jour.' : 'Objet enregistré.'}
          validate={(v) => (!v.title ? "Saisissez l'objet." : null)}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { title: String(v.title), found_location: String(v.found_location || ''), found_at: v.found_at ? `${String(v.found_at)}T12:00:00` : null, student: v.student ? Number(v.student) : null, status: String(v.status), description: String(v.description || '') };
            if (editing) await updateLostFound(editing.id, body); else await createLostFound(body);
          }}
        />
      </FormShell>
    );
  }

  if (detail) {
    const i = detail;
    return (
      <>
        <DetailView
          title={i.title} subtitle={i.found_location || 'Objet trouvé'} onBack={() => setDetail(null)} avatar={{ name: i.title }}
          badge={<Pill tone={TONE[i.status] ?? 'slate'} dot>{SL[i.status] ?? i.status}</Pill>}
          actions={<>
            {i.status === 'FOUND' && <button type="button" onClick={() => setStatus(i, 'CLAIMED')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><Check size={13} /> Marquer récupéré</button>}
            <button type="button" onClick={() => setMode({ edit: i })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(i)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Objet', fields: [
            { label: 'Lieu', value: i.found_location || '—', icon: <MapPin size={15} /> },
            { label: 'Trouvé le', value: i.found_at ? fmtDate(i.found_at) : '—', icon: <CalendarDays size={15} /> },
            { label: 'Élève concerné', value: i.student_full_name || '—', icon: <GraduationCap size={15} /> },
            { label: 'Signalé par', value: i.reported_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Récupéré par', value: i.claimed_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Description', value: i.description || '—', icon: <FileText size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer l’objet" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<LostFoundItem>[] = [
    { key: 'title', header: 'Objet', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Objet, lieu…' }, render: (i) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><PackageSearch size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{i.title}</span><span className="t-text-3 block truncate text-[11px]">{i.found_location || '—'}</span></span>
      </span>
    ) },
    { key: 'student', header: 'Élève', width: '1.2fr', render: (i) => <span className="t-text-2 truncate text-[12px]">{i.student_full_name || '—'}</span> },
    { key: 'found', header: 'Trouvé le', width: '1.1fr', render: (i) => <span className="num t-text-2 text-[12px]">{i.found_at ? fmtDate(i.found_at) : '—'}</span> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: LF_STATUS }, render: (i) => <Pill tone={TONE[i.status] ?? 'slate'} dot>{SL[i.status] ?? i.status}</Pill> },
    { key: 'created', header: 'Signalé le', width: '1fr', sort: 'created_at', render: (i) => <span className="num t-text-3 text-[12px]">{fmtDate(i.created_at)}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (i) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail" onClick={() => setDetail(i)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: i })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(i)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="etab-objets" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Objets trouvés</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les objets perdus et trouvés de l’établissement.</p>
        </div>
        <AddButton label="Nouvel objet" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="À récupérer" value={kpis.found} tone="gold" />
        <KpiCard label="Récupérés" value={kpis.claimed} tone="teal" />
        <KpiCard label="Archivés" value={kpis.archived} tone="default" />
        <KpiCard label="Total" value={kpis.total} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(i) => setDetail(i)} filters={filters} onFiltersChange={setFilters} minWidth={1100} emptyMessage={error ?? 'Aucun objet trouvé.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’objet" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
