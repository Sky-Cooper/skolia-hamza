import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, Plus, LifeBuoy, GraduationCap, User, BookOpen, Tag, Users, Sparkles, CalendarDays } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect,
  type Column, type FilterValues, type EntityRow,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import { Breadcrumb, BackBtn, InfoCard, useToast } from './shared';
import {
  fetchRemediation, fetchAllRemediation, createRemediation, updateRemediation, deleteRemediation,
  fetchRemediationMembers, createRemediationMember, deleteRemediationMember,
  fetchYearOptions, fetchClassroomOptions, fetchClassroomSubjectOptions, fetchStudentOptions,
  type RemediationGroup, type RemediationMember, type SubjectOption, type Option, type FilterParams,
} from './api';

export function SoutienPage() {
  const [open, setOpen] = useState<RemediationGroup | null>(null);
  if (open) return <GroupDetailView group={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <GroupsList onOpen={setOpen} />;
}

function GroupsList({ onOpen }: { onOpen: (g: RemediationGroup) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [all, setAll] = useState<RemediationGroup[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: RemediationGroup }>('list');
  const [confirm, setConfirm] = useState<RemediationGroup | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<RemediationGroup>(
    (p) => fetchRemediation(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchClassroomOptions().then(setClasses).catch(() => {}); fetchClassroomSubjectOptions().then(setSubjects).catch(() => {}); }, []);
  useEffect(() => { fetchAllRemediation().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    active: all.filter((g) => g.is_active).length,
    members: all.reduce((n, g) => n + (g.members_count ?? 0), 0),
    ai: all.filter((g) => g.generated_by_ai).length,
    total: all.length,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteRemediation(confirm.id); fire('success', 'Groupe supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Intitulé du groupe', placeholder: 'Soutien — fractions…', icon: LifeBuoy, required: true },
      [
        { kind: 'select', name: 'classroom', label: 'Classe', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true, required: true },
        { kind: 'custom', name: 'subject', render: ({ values, set }) => <SubjectField classroom={String(values.classroom ?? '')} subjects={subjects} value={String(values.subject ?? '')} onChange={(v) => set('subject', v)} /> },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      ],
      { kind: 'custom', name: 'teacher', render: ({ values }) => <TeacherInfo classroom={String(values.classroom ?? '')} subject={String(values.subject ?? '')} subjects={subjects} /> },
      { kind: 'textarea', name: 'reason', label: 'Motif', placeholder: 'Pourquoi ce soutien…', rows: 2 },
      { kind: 'textarea', name: 'recommended_materials', label: 'Supports recommandés', placeholder: 'Fiches, exercices…', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier le groupe' : 'Nouveau groupe de soutien'} subtitle="Remédiation pour une classe / matière." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, classroom: String(editing.classroom), subject: String(editing.subject), academic_year: String(editing.academic_year), reason: editing.reason, recommended_materials: editing.recommended_materials, is_active: String(editing.is_active) }
            : { is_active: 'true', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le groupe'} successMessage={editing ? 'Groupe mis à jour.' : 'Groupe créé.'}
          validate={(v) => { if (!v.title) return 'Saisissez un intitulé.'; if (!v.classroom) return 'Choisissez la classe.'; if (!v.subject) return 'Choisissez la matière.'; if (!v.academic_year) return "Choisissez l'année."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const subj = subjects.find((s) => String(s.value) === String(v.subject) && String(s.classroom) === String(v.classroom));
            const body = { title: String(v.title), classroom: Number(v.classroom), subject: Number(v.subject), academic_year: Number(v.academic_year), teacher: subj?.teacher ?? null, reason: String(v.reason || ''), recommended_materials: String(v.recommended_materials || ''), is_active: v.is_active === 'true' };
            if (editing) await updateRemediation(editing.id, body); else await createRemediation(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<RemediationGroup>[] = [
    { key: 'title', header: 'Groupe', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Intitulé…' }, render: (g) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><LifeBuoy size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{g.title}</span><span className="t-text-3 block truncate text-[11px]">{g.subject_name} · {g.classroom_name}</span></span>
      </span>
    ) },
    { key: 'class', header: 'Classe', width: '1.2fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (g) => <span className="t-text-2 truncate text-[12px]">{g.classroom_name}</span> },
    { key: 'teacher', header: 'Enseignant', width: '1.2fr', render: (g) => <span className="t-text-2 truncate text-[12px]">{g.teacher_full_name || '—'}</span> },
    { key: 'members', header: 'Élèves', width: '0.9fr', sortClient: (a, b) => (a.members_count ?? 0) - (b.members_count ?? 0), render: (g) => <span className="num t-text-2 text-[12px]">{g.members_count ?? 0}</span> },
    { key: 'ai', header: 'Origine', width: '1fr', filter: { type: 'select', key: 'generated_by_ai', options: [{ value: 'true', label: 'IA' }, { value: 'false', label: 'Manuel' }] }, render: (g) => g.generated_by_ai ? <Pill tone="navy"><Sparkles size={11} /> IA</Pill> : <span className="t-text-3 text-[12px]">Manuel</span> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (g) => <Pill tone={g.is_active ? 'teal' : 'slate'} dot>{g.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', render: (g) => <span className="num t-text-3 text-[12px]">{fmtDate(g.created_at)}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (g) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(g)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: g })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(g)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-remediation" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Soutien</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les groupes de remédiation et leurs élèves.</p>
        </div>
        <AddButton label="Nouveau groupe" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Groupes actifs" value={kpis.active} tone="teal" />
        <KpiCard label="Élèves suivis" value={kpis.members} tone="navy" />
        <KpiCard label="Générés par IA" value={kpis.ai} tone="role" />
        <KpiCard label="Total groupes" value={kpis.total} tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(g) => onOpen(g)} filters={filters} onFiltersChange={setFilters} minWidth={1240} emptyMessage={error ?? 'Aucun groupe de soutien.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le groupe" message={`Supprimer « ${confirm?.title} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

function SubjectField({ classroom, subjects, value, onChange }: { classroom: string; subjects: SubjectOption[]; value: string; onChange: (v: string) => void }) {
  const opts = (classroom ? subjects.filter((s) => String(s.classroom) === classroom) : []).map((s) => ({ value: String(s.value), label: s.label }));
  useEffect(() => { if (value && !opts.some((o) => o.value === value)) onChange(''); /* eslint-disable-next-line */ }, [classroom]);
  return <FormSelect label="Matière" required value={value} onChange={onChange} options={opts} searchable placeholder={!classroom ? 'Choisissez la classe…' : opts.length ? 'Matière…' : 'Aucune matière'} />;
}
function TeacherInfo({ classroom, subject, subjects }: { classroom: string; subject: string; subjects: SubjectOption[] }) {
  const t = subjects.find((s) => String(s.value) === subject && String(s.classroom) === classroom);
  return (
    <div className="t-surface flex items-center gap-2 rounded-xl border t-border px-3 py-2.5">
      <User size={15} className="t-text-3" />
      <span className="t-text-3 text-[12px]">Enseignant : <span className="t-text-2 font-medium">{t?.teacher_name || (subject ? 'Aucun enseignant assigné' : '—')}</span></span>
    </div>
  );
}

/* ------------------------------ Group detail ------------------------------ */
function GroupDetailView({ group, onBack, onChanged }: { group: RemediationGroup; onBack: () => void; onChanged: (g: RemediationGroup) => void }) {
  const [rows, setRows] = useState<RemediationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Option[]>([]);
  const [mode, setMode] = useState<'list' | 'add'>('list');
  const [confirm, setConfirm] = useState<RemediationMember | null>(null);
  const [filters, setFilters] = useState<FilterValues>({});
  const { fire, slot } = useToast();

  const load = () => { setLoading(true); fetchRemediationMembers(group.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [group.id]);
  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);

  const del = async () => {
    if (!confirm) return;
    try { await deleteRemediationMember(confirm.id); setConfirm(null); load(); fire('success', 'Élève retiré.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
  };

  const filtered = useMemo(() => rows.filter((r) => !filters.search || r.student_full_name.toLowerCase().includes(String(filters.search).toLowerCase())), [rows, filters]);

  if (mode === 'add') {
    const memberIds = new Set(rows.map((r) => r.student));
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.filter((s) => !memberIds.has(s.value)).map((s) => ({ value: String(s.value), label: s.label })), searchable: true, required: true },
      { kind: 'textarea', name: 'notes', label: 'Note', placeholder: 'Difficulté ciblée…', rows: 2 },
    ];
    return (
      <FormShell title="Ajouter un élève" subtitle={group.title} onBack={() => setMode('list')}>
        <EntityForm rows={formRows} initial={{}} submitLabel="Ajouter" successMessage="Élève ajouté."
          validate={(v) => (!v.student ? "Choisissez l'élève." : null)}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => { await createRemediationMember({ group: group.id, student: Number(v.student), notes: String(v.notes || '') }); }} />
      </FormShell>
    );
  }

  const columns: Column<RemediationMember>[] = [
    { key: 'student', header: 'Élève', width: '1.8fr', filter: { type: 'search', key: 'search', placeholder: 'Élève…' }, render: (m) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={m.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{m.student_full_name}</span></span> },
    { key: 'notes', header: 'Note', width: '2.4fr', render: (m) => <span className="t-text-3 truncate text-[12px]">{m.notes || '—'}</span> },
    { key: 'date', header: 'Ajouté le', width: '1fr', render: (m) => <span className="num t-text-3 text-[12px]">{fmtDate(m.created_at)}</span> },
    { key: 'actions', header: '', width: '52px', align: 'right', render: (m) => <IconBtn title="Retirer" tone="var(--rose)" onClick={() => setConfirm(m)}><Trash2 size={14} /></IconBtn> },
  ];

  return (
    <div data-route="ped-remediation" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Soutien', onClick: onBack }, { label: group.title }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><LifeBuoy size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{group.title}</h1>
          <p className="t-text-3 text-[12.5px]">{group.subject_name} · {group.classroom_name}{group.teacher_full_name ? ` · ${group.teacher_full_name}` : ''}</p>
        </div>
        {group.generated_by_ai && <Pill tone="navy"><Sparkles size={11} /> IA</Pill>}
        <Pill tone={group.is_active ? 'teal' : 'slate'} dot>{group.is_active ? 'Actif' : 'Archivé'}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(group), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </section>

      <KpiGrid>
        <KpiCard label="Élèves suivis" value={rows.length} tone="navy" loading={loading} />
        <KpiCard label="Classe" value={group.classroom_name} tone="teal" />
        <KpiCard label="Matière" value={group.subject_name} tone="role" />
        <KpiCard label="Enseignant" value={group.teacher_full_name || '—'} tone="gold" />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails du groupe" rows={[
          { label: 'Classe & matière', value: `${group.classroom_name} · ${group.subject_name}`, icon: <GraduationCap size={15} /> },
          { label: 'Enseignant', value: group.teacher_full_name || '—', icon: <BookOpen size={15} /> },
          { label: 'Motif', value: group.reason || '—', icon: <Tag size={15} /> },
          { label: 'Supports recommandés', value: group.recommended_materials || '—', icon: <CalendarDays size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><Users size={16} className="t-text-3" /> Élèves du groupe <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length}</span></h2>
        <button type="button" onClick={() => setMode('add')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Ajouter un élève</button>
      </div>

      <GridTable loading={loading} data={filtered} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={820} emptyMessage={rows.length ? 'Aucun élève ne correspond.' : 'Aucun élève dans ce groupe.'} />

      <ConfirmDialog open={!!confirm} title="Retirer l’élève" message={`Retirer ${confirm?.student_full_name} du groupe ?`} tone="danger" confirmLabel="Retirer" onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}
