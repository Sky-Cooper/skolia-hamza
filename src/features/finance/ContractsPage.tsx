import { useEffect, useMemo, useState } from 'react';
import { Pencil, Eye, Trash2, FileText, Tag, User, Users, CalendarDays, Download } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, AddButton, DetailView, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { FormSelect } from '../../components/ui';
import { fmtDate, FormShell, IconBtn } from './shared';
import {
  fetchContracts, fetchAllContracts, createContract, updateContract, deleteContract, CONTRACT_STATUSES,
  fetchAcademicYearOptions, fetchStudentOptions, fetchAllParentOptions, fetchParentOptions, fetchStudentsByParent,
  type SchoolContract, type Option, type FilterParams,
} from './api';

const STATUS_TONE: Record<string, PillTone> = { DRAFT: 'slate', SENT: 'gold', SIGNED: 'teal', DECLINED: 'rose', EXPIRED: 'navy' };
const STATUS_LABEL = Object.fromEntries(CONTRACT_STATUSES.map((s) => [s.value, s.label]));

export function ContractsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [all, setAll] = useState<SchoolContract[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: SchoolContract }>('list');
  const [detail, setDetail] = useState<SchoolContract | null>(null);
  const [confirm, setConfirm] = useState<SchoolContract | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<SchoolContract>(
    (p) => fetchContracts(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchAcademicYearOptions().then(setYears).catch(() => {}); }, []);
  useEffect(() => { fetchAllContracts().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    total: all.length,
    signed: all.filter((c) => c.status === 'SIGNED').length,
    sent: all.filter((c) => c.status === 'SENT').length,
    draft: all.filter((c) => c.status === 'DRAFT').length,
  }), [all]);

  const del = async () => {
    if (!confirm) return;
    setBusy(true);
    try { await deleteContract(confirm.id); fire('success', 'Contrat supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  /* ---------- create / edit ---------- */
  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Intitulé du contrat', placeholder: 'Contrat de scolarité 2026/2027', icon: FileText, required: true },
      [
        { kind: 'text', name: 'contract_type', label: 'Type de contrat', placeholder: 'Scolarité, Transport…', icon: Tag, required: true },
        { kind: 'select', name: 'status', label: 'Statut', options: CONTRACT_STATUSES, required: true },
      ],
      { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      [
        { kind: 'custom', name: 'student', render: ({ values, set }) => <ContractStudentField parent={String(values.parent ?? '')} value={String(values.student ?? '')} onChange={(v) => set('student', v)} seed={editing?.student ? { value: editing.student, label: editing.student_full_name || `Élève #${editing.student}` } : undefined} /> },
        { kind: 'custom', name: 'parent', render: ({ values, set }) => <ContractParentField student={String(values.student ?? '')} value={String(values.parent ?? '')} onChange={(v) => set('parent', v)} seed={editing?.parent ? { value: editing.parent, label: editing.parent_full_name || `Parent #${editing.parent}` } : undefined} /> },
      ],
      [
        { kind: 'date', name: 'sent_at', label: "Date d'envoi" },
        { kind: 'date', name: 'signed_at', label: 'Date de signature' },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Optionnel', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le contrat' : 'Nouveau contrat'} subtitle="Document liant l’école, un élève et son parent." onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? {
            title: editing.title, contract_type: editing.contract_type, status: editing.status,
            academic_year: editing.academic_year ? String(editing.academic_year) : '',
            student: editing.student ? String(editing.student) : '', parent: editing.parent ? String(editing.parent) : '',
            sent_at: editing.sent_at ? editing.sent_at.slice(0, 10) : '', signed_at: editing.signed_at ? editing.signed_at.slice(0, 10) : '', notes: editing.notes,
          } : { status: 'DRAFT' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le contrat'}
          successMessage={editing ? 'Contrat mis à jour.' : 'Contrat créé.'}
          validate={(v) => {
            if (!v.academic_year) return "Choisissez l'année scolaire.";
            if (!v.student) return "Choisissez l'élève.";
            if (!v.parent) return 'Choisissez le parent.';
            return null;
          }}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const academic_year = Number(v.academic_year), student = Number(v.student), parent = Number(v.parent);
            if (!academic_year || !student || !parent) throw new Error('Année, élève et parent sont obligatoires.');
            const body = {
              title: String(v.title).trim(), contract_type: String(v.contract_type).trim(), status: String(v.status),
              academic_year, student, parent,
              sent_at: v.sent_at ? String(v.sent_at) : null, signed_at: v.signed_at ? String(v.signed_at) : null, notes: String(v.notes || ''),
            };
            if (editing) await updateContract(editing.id, body); else await createContract(body);
          }}
        />
      </FormShell>
    );
  }

  /* ---------- detail ---------- */
  if (detail) {
    const c = detail;
    return (
      <>
        <DetailView
          title={c.title}
          subtitle={c.contract_type}
          onBack={() => setDetail(null)}
          avatar={{ name: c.title }}
          badge={<>
            <Pill tone="navy">{c.contract_type}</Pill>
            <Pill tone={STATUS_TONE[c.status] ?? 'slate'} dot>{STATUS_LABEL[c.status] ?? c.status}</Pill>
          </>}
          actions={<>
            {c.file_url && <a href={c.file_url} target="_blank" rel="noreferrer" className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><Download size={13} /> Document</a>}
            <button type="button" onClick={() => setMode({ edit: c })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(c)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[
            {
              title: 'Parties', fields: [
                { label: 'Élève', value: c.student_full_name || '—', icon: <User size={15} /> },
                { label: 'Parent', value: c.parent_full_name || '—', icon: <Users size={15} /> },
                { label: 'Année scolaire', value: c.academic_year_name || '—', icon: <CalendarDays size={15} /> },
              ],
            },
            {
              title: 'Suivi', fields: [
                { label: 'Type', value: c.contract_type, icon: <Tag size={15} /> },
                { label: 'Statut', value: STATUS_LABEL[c.status] ?? c.status, icon: <FileText size={15} /> },
                { label: "Envoyé le", value: fmtDate(c.sent_at), icon: <CalendarDays size={15} /> },
                { label: 'Signé le', value: fmtDate(c.signed_at), icon: <CalendarDays size={15} /> },
                { label: 'Créé le', value: fmtDate(c.created_at), icon: <CalendarDays size={15} /> },
                { label: 'Document', value: c.file_url ? <a href={c.file_url} target="_blank" rel="noreferrer" className="underline" style={{ color: 'var(--role)' }}>Télécharger</a> : '—', icon: <Download size={15} /> },
              ],
            },
            { title: 'Notes', fields: [{ label: 'Notes', value: c.notes?.trim() || 'Aucune note.', icon: <FileText size={15} /> }] },
          ]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer le contrat" message={`Supprimer « ${confirm?.title} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  /* ---------- list ---------- */
  const columns: Column<SchoolContract>[] = [
    { key: 'title', header: 'Contrat', width: '1.8fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre, type, élève, parent…' }, render: (r) => <span className="t-text text-[13px] font-medium">{r.title}</span> },
    { key: 'type', header: 'Type', width: '1.1fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.contract_type}</span> },
    { key: 'student', header: 'Élève', width: '1.3fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.student_full_name || '—'}</span> },
    { key: 'parent', header: 'Parent', width: '1.3fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.parent_full_name || '—'}</span> },
    { key: 'year', header: 'Année', width: '1fr', filter: { type: 'select', key: 'academic_year', options: years.map((o) => ({ value: String(o.value), label: o.label })), searchable: true }, render: (r) => <span className="t-text-3 text-[12px]">{r.academic_year_name || '—'}</span> },
    { key: 'status', header: 'Statut', width: '0.9fr', sort: 'status', filter: { type: 'select', key: 'status', options: CONTRACT_STATUSES }, render: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'slate'} dot>{STATUS_LABEL[r.status] ?? r.status}</Pill> },
    { key: 'created', header: 'Créé le', width: '0.9fr', sort: 'created_at', render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'actions', header: '', width: '110px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="finance-contracts" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Contrats</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les contrats de scolarité et documents liant l’école aux familles.</p>
        </div>
        <AddButton label="Nouveau contrat" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Contrats" value={kpis.total} tone="navy" />
        <KpiCard label="Signés" value={kpis.signed} tone="teal" />
        <KpiCard label="En attente" value={kpis.sent} tone="gold" />
        <KpiCard label="Brouillons" value={kpis.draft} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => setDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1040} emptyMessage={error ?? 'Aucun contrat.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le contrat" message={`Supprimer « ${confirm?.title} » ? Cette action est définitive.`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/* ---- Linked student/parent selects (same bidirectional behaviour as the invoice form) ---- */
/** Keep only options with a real numeric id, deduped — guards against null/duplicate FKs. */
function clean(list: Option[]): Option[] {
  const seen = new Set<string>();
  return list.filter((o) => {
    if (o.value == null || !Number.isFinite(Number(o.value))) return false;
    const k = String(o.value);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
function mergeOptions(all: Option[], filtered: Option[] | null, value: string): Option[] {
  const cAll = clean(all);
  const cFiltered = filtered ? clean(filtered) : null;
  // Use the linked (filtered) list only when it has at least one *valid* option;
  // otherwise fall back to the full list (e.g. a relation with a null parent FK).
  const base = cFiltered && cFiltered.length ? cFiltered : cAll;
  if (value && !base.some((o) => String(o.value) === value)) {
    const sel = cAll.find((o) => String(o.value) === value);
    if (sel) return [...base, sel];
  }
  return base;
}

/** Élève select — follows the chosen parent; keeps the current choice visible. */
function ContractStudentField({ parent, value, onChange, seed }: { parent: string; value: string; onChange: (v: string) => void; seed?: Option }) {
  const [all, setAll] = useState<Option[]>([]);
  const [filtered, setFiltered] = useState<Option[] | null>(null);
  useEffect(() => { fetchStudentOptions().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => {
    const pid = Number(parent);
    if (!Number.isFinite(pid) || pid <= 0) { setFiltered(null); return; }
    let active = true;
    fetchStudentsByParent(pid).then((s) => active && setFiltered(s)).catch(() => active && setFiltered([]));
    return () => { active = false; };
  }, [parent]);
  let options = mergeOptions(all, filtered, value);
  if (seed && value === String(seed.value) && !options.some((o) => String(o.value) === value)) options = [seed, ...options];
  return <FormSelect label="Élève" required value={value} onChange={onChange} placeholder={parent ? 'Enfants du parent…' : 'Sélectionner un élève…'} options={options} searchable />;
}

/** Parent select — follows the chosen student (billing/contact tagged green); keeps the current choice visible. */
function ContractParentField({ student, value, onChange, seed }: { student: string; value: string; onChange: (v: string) => void; seed?: Option }) {
  const [all, setAll] = useState<Option[]>([]);
  const [filtered, setFiltered] = useState<Option[] | null>(null);
  useEffect(() => { fetchAllParentOptions().then(setAll).catch(() => setAll([])); }, []);
  useEffect(() => {
    const sid = Number(student);
    if (!Number.isFinite(sid) || sid <= 0) { setFiltered(null); return; }
    let active = true;
    fetchParentOptions(sid).then((p) => active && setFiltered(p)).catch(() => active && setFiltered([]));
    return () => { active = false; };
  }, [student]);
  let options = mergeOptions(all, filtered, value);
  if (seed && value === String(seed.value) && !options.some((o) => String(o.value) === value)) options = [seed, ...options];
  return <FormSelect label="Parent" required value={value} onChange={onChange} placeholder={student ? 'Parents de l’élève…' : 'Sélectionner un parent…'} options={options} searchable />;
}
