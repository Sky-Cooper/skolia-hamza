import { useEffect, useState } from 'react';
import { Pencil, Trash2, CheckSquare, MapPin } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError, fetchCount } from '../../lib/api';
import { FormShell, IconBtn } from '../finance/shared';
import {
  fetchTodos, createTodo, updateTodo, deleteTodo,
  TODO_STATUS, TODO_PRIORITY, type StaffTodo, type FilterParams,
} from './api';

const PL = Object.fromEntries(TODO_PRIORITY.map((p) => [p.value, p.label]));
const PRIO_TONE: Record<string, PillTone> = { LOW: 'slate', MEDIUM: 'navy', HIGH: 'gold', URGENT: 'rose' };
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
const dOf = (s?: string | null) => (s ? s.slice(0, 10) : '');
const tOf = (s?: string | null) => (s ? new Date(s).toTimeString().slice(0, 5) : '');
const combine = (date: unknown, time: unknown, end = false) => (date ? `${String(date)}T${time ? String(time) : (end ? '23:59' : '00:00')}:00` : null);

export function TodosPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [kpis, setKpis] = useState({ todo: 0, progress: 0, done: 0, urgent: 0 });
  const [mode, setMode] = useState<'list' | 'create' | { edit: StaffTodo }>('list');
  const [confirm, setConfirm] = useState<StaffTodo | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<StaffTodo>(
    (p) => fetchTodos(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    const p = '/staff-todos/';
    Promise.all([
      fetchCount(p, { status: 'TODO' }), fetchCount(p, { status: 'IN_PROGRESS' }), fetchCount(p, { status: 'DONE' }),
      fetchCount(p, { priority: 'URGENT', status: 'TODO' }), fetchCount(p, { priority: 'URGENT', status: 'IN_PROGRESS' }),
    ]).then(([todo, progress, done, uTodo, uProg]) => setKpis({ todo, progress, done, urgent: uTodo + uProg })).catch(() => {});
  }, [bump]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteTodo(confirm.id); fire('success', 'Tâche supprimée.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };
  const setStatus = async (t: StaffTodo, status: string) => {
    try { await updateTodo(t.id, { status }); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Préparer le conseil de classe…', icon: CheckSquare, required: true },
      [
        { kind: 'select', name: 'priority', label: 'Priorité', options: TODO_PRIORITY, required: true },
        { kind: 'select', name: 'status', label: 'Statut', options: TODO_STATUS },
      ],
      [
        { kind: 'date', name: 'start_date', label: 'Début (date)', required: true },
        { kind: 'time', name: 'start_time', label: 'Début (heure)', placeholder: '09:00' },
        { kind: 'date', name: 'end_date', label: 'Fin (date)', required: true },
        { kind: 'time', name: 'end_time', label: 'Fin (heure)', placeholder: '10:00' },
      ],
      [
        { kind: 'text', name: 'location', label: 'Lieu', placeholder: 'Bureau, salle…', icon: MapPin },
        { kind: 'select', name: 'is_all_day', label: 'Journée entière', options: [{ value: 'false', label: 'Non' }, { value: 'true', label: 'Oui' }] },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Détails…', rows: 3 },
    ];
    return (
      <FormShell title={editing ? 'Modifier la tâche' : 'Nouvelle tâche'} subtitle="Votre agenda / vos tâches." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, priority: editing.priority, status: editing.status, start_date: dOf(editing.start_at), start_time: tOf(editing.start_at), end_date: dOf(editing.end_at), end_time: tOf(editing.end_at), location: editing.location, is_all_day: String(editing.is_all_day), description: editing.description }
            : { priority: 'MEDIUM', status: 'TODO', is_all_day: 'false', start_date: new Date().toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10) }}
          submitLabel={editing ? 'Enregistrer' : 'Créer la tâche'} successMessage={editing ? 'Tâche mise à jour.' : 'Tâche créée.'}
          validate={(v) => { if (!v.title) return 'Saisissez un titre.'; if (!v.start_date || !v.end_date) return 'Renseignez les dates.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { title: String(v.title), priority: String(v.priority), status: String(v.status), start_at: combine(v.start_date, v.start_time) ?? '', end_at: combine(v.end_date, v.end_time, true) ?? '', location: String(v.location || ''), is_all_day: v.is_all_day === 'true', description: String(v.description || '') };
            if (editing) await updateTodo(editing.id, body); else await createTodo(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<StaffTodo>[] = [
    { key: 'title', header: 'Tâche', width: '2.1fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre…' }, render: (t) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: t.color || 'var(--role)' }} />
        <span className="min-w-0"><span className={`block truncate text-[13px] font-medium ${t.status === 'DONE' ? 't-text-3 line-through' : 't-text'}`}>{t.title}</span>{t.location && <span className="t-text-3 block truncate text-[11px]">{t.location}</span>}</span>
      </span>
    ) },
    { key: 'prio', header: 'Priorité', width: '0.9fr', filter: { type: 'select', key: 'priority', options: TODO_PRIORITY }, render: (t) => <Pill tone={PRIO_TONE[t.priority] ?? 'slate'} dot>{PL[t.priority] ?? t.priority}</Pill> },
    { key: 'start', header: 'Début', width: '1.2fr', sort: 'start_at', filter: { type: 'dateRange', keyFrom: 'start_at_after', keyTo: 'start_at_before', datetime: true }, render: (t) => <span className="num t-text-2 text-[12px]">{t.is_all_day ? (t.start_at ? new Date(t.start_at).toLocaleDateString('fr-FR') : '—') : dtm(t.start_at)}</span> },
    { key: 'end', header: 'Échéance', width: '1.2fr', render: (t) => <span className="num t-text-2 text-[12px]">{t.is_all_day ? (t.end_at ? new Date(t.end_at).toLocaleDateString('fr-FR') : '—') : dtm(t.end_at)}</span> },
    { key: 'status', header: 'Statut', width: '1.3fr', filter: { type: 'select', key: 'status', options: TODO_STATUS }, render: (t) => <div className="max-w-[160px]"><FormSelect size="sm" value={t.status} onChange={(v) => setStatus(t, v)} options={TODO_STATUS} /></div> },
    { key: 'actions', header: '', width: '92px', align: 'right', render: (t) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Modifier" onClick={() => setMode({ edit: t })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(t)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="staff-todos" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Tâches</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Votre agenda et vos tâches à suivre.</p>
        </div>
        <AddButton label="Nouvelle tâche" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="À faire" value={kpis.todo} tone="navy" />
        <KpiCard label="En cours" value={kpis.progress} tone="gold" />
        <KpiCard label="Terminées" value={kpis.done} tone="teal" />
        <KpiCard label="Urgentes actives" value={kpis.urgent} tone={kpis.urgent > 0 ? 'rose' : 'role'} />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={1120} emptyMessage={error ?? 'Aucune tâche.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la tâche" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
