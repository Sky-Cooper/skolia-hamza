import { useEffect, useMemo, useState } from 'react';
import { Eye, Trash2, Check, LogOut, X, Clock, User, Users, Hash, FileText } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { IconBtn, FormShell } from '../finance/shared';
import { fetchParentOptions } from '../finance/api';
import {
  fetchExitQueue, fetchAllExitQueue, createExitRequest, updateExitRequest, deleteExitRequest,
  fetchStudentOptions, EXIT_STATUSES,
  type ExitRequest, type Option, type FilterParams,
} from './api';

const TONE: Record<string, PillTone> = { WAITING: 'gold', APPROVED: 'navy', DISMISSED: 'teal', CANCELLED: 'slate' };
const LABEL = Object.fromEntries(EXIT_STATUSES.map((s) => [s.value, s.label]));
const dt = (s: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export function ExitQueuePage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [students, setStudents] = useState<Option[]>([]);
  const [all, setAll] = useState<ExitRequest[]>([]);
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [detail, setDetail] = useState<ExitRequest | null>(null);
  const [confirm, setConfirm] = useState<ExitRequest | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<ExitRequest>(
    (p) => fetchExitQueue(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => { fetchAllExitQueue().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return {
      waiting: all.filter((r) => r.status === 'WAITING').length,
      approved: all.filter((r) => r.status === 'APPROVED').length,
      dismissed: all.filter((r) => r.status === 'DISMISSED' && (r.dismissed_at ?? '').slice(0, 10) === today).length,
      total: all.length,
    };
  }, [all]);

  const setStatus = async (r: ExitRequest, status: string, label: string) => {
    setBusy(true);
    try { await updateExitRequest(r.id, { status }); fire('success', label); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Action impossible.'); }
    finally { setBusy(false); }
  };
  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteExitRequest(confirm.id); fire('success', 'Demande supprimée.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create ---------- */
  if (mode === 'create') {
    const rows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, required: true },
      { kind: 'custom', name: 'parent', render: ({ values, set }) => <ParentField student={String(values.student ?? '')} value={String(values.parent ?? '')} onChange={(v) => set('parent', v)} /> },
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Optionnel', rows: 2 },
    ];
    return (
      <FormShell title="Nouvelle demande de récupération" subtitle="Inscrire un élève dans la file de sortie pour remise à son parent." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={{}}
          submitLabel="Ajouter à la file" successMessage="Demande créée."
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (!v.parent) return 'Choisissez le parent qui récupère.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => { await createExitRequest({ student: Number(v.student), parent: Number(v.parent), notes: String(v.notes || '') }); }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const r = detail;
    return (
      <>
        <DetailView
          title={r.student_full_name} subtitle={r.parent_full_name || 'Récupération'} onBack={() => setDetail(null)} avatar={{ name: r.student_full_name }}
          badge={<>{r.verification_code && <Pill tone="navy"># {r.verification_code}</Pill>}<Pill tone={TONE[r.status] ?? 'slate'} dot>{LABEL[r.status] ?? r.status}</Pill></>}
          actions={<>
            {r.status === 'WAITING' && <button type="button" onClick={() => setStatus(r, 'APPROVED', 'Demande approuvée.')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><Check size={13} /> Approuver</button>}
            {(r.status === 'WAITING' || r.status === 'APPROVED') && <button type="button" onClick={() => setStatus(r, 'DISMISSED', 'Élève remis / déposé.')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><LogOut size={13} /> Marquer déposé</button>}
            {(r.status === 'WAITING' || r.status === 'APPROVED') && <button type="button" onClick={() => setStatus(r, 'CANCELLED', 'Demande annulée.')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><X size={13} /> Annuler</button>}
            <button type="button" onClick={() => setConfirm(r)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Récupération', fields: [
            { label: 'Élève', value: r.student_full_name, icon: <User size={15} /> },
            { label: 'Récupéré par', value: r.parent_full_name || '—', icon: <Users size={15} /> },
            { label: 'Code de vérification', value: r.verification_code || '—', icon: <Hash size={15} /> },
            { label: 'Demandé le', value: dt(r.requested_at), icon: <Clock size={15} /> },
            { label: 'Approuvé le', value: dt(r.approved_at) + (r.approved_by_full_name ? ` · ${r.approved_by_full_name}` : ''), icon: <Check size={15} /> },
            { label: 'Déposé le', value: dt(r.dismissed_at) + (r.dismissed_by_full_name ? ` · ${r.dismissed_by_full_name}` : ''), icon: <LogOut size={15} /> },
            { label: 'Notes', value: r.notes || '—', icon: <FileText size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer la demande" message={`Supprimer la demande pour ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<ExitRequest>[] = [
    { key: 'student', header: 'Élève', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, parent…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'parent', header: 'Récupéré par', width: '1.4fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.parent_full_name || '—'}</span> },
    { key: 'code', header: 'Code', width: '0.9fr', render: (r) => r.verification_code ? <span className="num t-text-2 text-[12px]">{r.verification_code}</span> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'req', header: 'Demandé le', width: '1.2fr', sort: 'requested_at', filter: { type: 'dateRange', keyFrom: 'requested_at_after', keyTo: 'requested_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{dt(r.requested_at)}</span> },
    { key: 'status', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'status', options: EXIT_STATUSES }, render: (r) => <Pill tone={TONE[r.status] ?? 'slate'} dot>{LABEL[r.status] ?? r.status}</Pill> },
    {
      key: 'actions', header: '', width: '150px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          {r.status === 'WAITING' && <IconBtn title="Approuver" tone="var(--teal)" onClick={() => setStatus(r, 'APPROVED', 'Demande approuvée.')}><Check size={15} /></IconBtn>}
          {(r.status === 'WAITING' || r.status === 'APPROVED') && <IconBtn title="Marquer déposé" tone="var(--role)" onClick={() => setStatus(r, 'DISMISSED', 'Élève remis / déposé.')}><LogOut size={15} /></IconBtn>}
          <IconBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="transport-sortie" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">File de sortie</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">La récupération des élèves à la sortie : approuver et marquer la dépose au parent.</p>
        </div>
        <AddButton label="Nouvelle demande" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="En attente" value={kpis.waiting} tone={kpis.waiting > 0 ? 'gold' : 'role'} />
        <KpiCard label="Approuvés" value={kpis.approved} tone="navy" />
        <KpiCard label="Déposés (aujourd’hui)" value={kpis.dismissed} tone="teal" />
        <KpiCard label="Total" value={kpis.total} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1000} emptyMessage={error ?? 'Aucune demande de récupération.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la demande" message={`Supprimer la demande pour ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/** Parent who collects — limited to the parents linked to the chosen student (backend requires the link). */
function ParentField({ student, value, onChange }: { student: string; value: string; onChange: (v: string) => void }) {
  const [opts, setOpts] = useState<Option[]>([]);
  useEffect(() => {
    const sid = Number(student);
    if (!Number.isFinite(sid) || sid <= 0) { setOpts([]); return; }
    let active = true;
    fetchParentOptions(sid).then((p) => active && setOpts(p.filter((o) => o.value != null && Number.isFinite(Number(o.value))))).catch(() => active && setOpts([]));
    return () => { active = false; };
  }, [student]);
  return <FormSelect label="Récupéré par (parent)" required value={value} onChange={onChange} options={opts} searchable placeholder={student ? (opts.length ? 'Parent de l’élève…' : 'Aucun parent lié à cet élève') : 'Choisissez l’élève d’abord…'} />;
}
