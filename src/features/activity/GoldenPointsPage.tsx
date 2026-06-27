import { useEffect, useMemo, useState } from 'react';
import { Star, Trash2, Eye, Pencil, User, GraduationCap, FileText, CalendarDays, Maximize2 } from 'lucide-react';
import {
  GridTable, Pill, DetailView, Toast, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type ToastType, type EntityRow,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, num, FormShell, IconBtn } from '../finance/shared';
import { StudentDetailView } from '../academic/MatieresAffectationPage';
import { fetchStudentProfile, type StudentProfileFull } from '../users/api';
import {
  fetchGolden, fetchAllGolden, createGolden, updateGolden, deleteGolden, fetchStudentOptions,
  type GoldenTransaction, type FilterParams,
} from './api';

type StudentOpt = Awaited<ReturnType<typeof fetchStudentOptions>>[number];

export function GoldenPointsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [all, setAll] = useState<GoldenTransaction[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: GoldenTransaction }>('list');
  const [confirm, setConfirm] = useState<GoldenTransaction | null>(null);
  const [busy, setBusy] = useState(false);
  const [studentDetail, setStudentDetail] = useState<StudentProfileFull | null>(null);
  const [detailTx, setDetailTx] = useState<GoldenTransaction | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<GoldenTransaction>(
    (p) => fetchGolden(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => { fetchAllGolden().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const openDetail = (tx: GoldenTransaction) => { setDetailTx(tx); };
  const openStudentPage = () => { if (!detailTx) return; setDetailLoading(true); fetchStudentProfile(detailTx.student).then(setStudentDetail).catch(() => {}).finally(() => setDetailLoading(false)); };

  const kpis = useMemo(() => {
    const net = all.reduce((n, g) => n + g.points, 0);
    const awarded = all.filter((g) => g.points > 0).length;
    const removed = all.filter((g) => g.points < 0).length;
    const studentsSet = new Set(all.map((g) => g.student)).size;
    return { net, awarded, removed, studentsSet };
  }, [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteGolden(confirm.id); fire('success', 'Transaction supprimée.'); setConfirm(null); setDetailTx(null); setStudentDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'select', name: 'student', label: 'Élève', options: students.map((o) => ({ value: String(o.value), label: o.label })), searchable: true, required: true, disabled: !!editing },
      [
        { kind: 'number', name: 'points', label: 'Points (négatif = retrait)', placeholder: '10', icon: Star, required: true },
        { kind: 'info', name: '_hint', render: () => <div className="t-text-3 flex h-full items-center text-[11.5px]">Un nombre positif récompense, un nombre négatif retire des points.</div> },
      ],
      { kind: 'textarea', name: 'reason', label: 'Motif', placeholder: 'Participation exemplaire, devoir non rendu…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier les points' : 'Attribuer / retirer des points'} subtitle={editing ? `${editing.student_full_name} — ajuster les points ou le motif.` : 'Récompenser ou pénaliser un élève (points d’or).'} onBack={() => setMode('list')}>
        <EntityForm
          rows={rows}
          initial={editing ? { student: String(editing.student), points: String(editing.points), reason: editing.reason } : {}}
          submitLabel="Enregistrer" successMessage={editing ? 'Points mis à jour.' : 'Points enregistrés.'}
          validate={(v) => { if (!v.student) return "Choisissez l'élève."; if (!v.points || Number(v.points) === 0) return 'Saisissez un nombre de points (≠ 0).'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            if (editing) { await updateGolden(editing.id, { points: Number(v.points), reason: String(v.reason || '') }); return; }
            const st = students.find((s) => String(s.value) === String(v.student));
            await createGolden({ student: Number(v.student), points: Number(v.points), reason: String(v.reason || ''), ...(st?.classroom ? { classroom: st.classroom } : {}) });
          }}
        />
      </FormShell>
    );
  }

  // "Plus de détails" → the full student profile page.
  if (studentDetail) {
    return <StudentDetailView student={studentDetail} className={studentDetail.current_classroom_name ?? undefined} onBack={() => setStudentDetail(null)} />;
  }

  // Default detail → the point d'or's own info (same layout as an incident).
  if (detailTx) {
    const t = detailTx;
    return (
      <>
        <DetailView
          title={`${t.points > 0 ? `+${t.points}` : t.points} point${Math.abs(t.points) > 1 ? 's' : ''} d’or`}
          subtitle={t.student_full_name} onBack={() => setDetailTx(null)} avatar={{ name: t.student_full_name }}
          badge={<Pill tone={t.points < 0 ? 'rose' : 'gold'} dot>{t.points < 0 ? 'Retrait' : 'Récompense'}</Pill>}
          actions={<>
            <button type="button" onClick={openStudentPage} disabled={detailLoading} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition disabled:opacity-60" style={{ color: 'var(--navy)' }}><Maximize2 size={13} /> {detailLoading ? 'Chargement…' : 'Plus de détails'}</button>
            <button type="button" onClick={() => setMode({ edit: t })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
            <button type="button" onClick={() => setConfirm(t)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
          </>}
          sections={[{ title: 'Point d’or', fields: [
            { label: 'Élève', value: t.student_full_name, icon: <User size={15} /> },
            { label: 'Classe', value: t.classroom_name || '—', icon: <GraduationCap size={15} /> },
            { label: 'Points', value: t.points > 0 ? `+${t.points}` : String(t.points), icon: <Star size={15} /> },
            { label: 'Motif', value: t.reason || '—', icon: <FileText size={15} /> },
            { label: 'Attribué par', value: t.awarded_by_full_name || '—', icon: <User size={15} /> },
            { label: 'Le', value: fmtDate(t.created_at), icon: <CalendarDays size={15} /> },
          ] }]}
        />
        <ConfirmDialog open={!!confirm} title="Supprimer la transaction" message={`Supprimer ${confirm ? (confirm.points > 0 ? `+${confirm.points}` : confirm.points) : ''} points de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<GoldenTransaction>[] = [
    { key: 'student', header: 'Élève', width: '1.7fr', filter: { type: 'search', key: 'search', placeholder: 'Élève, motif…' }, render: (r) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.student_full_name} size={26} /><span className="t-text truncate text-[13px] font-medium">{r.student_full_name}</span></span> },
    { key: 'points', header: 'Points', width: '0.9fr', sort: 'points', filter: { type: 'numberRange', keyMin: 'min_points', keyMax: 'max_points' }, render: (r) => <span className="num inline-flex items-center gap-1 text-[13px] font-semibold" style={{ color: r.points < 0 ? 'var(--rose)' : 'var(--gold)' }}><Star size={13} /> {r.points > 0 ? `+${r.points}` : r.points}</span> },
    { key: 'reason', header: 'Motif', width: '2fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.reason || '—'}</span> },
    { key: 'by', header: 'Attribué par', width: '1.2fr', render: (r) => <span className="t-text-3 truncate text-[12px]">{r.awarded_by_full_name || '—'}</span> },
    { key: 'created', header: 'Le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-3 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'actions', header: '', width: '120px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <IconBtn title="Détail de l’élève" onClick={() => openDetail(r)}><Eye size={15} /></IconBtn>
          <IconBtn title="Modifier" onClick={() => setMode({ edit: r })}><Pencil size={14} /></IconBtn>
          <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(r)}><Trash2 size={14} /></IconBtn>
        </div>
      ),
    },
  ];

  return (
    <div data-route="activite-points" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Points d’or</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les récompenses et pénalités attribuées aux élèves.</p>
        </div>
        <AddButton label="Attribuer des points" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Solde net distribué" value={num(kpis.net)} tone={kpis.net < 0 ? 'rose' : 'gold'} />
        <KpiCard label="Récompenses" value={kpis.awarded} tone="teal" />
        <KpiCard label="Retraits" value={kpis.removed} tone="rose" />
        <KpiCard label="Élèves concernés" value={kpis.studentsSet} tone="navy" />
      </KpiGrid>

      <GridTable loading={loading || detailLoading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => openDetail(r)} filters={filters} onFiltersChange={setFilters} minWidth={1100} emptyMessage={error ?? 'Aucune transaction de points.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer la transaction" message={`Supprimer ${confirm ? (confirm.points > 0 ? `+${confirm.points}` : confirm.points) : ''} points de ${confirm?.student_full_name} ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
