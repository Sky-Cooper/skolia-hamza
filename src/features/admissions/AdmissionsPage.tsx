import { useEffect, useState } from 'react';
import { Eye, Pencil, UserPlus, Phone, Mail, GraduationCap, Tag, User, Sparkles, FileText, Languages } from 'lucide-react';
import {
  GridTable, Pill, DetailView, KpiCard, KpiGrid, AddButton, Pagination, EntityForm, FormSelect, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError, fetchCount } from '../../lib/api';
import { fmtDate, IconBtn } from '../finance/shared';
import { FormShell } from '../finance/shared';
import {
  fetchLeads, createLead, updateLead,
  LEAD_STATUS, LEAD_LANGS, type Lead, type FilterParams,
} from './api';

const SL = Object.fromEntries(LEAD_STATUS.map((s) => [s.value, s.label]));
const LL = Object.fromEntries(LEAD_LANGS.map((l) => [l.value, l.label]));
const STATUS_TONE: Record<string, PillTone> = { NEW: 'navy', CONTACTED: 'gold', QUALIFIED: 'teal', REGISTERED: 'teal', LOST: 'rose' };
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export function AdmissionsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [kpis, setKpis] = useState({ new: 0, qualified: 0, registered: 0, conv: null as number | null });
  const [mode, setMode] = useState<'list' | 'create' | { edit: Lead }>('list');
  const [detail, setDetail] = useState<Lead | null>(null);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Lead>(
    (p) => fetchLeads(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    const p = '/admission-leads/';
    Promise.all([fetchCount(p, { status: 'NEW' }), fetchCount(p, { status: 'QUALIFIED' }), fetchCount(p, { status: 'REGISTERED' }), fetchCount(p, {})])
      .then(([n, q, reg, total]) => setKpis({ new: n, qualified: q, registered: reg, conv: total ? Math.round((reg / total) * 100) : null }))
      .catch(() => {});
  }, [bump]);

  const setStatus = async (l: Lead, status: string) => {
    try { const u = await updateLead(l.id, { status }); if (detail) setDetail(u); fire('success', 'Statut mis à jour.'); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Mise à jour impossible.'); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      [
        { kind: 'text', name: 'parent_name', label: 'Nom du parent', placeholder: 'Mme / M. …', icon: User, required: true },
        { kind: 'text', name: 'child_name', label: 'Nom de l’enfant', placeholder: 'Prénom Nom', icon: GraduationCap },
      ],
      [
        { kind: 'tel', name: 'parent_phone', label: 'Téléphone', placeholder: '06 …', icon: Phone },
        { kind: 'email', name: 'parent_email', label: 'Email', placeholder: 'parent@email.com', icon: Mail },
      ],
      [
        { kind: 'text', name: 'desired_grade', label: 'Niveau souhaité', placeholder: 'CP, 6ème…', icon: GraduationCap },
        { kind: 'select', name: 'preferred_language', label: 'Langue préférée', options: [{ value: '', label: '—' }, ...LEAD_LANGS] },
      ],
      [
        { kind: 'text', name: 'source', label: 'Source', placeholder: 'WhatsApp, site web, recommandation…', icon: Tag },
        { kind: 'select', name: 'status', label: 'Statut', options: LEAD_STATUS },
      ],
      { kind: 'textarea', name: 'notes', label: 'Notes', placeholder: 'Échange, besoins, suivi…', rows: 3 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le prospect' : 'Nouveau prospect'} subtitle="Pipeline d’admissions." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { parent_name: editing.parent_name, child_name: editing.child_name, parent_phone: editing.parent_phone, parent_email: editing.parent_email, desired_grade: editing.desired_grade, preferred_language: editing.preferred_language, source: editing.source, status: editing.status, notes: editing.notes }
            : { status: 'NEW' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le prospect'} successMessage={editing ? 'Prospect mis à jour.' : 'Prospect créé.'}
          validate={(v) => (!v.parent_name ? 'Saisissez le nom du parent.' : null)}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { parent_name: String(v.parent_name), child_name: String(v.child_name || ''), parent_phone: String(v.parent_phone || ''), parent_email: String(v.parent_email || ''), desired_grade: String(v.desired_grade || ''), preferred_language: String(v.preferred_language || ''), source: String(v.source || ''), status: String(v.status), notes: String(v.notes || '') };
            if (editing) await updateLead(editing.id, body); else await createLead(body);
          }}
        />
      </FormShell>
    );
  }

  if (detail) {
    const l = detail;
    return (
      <>
        <DetailView
          title={l.parent_name} subtitle={l.child_name ? `Enfant : ${l.child_name}` : 'Prospect'} onBack={() => setDetail(null)} avatar={{ name: l.parent_name }}
          badge={<>
            <Pill tone={STATUS_TONE[l.status] ?? 'slate'} dot>{SL[l.status] ?? l.status}</Pill>
            {l.handled_by_ai && <Pill tone="navy"><Sparkles size={11} /> IA</Pill>}
          </>}
          actions={<>
            <div className="w-[170px]"><FormSelect size="sm" value={l.status} onChange={(v) => setStatus(l, v)} options={LEAD_STATUS} /></div>
            <button type="button" onClick={() => setMode({ edit: l })} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
          </>}
          sections={[{ title: 'Prospect', fields: [
            { label: 'Parent', value: l.parent_name, icon: <User size={15} /> },
            { label: 'Téléphone', value: l.parent_phone || '—', icon: <Phone size={15} /> },
            { label: 'Email', value: l.parent_email || '—', icon: <Mail size={15} /> },
            { label: 'Enfant', value: l.child_name || '—', icon: <GraduationCap size={15} /> },
            { label: 'Niveau souhaité', value: l.desired_grade || '—', icon: <GraduationCap size={15} /> },
            { label: 'Langue', value: LL[l.preferred_language] ?? l.preferred_language ?? '—', icon: <Languages size={15} /> },
            { label: 'Source', value: l.source || '—', icon: <Tag size={15} /> },
            { label: 'Reçu le', value: dtm(l.created_at), icon: <Tag size={15} /> },
            { label: 'Notes', value: l.notes || '—', icon: <FileText size={15} /> },
          ] }]}
        >
          {l.transcript && (
            <div className="t-surface mt-5 rounded-2xl border t-border p-4">
              <div className="t-text mb-2 flex items-center gap-1.5 text-[13px] font-semibold"><Sparkles size={14} className="t-text-3" /> Transcription de l’appel</div>
              <p className="t-text-2 whitespace-pre-wrap text-[12.5px] leading-relaxed">{l.transcript}</p>
            </div>
          )}
        </DetailView>
        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </>
    );
  }

  const columns: Column<Lead>[] = [
    { key: 'parent', header: 'Parent', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Parent, enfant, source…' }, render: (l) => <span className="flex min-w-0 items-center gap-2.5"><Avatar name={l.parent_name} size={26} /><span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{l.parent_name}</span><span className="t-text-3 block truncate text-[11px]">{l.child_name || l.parent_phone || '—'}</span></span></span> },
    { key: 'grade', header: 'Niveau', width: '0.9fr', render: (l) => <span className="t-text-2 text-[12px]">{l.desired_grade || '—'}</span> },
    { key: 'contact', header: 'Contact', width: '1.3fr', render: (l) => <span className="t-text-2 truncate text-[12px]">{l.parent_phone || l.parent_email || '—'}</span> },
    { key: 'lang', header: 'Langue', width: '0.9fr', filter: { type: 'select', key: 'preferred_language', options: LEAD_LANGS }, render: (l) => <span className="t-text-2 text-[12px]">{LL[l.preferred_language] ?? l.preferred_language ?? '—'}</span> },
    { key: 'source', header: 'Source', width: '1fr', filter: { type: 'select', key: 'handled_by_ai', options: [{ value: 'true', label: 'Agent IA' }, { value: 'false', label: 'Manuel' }] }, render: (l) => <span className="t-text-3 truncate text-[12px] inline-flex items-center gap-1">{l.handled_by_ai && <Sparkles size={11} style={{ color: 'var(--accent)' }} />}{l.source || '—'}</span> },
    { key: 'status', header: 'Statut', width: '1.3fr', filter: { type: 'select', key: 'status', options: LEAD_STATUS }, render: (l) => <div className="max-w-[150px]"><FormSelect size="sm" value={l.status} onChange={(v) => setStatus(l, v)} options={LEAD_STATUS} /></div> },
    { key: 'created', header: 'Reçu le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (l) => <span className="num t-text-3 text-[12px]">{fmtDate(l.created_at)}</span> },
    { key: 'actions', header: '', width: '92px', align: 'right', render: (l) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Détail" onClick={() => setDetail(l)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: l })}><Pencil size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="admissions" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text flex items-center gap-2 text-[24px] font-semibold"><UserPlus size={22} className="t-text-3" /> Admissions</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Le pipeline des prospects et demandes d’inscription.</p>
        </div>
        <AddButton label="Nouveau prospect" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Nouveaux" value={kpis.new} tone="navy" />
        <KpiCard label="Qualifiés" value={kpis.qualified} tone="gold" />
        <KpiCard label="Inscrits" value={kpis.registered} tone="teal" />
        <KpiCard label="Taux de conversion" value={kpis.conv === null ? '—' : kpis.conv} sub={kpis.conv === null ? '' : '%'} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(l) => setDetail(l)} filters={filters} onFiltersChange={setFilters} minWidth={1240} emptyMessage={error ?? 'Aucun prospect.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
