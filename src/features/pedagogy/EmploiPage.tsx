import { useEffect, useMemo, useState } from 'react';
import { Eye, Pencil, Trash2, Plus, CalendarRange, GraduationCap, Clock, MapPin, User, Tag } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm,
  type Column, type FilterValues, type EntityRow,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import { Breadcrumb, BackBtn, InfoCard, useToast, hhmm } from './shared';
import {
  fetchTimetables, fetchAllTimetables, createTimetable, updateTimetable, deleteTimetable,
  fetchEntries, createEntry, updateEntry, deleteEntry,
  fetchYearOptions, fetchClassroomOptions, fetchClassroomSubjectsFull,
  DAYS, type Timetable, type TimetableEntry, type CsOption, type Option, type FilterParams,
} from './api';

const DL = Object.fromEntries(DAYS.map((d) => [d.value, d.label]));
const DAY_ORDER: Record<string, number> = { MONDAY: 1, TUESDAY: 2, WEDNESDAY: 3, THURSDAY: 4, FRIDAY: 5, SATURDAY: 6, SUNDAY: 7 };
const WEEKDAY_TO_DOW: Record<number, string> = { 0: 'SUNDAY', 1: 'MONDAY', 2: 'TUESDAY', 3: 'WEDNESDAY', 4: 'THURSDAY', 5: 'FRIDAY', 6: 'SATURDAY' };

export function EmploiPage() {
  const [open, setOpen] = useState<Timetable | null>(null);
  if (open) return <TimetableDetailView timetable={open} onBack={() => setOpen(null)} onChanged={setOpen} />;
  return <TimetableList onOpen={setOpen} />;
}

function TimetableList({ onOpen }: { onOpen: (t: Timetable) => void }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [all, setAll] = useState<Timetable[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: Timetable }>('list');
  const [confirm, setConfirm] = useState<Timetable | null>(null);
  const [busy, setBusy] = useState(false);
  const { fire, slot } = useToast();

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Timetable>(
    (p) => fetchTimetables(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchYearOptions().then(setYears).catch(() => {}); fetchClassroomOptions().then(setClasses).catch(() => {}); }, []);
  useEffect(() => { fetchAllTimetables().then((r) => setAll(r.results)).catch(() => {}); }, [bump]);

  const kpis = useMemo(() => ({
    published: all.filter((t) => t.is_published).length,
    draft: all.filter((t) => !t.is_published).length,
    sessions: all.reduce((n, t) => n + (t.entries?.length ?? 0), 0),
    classes: new Set(all.map((t) => t.classroom)).size,
  }), [all]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteTimetable(confirm.id); fire('success', 'Emploi du temps supprimé.'); setConfirm(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const currentYear = years.find((y) => y.note === 'En cours');
    const rows: EntityRow[] = [
      { kind: 'text', name: 'title', label: 'Titre', placeholder: 'Emploi du temps principal', icon: CalendarRange, required: true },
      [
        { kind: 'select', name: 'classroom', label: 'Classe', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true, required: true },
        { kind: 'select', name: 'academic_year', label: 'Année scolaire', options: years, searchable: true, required: true },
      ],
      [
        { kind: 'date', name: 'effective_from', label: 'En vigueur du' },
        { kind: 'date', name: 'effective_to', label: 'Jusqu’au' },
        { kind: 'select', name: 'is_published', label: 'Publication', options: [{ value: 'false', label: 'Brouillon' }, { value: 'true', label: 'Publié' }] },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Remarques…', rows: 2 },
      { kind: 'select', name: 'is_active', label: 'État', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] },
    ];
    return (
      <FormShell title={editing ? 'Modifier l’emploi du temps' : 'Nouvel emploi du temps'} subtitle="Pour une classe et une année." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { title: editing.title, classroom: String(editing.classroom), academic_year: String(editing.academic_year), effective_from: editing.effective_from ?? '', effective_to: editing.effective_to ?? '', is_published: String(editing.is_published), notes: editing.notes, is_active: String(editing.is_active) }
            : { is_published: 'false', is_active: 'true', academic_year: currentYear ? String(currentYear.value) : '' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer'} successMessage={editing ? 'Emploi du temps mis à jour.' : 'Emploi du temps créé.'}
          validate={(v) => { if (!v.title) return 'Saisissez un titre.'; if (!v.classroom) return 'Choisissez la classe.'; if (!v.academic_year) return "Choisissez l'année."; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { title: String(v.title), classroom: Number(v.classroom), academic_year: Number(v.academic_year), effective_from: v.effective_from ? String(v.effective_from) : null, effective_to: v.effective_to ? String(v.effective_to) : null, is_published: v.is_published === 'true', notes: String(v.notes || ''), is_active: v.is_active === 'true' };
            if (editing) await updateTimetable(editing.id, body); else await createTimetable(body);
          }}
        />
      </FormShell>
    );
  }

  const columns: Column<Timetable>[] = [
    { key: 'title', header: 'Emploi du temps', width: '1.9fr', sort: 'title', filter: { type: 'search', key: 'search', placeholder: 'Titre…' }, render: (t) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)', color: 'var(--role)' }}><CalendarRange size={14} /></span>
        <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{t.title}</span><span className="t-text-3 block truncate text-[11px]">{t.classroom_name} · {t.academic_year_name}</span></span>
      </span>
    ) },
    { key: 'class', header: 'Classe', width: '1.2fr', filter: { type: 'select', key: 'classroom', options: classes.map((c) => ({ value: String(c.value), label: c.label })), searchable: true }, render: (t) => <span className="t-text-2 truncate text-[12px]">{t.classroom_name}</span> },
    { key: 'period', header: 'Période', width: '1.4fr', render: (t) => <span className="num t-text-2 text-[12px]">{t.effective_from ? fmtDate(t.effective_from) : '—'}{t.effective_to ? ` → ${fmtDate(t.effective_to)}` : ''}</span> },
    { key: 'pub', header: 'Publication', width: '1fr', filter: { type: 'select', key: 'is_published', options: [{ value: 'true', label: 'Publié' }, { value: 'false', label: 'Brouillon' }] }, render: (t) => <Pill tone={t.is_published ? 'teal' : 'gold'} dot>{t.is_published ? 'Publié' : 'Brouillon'}</Pill> },
    { key: 'sessions', header: 'Séances', width: '0.8fr', align: 'right', sortClient: (a, b) => (a.entries?.length ?? 0) - (b.entries?.length ?? 0), render: (t) => <span className="num t-text-2 text-[12px]">{t.entries?.length ?? 0}</span> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (t) => <Pill tone={t.is_active ? 'teal' : 'slate'} dot>{t.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (t) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => onOpen(t)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: t })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(t)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="ped-timetable" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Emploi du temps</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les emplois du temps des classes et leurs séances.</p>
        </div>
        <AddButton label="Nouvel emploi du temps" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Publiés" value={kpis.published} tone="teal" />
        <KpiCard label="Brouillons" value={kpis.draft} tone="gold" />
        <KpiCard label="Séances" value={kpis.sessions} tone="navy" />
        <KpiCard label="Classes couvertes" value={kpis.classes} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(t) => onOpen(t)} filters={filters} onFiltersChange={setFilters} minWidth={1200} emptyMessage={error ?? 'Aucun emploi du temps.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer l’emploi du temps" message={`Supprimer « ${confirm?.title} » et ses séances ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ------------------------------ Timetable detail ------------------------------ */
function TimetableDetailView({ timetable, onBack, onChanged }: { timetable: Timetable; onBack: () => void; onChanged: (t: Timetable) => void }) {
  const [rows, setRows] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [cs, setCs] = useState<CsOption[]>([]);
  const [mode, setMode] = useState<'list' | 'create' | { edit: TimetableEntry }>('list');
  const [confirm, setConfirm] = useState<TimetableEntry | null>(null);
  const { fire, slot } = useToast();

  const load = () => { setLoading(true); fetchEntries(timetable.id).then((r) => setRows(r.results)).catch(() => setRows([])).finally(() => setLoading(false)); };
  useEffect(load, [timetable.id]);
  useEffect(() => { fetchClassroomSubjectsFull().then(setCs).catch(() => {}); }, []);

  const classSubjects = useMemo(() => cs.filter((c) => c.classroom === timetable.classroom), [cs, timetable.classroom]);

  const del = async () => {
    if (!confirm) return;
    try { await deleteEntry(confirm.id); setConfirm(null); load(); fire('success', 'Séance supprimée.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const formRows: EntityRow[] = [
      { kind: 'select', name: 'classroom_subject', label: 'Matière (enseignant)', options: classSubjects.map((c) => ({ value: String(c.value), label: c.label })), searchable: true, required: true },
      [
        { kind: 'select', name: 'day_of_week', label: 'Jour', options: DAYS, required: true },
        { kind: 'time', name: 'start_time', label: 'Début', placeholder: '08:00' },
        { kind: 'time', name: 'end_time', label: 'Fin', placeholder: '09:00' },
      ],
      { kind: 'text', name: 'room_label', label: 'Salle', placeholder: 'Salle 12', icon: MapPin },
      { kind: 'textarea', name: 'notes', label: 'Note', placeholder: 'Optionnel…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier la séance' : 'Nouvelle séance'} subtitle={`${timetable.title} · ${timetable.classroom_name}`} onBack={() => setMode('list')}>
        <EntityForm rows={formRows}
          initial={editing ? { classroom_subject: String(editing.classroom_subject), day_of_week: editing.day_of_week, start_time: hhmm(editing.start_time), end_time: hhmm(editing.end_time), room_label: editing.room_label, notes: editing.notes } : { day_of_week: 'MONDAY' }}
          submitLabel={editing ? 'Enregistrer' : 'Ajouter la séance'} successMessage={editing ? 'Séance mise à jour.' : 'Séance ajoutée.'}
          validate={(v) => { if (!v.classroom_subject) return 'Choisissez la matière.'; if (!v.day_of_week) return 'Choisissez le jour.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => {
            const body = { timetable: timetable.id, classroom_subject: Number(v.classroom_subject), day_of_week: String(v.day_of_week), start_time: v.start_time ? String(v.start_time) : null, end_time: v.end_time ? String(v.end_time) : null, room_label: String(v.room_label || ''), notes: String(v.notes || '') };
            if (editing) await updateEntry(editing.id, body); else await createEntry(body);
          }} />
      </FormShell>
    );
  }

  return (
    <div data-route="ped-timetable" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <Breadcrumb items={[{ label: 'Emploi du temps', onClick: onBack }, { label: timetable.title }]} />
      <section className="flex flex-wrap items-center gap-3 pt-4 pb-5">
        <BackBtn onClick={onBack} />
        <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><CalendarRange size={20} /></span>
        <div>
          <h1 className="t-text text-[22px] font-semibold">{timetable.title}</h1>
          <p className="t-text-3 text-[12.5px]">{timetable.classroom_name} · {timetable.academic_year_name}</p>
        </div>
        <Pill tone={timetable.is_published ? 'teal' : 'gold'} dot>{timetable.is_published ? 'Publié' : 'Brouillon'}</Pill>
        <div className="flex-1" />
        <button type="button" onClick={() => { onBack(); setTimeout(() => onChanged(timetable), 0); }} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      </section>

      <KpiGrid>
        <KpiCard label="Séances" value={rows.length} tone="navy" loading={loading} />
        <KpiCard label="Jours couverts" value={new Set(rows.map((r) => r.day_of_week)).size} tone="teal" />
        <KpiCard label="Classe" value={timetable.classroom_name} tone="role" />
        <KpiCard label="Publication" value={timetable.is_published ? 'Publié' : 'Brouillon'} tone="gold" />
      </KpiGrid>

      <div className="mb-5">
        <InfoCard title="Détails" rows={[
          { label: 'Classe & année', value: `${timetable.classroom_name} · ${timetable.academic_year_name}`, icon: <GraduationCap size={15} /> },
          { label: 'Période', value: `${timetable.effective_from ? fmtDate(timetable.effective_from) : '—'}${timetable.effective_to ? ` → ${fmtDate(timetable.effective_to)}` : ''}`, icon: <Clock size={15} /> },
          { label: 'Publié par', value: timetable.published_by_full_name || '—', icon: <User size={15} /> },
          { label: 'Notes', value: timetable.notes || '—', icon: <Tag size={15} /> },
        ]} />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="t-text flex items-center gap-2 text-[16px] font-semibold"><CalendarRange size={16} className="t-text-3" /> Emploi du temps <span className="t-text-3 ml-1 text-[13px] font-normal">{rows.length} séance{rows.length > 1 ? 's' : ''}</span></h2>
        <button type="button" onClick={() => setMode('create')} className="ring-focus flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[12.5px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Plus size={15} /> Ajouter une séance</button>
      </div>

      {loading && rows.length === 0
        ? <div className="t-surface flex items-center justify-center rounded-2xl border t-border py-20 text-[13px] t-text-3">Chargement de l’emploi du temps…</div>
        : rows.length === 0
          ? <div className="t-surface flex flex-col items-center justify-center gap-2 rounded-2xl border t-border py-20 text-center"><CalendarRange size={28} className="t-text-3" /><p className="t-text-2 text-[13px]">Aucune séance. Cliquez « Ajouter une séance » pour construire l’emploi du temps.</p></div>
          : <WeekCalendar entries={rows} onOpen={(e) => setMode({ edit: e })} onDelete={(e) => setConfirm(e)} />}

      <ConfirmDialog open={!!confirm} title="Supprimer la séance" message={`Supprimer la séance de ${confirm?.classroom_subject_name} ?`} tone="danger" confirmLabel="Supprimer" onConfirm={del} onCancel={() => setConfirm(null)} />
      {slot}
    </div>
  );
}

/* ------------------------------ Weekly calendar ------------------------------ */
const HOUR_PX = 60;
const FAINT_LINE = '1px solid color-mix(in srgb, var(--border) 55%, transparent)';
const EVENT_PALETTE = ['var(--teal)', 'var(--accent)', 'var(--role)', 'var(--gold)', 'var(--rose)'];
const toMin = (t: string | null) => { if (!t) return null; const [h, m] = t.slice(0, 5).split(':').map(Number); return h * 60 + (m || 0); };
function subjectColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return EVENT_PALETTE[h % EVENT_PALETTE.length];
}

/** Greedy lane assignment so overlapping sessions of a day sit side by side. */
function layoutDay(evs: TimetableEntry[]) {
  const ordered = [...evs].sort((a, b) => (toMin(a.start_time)! - toMin(b.start_time)!) || (toMin(a.end_time)! - toMin(b.end_time)!));
  const laneEnd: number[] = [];
  const placed = ordered.map((e) => {
    const s = toMin(e.start_time)!, en = toMin(e.end_time)!;
    let lane = laneEnd.findIndex((le) => le <= s);
    if (lane === -1) { lane = laneEnd.length; laneEnd.push(en); } else { laneEnd[lane] = en; }
    return { e, s, en, lane };
  });
  return { placed, lanes: Math.max(1, laneEnd.length) };
}

function WeekCalendar({ entries, onOpen, onDelete }: { entries: TimetableEntry[]; onOpen: (e: TimetableEntry) => void; onDelete: (e: TimetableEntry) => void }) {
  const timed = entries.filter((e) => toMin(e.start_time) != null && toMin(e.end_time) != null && toMin(e.end_time)! > toMin(e.start_time)!);
  const untimed = entries.filter((e) => !timed.includes(e));

  // Days: standard Lun–Sam, plus any other day that actually has sessions.
  const present = new Set(entries.map((e) => e.day_of_week));
  const days = DAYS
    .filter((d) => ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'].includes(d.value) || present.has(d.value))
    .sort((a, b) => (DAY_ORDER[a.value] ?? 9) - (DAY_ORDER[b.value] ?? 9));
  const todayDow = WEEKDAY_TO_DOW[new Date().getDay()];

  // Hour window from the data (fallback 08:00–18:00), padded to whole hours.
  const starts = timed.map((e) => toMin(e.start_time)!);
  const ends = timed.map((e) => toMin(e.end_time)!);
  const startHour = starts.length ? Math.min(8, Math.floor(Math.min(...starts) / 60)) : 8;
  const endHour = ends.length ? Math.max(18, Math.ceil(Math.max(...ends) / 60)) : 18;
  const gridStart = startHour * 60;
  const bodyH = (endHour - startHour) * HOUR_PX;
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  const gridCols = `60px repeat(${days.length}, minmax(0, 1fr))`;

  // Live "now" indicator (only drawn inside today's column when in range).
  const nowDate = new Date();
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const showNow = nowMin >= gridStart && nowMin <= endHour * 60;
  const nowTop = ((nowMin - gridStart) / 60) * HOUR_PX;

  return (
    <div className="t-surface overflow-hidden rounded-2xl border t-border" style={{ boxShadow: '0 1px 2px rgba(15,31,63,0.04)' }}>
      {/* Day headers */}
      <div className="grid" style={{ gridTemplateColumns: gridCols, borderBottom: '1px solid var(--border)' }}>
        <div style={{ background: 'var(--panel)' }} />
        {days.map((d) => {
          const isToday = d.value === todayDow;
          return (
            <div key={d.value} className="flex items-center justify-center px-3 py-2.5" style={{ background: 'var(--panel)', borderLeft: FAINT_LINE }}>
              {isToday ? (
                <span className="inline-flex items-center rounded-full px-3 py-1 text-[12px] font-semibold text-white" style={{ background: 'var(--role)' }}>{DL[d.value] ?? d.label}</span>
              ) : (
                <span className="t-text-2 text-[12.5px] font-semibold tracking-wide">{DL[d.value] ?? d.label}</span>
              )}
            </div>
          );
        })}
      </div>

      {/* Time grid */}
      <div className="grid" style={{ gridTemplateColumns: gridCols }}>
        {/* Hour labels */}
        <div>
          {hours.map((h) => (
            <div key={h} className="flex items-start justify-end pr-2.5" style={{ height: HOUR_PX, borderBottom: FAINT_LINE }}>
              <span className="num -mt-[7px] text-[10.5px] font-medium" style={{ color: 'var(--text-3)' }}>{String(h).padStart(2, '0')}:00</span>
            </div>
          ))}
        </div>

        {/* Day columns */}
        {days.map((d) => {
          const isToday = d.value === todayDow;
          const dayEvents = timed.filter((e) => e.day_of_week === d.value);
          const { placed, lanes } = layoutDay(dayEvents);
          return (
            <div key={d.value} className="relative" style={{ height: bodyH, borderLeft: FAINT_LINE, background: isToday ? 'color-mix(in srgb, var(--role) 4%, transparent)' : undefined }}>
              {hours.map((h) => <div key={h} style={{ height: HOUR_PX, borderBottom: FAINT_LINE }} />)}

              {/* Now line */}
              {isToday && showNow && (
                <div className="pointer-events-none absolute inset-x-0 z-[5]" style={{ top: nowTop }}>
                  <div className="relative h-[2px]" style={{ background: 'var(--role)' }}>
                    <span className="absolute -top-[3px] left-0 h-2 w-2 rounded-full ring-2 ring-[var(--surface)]" style={{ background: 'var(--role)' }} />
                  </div>
                </div>
              )}

              {placed.map(({ e, s, en, lane }) => {
                const color = subjectColor(e.classroom_subject_name);
                const widthPct = 100 / lanes;
                const h = ((en - s) / 60) * HOUR_PX - 4;
                return (
                  <button
                    key={e.id} type="button" onClick={() => onOpen(e)}
                    title={`${e.classroom_subject_name}${e.teacher_full_name ? ` · ${e.teacher_full_name}` : ''}${e.room_label ? ` · ${e.room_label}` : ''}`}
                    className="group absolute flex flex-col overflow-hidden rounded-[10px] px-2 py-1.5 text-left ring-1 ring-black/[0.06] transition duration-150 hover:z-20 hover:-translate-y-px hover:shadow-[0_6px_16px_rgba(15,31,63,0.18)]"
                    style={{
                      top: ((s - gridStart) / 60) * HOUR_PX + 2,
                      height: Math.max(24, h),
                      left: `calc(${lane * widthPct}% + 3px)`,
                      width: `calc(${widthPct}% - 6px)`,
                      background: `linear-gradient(155deg, ${color}, color-mix(in srgb, ${color} 84%, #000))`,
                    }}
                  >
                    <span className="absolute inset-y-0 left-0 w-[3px]" style={{ background: 'rgba(255,255,255,0.45)' }} />
                    <div className="truncate text-[11.5px] font-semibold leading-snug text-white">{e.classroom_subject_name}</div>
                    <div className="num mt-auto flex items-center gap-1 truncate pt-0.5 text-[9.5px] text-white/80">
                      <span>{hhmm(e.start_time)}–{hhmm(e.end_time)}</span>
                      {e.room_label && h > 30 && <span className="truncate text-white/65">· {e.room_label}</span>}
                    </div>
                    <span
                      role="button" tabIndex={-1}
                      onClick={(ev) => { ev.stopPropagation(); onDelete(e); }}
                      className="absolute right-1 top-1 hidden h-5 w-5 items-center justify-center rounded-md bg-black/25 text-white opacity-0 transition group-hover:flex group-hover:opacity-100 hover:bg-black/45"
                    >
                      <Trash2 size={11} />
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Untimed sessions */}
      {untimed.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t t-border px-4 py-3" style={{ background: 'var(--panel)' }}>
          <span className="t-text-3 mr-1 text-[11.5px] font-medium">Sans horaire ({DL[untimed[0].day_of_week]}…) :</span>
          {untimed.map((e) => (
            <button key={e.id} type="button" onClick={() => onOpen(e)} className="t-hover flex items-center gap-1.5 rounded-lg border t-border px-2.5 py-1 text-[11.5px] transition">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: subjectColor(e.classroom_subject_name) }} />
              <span className="t-text-2">{DL[e.day_of_week]} · {e.classroom_subject_name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
