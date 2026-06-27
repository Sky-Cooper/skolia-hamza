import { useEffect, useState, type ReactNode } from 'react';
import { Eye, Pencil, UserX, UserCheck, Briefcase, ChevronLeft, Star, CalendarDays, User, Mail, Phone, Loader2, Hash, MapPin, Users, ChevronRight, CreditCard, Car } from 'lucide-react';
import {
  GridTable, KpiCard, KpiGrid, Pagination, AddButton, Pill, Panel, EntityForm, Toast, ConfirmDialog, DetailView,
  type Column, type FilterValues, type PillTone, type KpiTone, type EntityRow, type ToastType,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError } from '../../lib/api';
import {
  fetchMemberships, countMemberships, updateMembership, USERS_PAGE_SIZE,
  fetchUser, updateUser, fetchStudentProfileByUser, updateStudentProfile,
  fetchStudentRelations, linkParentStudent, updateParentStudent, fetchExistingParents,
  fetchParentRelations, fetchStudentProfile,
  type Membership, type FilterParams, type StudentProfileFull, type ParentRelation,
} from './api';
import { StudentDetailView } from '../academic/MatieresAffectationPage';

const ROLE_LABEL: Record<string, string> = {
  SUPERADMIN: 'Super Admin', DIRECTOR: 'Directeur', ADMINISTRATOR: 'Administrateur',
  TEACHER: 'Enseignant', PARENT: 'Parent', STUDENT: 'Élève', DRIVER: 'Chauffeur',
};
const ROLE_TONE: Record<string, PillTone> = {
  DIRECTOR: 'gold', ADMINISTRATOR: 'navy', TEACHER: 'teal', PARENT: 'gold', STUDENT: 'navy', DRIVER: 'slate', SUPERADMIN: 'navy',
};

const ROLE_OPTS = [
  { value: 'ADMINISTRATOR', label: 'Administrateur' }, { value: 'TEACHER', label: 'Enseignant' },
  { value: 'PARENT', label: 'Parent' }, { value: 'STUDENT', label: 'Élève' },
  { value: 'DRIVER', label: 'Chauffeur' }, { value: 'DIRECTOR', label: 'Directeur' },
];
const STATUS_OPTS = [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Inactif' }];

const fmtDate = (s: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

const KPI_SPECS: { label: string; params?: FilterParams; tone: KpiTone }[] = [
  { label: 'Total', tone: 'default' },
  { label: 'Enseignants', params: { user_role: 'TEACHER' }, tone: 'teal' },
  { label: 'Parents', params: { user_role: 'PARENT' }, tone: 'gold' },
  { label: 'Élèves', params: { user_role: 'STUDENT' }, tone: 'navy' },
];

function UsersKpis({ reloadKey }: { reloadKey: number }) {
  const [counts, setCounts] = useState<(number | null)[]>(() => KPI_SPECS.map(() => null));
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all(KPI_SPECS.map((sp) => countMemberships(sp.params).catch(() => null))).then((res) => {
      if (!active) return;
      setCounts(res);
      setLoading(false);
    });
    return () => { active = false; };
  }, [reloadKey]);
  return (
    <KpiGrid>
      {KPI_SPECS.map((sp, i) => <KpiCard key={sp.label} label={sp.label} value={counts[i] ?? '—'} tone={sp.tone} loading={loading} />)}
    </KpiGrid>
  );
}

export function UsersListView({ onAdd, reloadKey }: { onAdd: () => void; reloadKey: number }) {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const { data, count, page, setPage, loading, error } = usePaginatedList<Membership>(
    (p) => fetchMemberships(p, filters as FilterParams),
    [reloadKey, bump, filters],
    { forbiddenMessage: 'Accès réservé à la direction.', errorMessage: 'Impossible de charger les utilisateurs.' },
  );

  const [detail, setDetail] = useState<Membership | null>(null);
  const [editRow, setEditRow] = useState<Membership | null>(null);
  const [confirmRow, setConfirmRow] = useState<Membership | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const toggleActive = async (m: Membership) => {
    setBusy(true);
    try {
      await updateMembership(m.id, { is_active: !m.is_active });
      fire('success', m.is_active ? 'Utilisateur désactivé.' : 'Utilisateur réactivé.');
      setConfirmRow(null);
      setDetail(null);
      refresh();
    } catch (err) {
      fire('error', err instanceof ApiError ? err.firstMessage : (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const roleBadge = (m: Membership) => <Pill tone={ROLE_TONE[m.user_role] ?? 'slate'}>{ROLE_LABEL[m.user_role] ?? m.user_role}</Pill>;
  const statusBadge = (m: Membership) => <Pill tone={m.is_active ? 'teal' : 'rose'} dot>{m.is_active ? 'Actif' : 'Inactif'}</Pill>;

  const columns: Column<Membership>[] = [
    {
      key: 'user', header: 'Utilisateur', width: '2fr', filter: { type: 'search', key: 'search', placeholder: 'Nom, email…' },
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={r.user_full_name || '—'} size={30} />
          <div className="min-w-0 leading-tight">
            <div className="t-text truncate text-[13px] font-medium">{r.user_full_name || '—'}</div>
            <div className="t-text-3 truncate text-[11px]">{r.user_email}</div>
          </div>
        </div>
      ),
    },
    { key: 'user_role', header: 'Rôle', width: '1fr', filter: { type: 'select', key: 'user_role', options: ROLE_OPTS }, render: (r) => <Pill tone={ROLE_TONE[r.user_role] ?? 'slate'}>{ROLE_LABEL[r.user_role] ?? r.user_role}</Pill> },
    { key: 'job_title', header: 'Poste', width: '1fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.job_title || '—'}</span> },
    { key: 'is_active', header: 'Statut', width: '1fr', filter: { type: 'select', key: 'is_active', options: STATUS_OPTS }, render: (r) => <Pill tone={r.is_active ? 'teal' : 'rose'} dot>{r.is_active ? 'Actif' : 'Inactif'}</Pill> },
    { key: 'created_at', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtDate(r.created_at)}</span> },
    {
      key: 'actions', header: '', width: '108px', align: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <ActBtn title="Détail" onClick={() => setDetail(r)}><Eye size={15} /></ActBtn>
          <ActBtn title="Modifier" onClick={() => setEditRow(r)}><Pencil size={14} /></ActBtn>
          <ActBtn title={r.is_active ? 'Désactiver' : 'Activer'} onClick={() => setConfirmRow(r)}>
            {r.is_active ? <UserX size={15} /> : <UserCheck size={15} />}
          </ActBtn>
        </div>
      ),
    },
  ];

  return (
    <>
      {editRow ? (
        <EditUserView membership={editRow} onCancel={() => setEditRow(null)} onDone={() => { setEditRow(null); setDetail(null); refresh(); }} />
      ) : detail && detail.user_role === 'STUDENT' ? (
        <StudentMembershipDetail
          membership={detail}
          onBack={() => setDetail(null)}
          onEdit={() => setEditRow(detail)}
          onToggle={() => setConfirmRow(detail)}
        />
      ) : detail && detail.user_role === 'PARENT' ? (
        <ParentMembershipDetail
          membership={detail}
          onBack={() => setDetail(null)}
          onEdit={() => setEditRow(detail)}
          onToggle={() => setConfirmRow(detail)}
        />
      ) : detail ? (
        <DetailView
          title={detail.user_full_name || 'Utilisateur'}
          subtitle={detail.user_email}
          onBack={() => setDetail(null)}
          avatar={{ name: detail.user_full_name || '—' }}
          badge={<>{roleBadge(detail)}{statusBadge(detail)}</>}
          actions={
            <>
              <button type="button" onClick={() => setEditRow(detail)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}>
                <Pencil size={13} /> Modifier
              </button>
              <button type="button" onClick={() => setConfirmRow(detail)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: detail.is_active ? 'var(--rose)' : 'var(--teal)' }}>
                {detail.is_active ? <><UserX size={13} /> Désactiver</> : <><UserCheck size={13} /> Activer</>}
              </button>
            </>
          }
          sections={[
            {
              fields: [
                { label: 'Poste', value: detail.job_title, icon: <Briefcase size={15} /> },
                { label: 'Contact principal', value: detail.is_primary ? 'Oui' : 'Non', icon: <Star size={15} /> },
                { label: 'Créé le', value: fmtDate(detail.created_at), icon: <CalendarDays size={15} /> },
              ],
            },
          ]}
        />
      ) : (
        <div data-route="utilisateurs" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
          <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
            <div>
              <h1 className="t-text text-[24px] font-semibold">Utilisateurs</h1>
              <p className="t-text-2 mt-0.5 text-[13px]">Tous les comptes de votre établissement.</p>
            </div>
            <AddButton label="Nouvel utilisateur" onClick={onAdd} />
          </section>

          <UsersKpis reloadKey={reloadKey} />
          <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={920} emptyMessage={error ?? 'Aucun utilisateur.'} />
          <Pagination page={page} count={count} pageSize={USERS_PAGE_SIZE} onChange={setPage} />
        </div>
      )}

      {/* Deactivate / reactivate */}
      <ConfirmDialog
        open={!!confirmRow}
        title={confirmRow?.is_active ? 'Désactiver' : 'Réactiver'}
        tone={confirmRow?.is_active ? 'danger' : 'gold'}
        confirmLabel={confirmRow?.is_active ? 'Désactiver' : 'Réactiver'}
        loading={busy}
        onCancel={() => setConfirmRow(null)}
        onConfirm={() => confirmRow && toggleActive(confirmRow)}
        message={confirmRow && (
          <>
            {confirmRow.is_active ? 'Désactiver' : 'Réactiver'} le compte de <span className="t-text font-semibold">{confirmRow.user_full_name}</span> ?
            {confirmRow.is_active && <span className="t-text-3"> Il ne pourra plus se connecter.</span>}
          </>
        )}
      />

      <div className="fixed top-4 right-4 z-[200]">
        {toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}
      </div>
    </>
  );
}

function ActBtn({ title, onClick, children }: { title: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" title={title} onClick={(e) => { e.stopPropagation(); onClick(); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition">
      {children}
    </button>
  );
}

/** Parent membership → its detail + all the children (students) linked to it. */
function ParentMembershipDetail({ membership, onBack, onEdit, onToggle }: { membership: Membership; onBack: () => void; onEdit: () => void; onToggle: () => void }) {
  const [relations, setRelations] = useState<ParentRelation[]>([]);
  const [loading, setLoading] = useState(true);
  const [child, setChild] = useState<StudentProfileFull | null>(null);
  const [childLoading, setChildLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchParentRelations(membership.user).then((r) => active && setRelations(r.results)).catch(() => active && setRelations([])).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [membership.user]);

  const openChild = (studentId: number) => {
    setChildLoading(true);
    fetchStudentProfile(studentId).then(setChild).catch(() => setChild(null)).finally(() => setChildLoading(false));
  };

  if (child) return <StudentDetailView student={child} className={child.current_classroom_name ?? undefined} onBack={() => setChild(null)} />;

  const actions = (
    <>
      <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
      <button type="button" onClick={onToggle} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: membership.is_active ? 'var(--rose)' : 'var(--teal)' }}>
        {membership.is_active ? <><UserX size={13} /> Désactiver</> : <><UserCheck size={13} /> Activer</>}
      </button>
    </>
  );

  return (
    <DetailView
      title={membership.user_full_name || 'Parent'}
      subtitle={membership.user_email}
      onBack={onBack}
      avatar={{ name: membership.user_full_name || '—' }}
      badge={<><Pill tone="gold">Parent</Pill><Pill tone={membership.is_active ? 'teal' : 'slate'} dot>{membership.is_active ? 'Actif' : 'Archivé'}</Pill></>}
      actions={actions}
      sections={[{
        fields: [
          { label: 'Poste', value: membership.job_title, icon: <Briefcase size={15} /> },
          { label: 'Contact principal', value: membership.is_primary ? 'Oui' : 'Non', icon: <Star size={15} /> },
          { label: 'Enfants liés', value: loading ? '…' : String(relations.length), icon: <Users size={15} /> },
          { label: 'Créé le', value: fmtDate(membership.created_at), icon: <CalendarDays size={15} /> },
        ],
      }]}
    >
      <Panel>
        <div className="mb-3.5 flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><Users size={15} /></span>
          <h2 className="t-text text-[14px] font-semibold">Enfants liés <span className="t-text-3 ml-1 text-[12px] font-normal">{loading ? '' : relations.length}</span></h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 size={18} className="t-text-3 animate-spin" /></div>
        ) : relations.length === 0 ? (
          <p className="t-text-3 py-2 text-[13px]">Aucun élève n’est lié à ce parent.</p>
        ) : (
          <div className="space-y-2">
            {relations.map((r) => (
              <button
                key={r.id} type="button" onClick={() => openChild(r.student)} disabled={childLoading}
                className="t-hover ring-focus flex w-full items-center gap-3 rounded-xl border t-border px-3.5 py-3 text-left transition disabled:opacity-60"
                style={{ background: 'var(--panel)' }}
              >
                <Avatar name={r.student_full_name || 'Élève'} size={32} />
                <div className="min-w-0 flex-1">
                  <div className="t-text truncate text-[13px] font-medium">{r.student_full_name || 'Élève'}</div>
                  <div className="t-text-3 mt-0.5 truncate text-[11.5px]">{relLabel(r.relationship_type)}</div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {r.is_primary_contact && <Pill tone="navy"><Star size={10} /> Principal</Pill>}
                  {r.receives_billing && <Pill tone="teal"><CreditCard size={10} /> Facturation</Pill>}
                  {r.pickup_authorized && <Pill tone="gold"><Car size={10} /> Récupération</Pill>}
                  {childLoading ? <Loader2 size={15} className="t-text-3 animate-spin" /> : <ChevronRight size={16} className="t-text-3" />}
                </div>
              </button>
            ))}
          </div>
        )}
      </Panel>
    </DetailView>
  );
}

/** Student membership → the rich student detail (identité, points, assiduité). */
function StudentMembershipDetail({ membership, onBack, onEdit, onToggle }: { membership: Membership; onBack: () => void; onEdit: () => void; onToggle: () => void }) {
  const [profile, setProfile] = useState<StudentProfileFull | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchStudentProfileByUser(membership.user).then((p) => active && setProfile(p)).catch(() => active && setProfile(null)).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [membership.user]);

  if (loading || !profile) {
    return (
      <div data-route="utilisateurs-detail" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
        <section className="flex items-center gap-3 pt-6 pb-5">
          <button type="button" onClick={onBack} aria-label="Retour" className="t-text-2 t-hover ring-focus flex h-9 items-center gap-1.5 rounded-xl border t-border px-3 text-[13px] font-medium transition"><ChevronLeft size={17} /> Retour</button>
        </section>
        <Panel className="mx-auto flex max-w-2xl items-center justify-center py-16">
          {loading ? <Loader2 size={20} className="t-text-3 animate-spin" /> : <span className="t-text-3 text-[13px]">Profil élève introuvable.</span>}
        </Panel>
      </div>
    );
  }

  return (
    <StudentDetailView
      student={profile}
      className={profile.current_classroom_name ?? undefined}
      onBack={onBack}
      actions={<>
        <button type="button" onClick={onEdit} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={onToggle} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: membership.is_active ? 'var(--rose)' : 'var(--teal)' }}>
          {membership.is_active ? <><UserX size={13} /> Désactiver</> : <><UserCheck size={13} /> Activer</>}
        </button>
      </>}
    />
  );
}

const STAFF_STATUT = [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Inactif' }];
const YESNO = [{ value: 'true', label: 'Oui' }, { value: 'false', label: 'Non' }];
const GENDERS = [{ value: 'MALE', label: 'Garçon' }, { value: 'FEMALE', label: 'Fille' }, { value: 'OTHER', label: 'Autre' }];

/**
 * Edit page that loads the user's account (name/email/phone) and — for students —
 * their profile, then edits all of it across the matching endpoints.
 */
function EditUserView({ membership, onCancel, onDone }: { membership: Membership; onCancel: () => void; onDone: () => void }) {
  const isStudent = membership.user_role === 'STUDENT';
  const [account, setAccount] = useState<{ first_name: string; last_name: string; email: string; phone_number: string | null } | null>(null);
  const [profile, setProfile] = useState<StudentProfileFull | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetchUser(membership.user).catch(() => null),
      isStudent ? fetchStudentProfileByUser(membership.user).catch(() => null) : Promise.resolve(null),
    ]).then(([acc, prof]) => {
      if (!active) return;
      setAccount(acc ?? { first_name: '', last_name: '', email: membership.user_email, phone_number: '' });
      setProfile(prof);
      setLoading(false);
    });
    return () => { active = false; };
  }, [membership.user, membership.user_email, isStudent]);

  const header = (
    <section className="flex items-center gap-3 pt-6 pb-6">
      <button type="button" onClick={onCancel} aria-label="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition">
        <ChevronLeft size={18} />
      </button>
      <div className="min-w-0">
        <h1 className="t-text truncate text-[22px] font-semibold">Modifier l'utilisateur</h1>
        <p className="t-text-2 mt-0.5 truncate text-[13px]">{membership.user_full_name} · {membership.user_email}</p>
      </div>
    </section>
  );

  if (loading || !account) {
    return (
      <div data-route="utilisateurs-edit" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
        {header}
        <Panel className="mx-auto flex max-w-2xl items-center justify-center py-16">
          <Loader2 size={20} className="t-text-3 animate-spin" />
        </Panel>
      </div>
    );
  }

  const rows: EntityRow[] = [
    [
      { kind: 'text', name: 'first_name', label: 'Prénom *', placeholder: 'Yasmine', icon: User },
      { kind: 'text', name: 'last_name', label: 'Nom *', placeholder: 'Berrada', icon: User },
    ],
    [
      { kind: 'email', name: 'email', label: 'Email *', placeholder: 'nom@example.com', icon: Mail },
      { kind: 'tel', name: 'phone_number', label: 'Téléphone', placeholder: '+212…', icon: Phone },
    ],
    ...(isStudent
      ? ([
          [
            { kind: 'select', name: 'gender', label: 'Genre', options: GENDERS, placeholder: 'Optionnel…' },
            { kind: 'date', name: 'date_of_birth', label: 'Date de naissance' },
          ],
          [
            { kind: 'text', name: 'admission_number', label: "Numéro d'inscription", placeholder: 'Optionnel', icon: Hash },
            { kind: 'text', name: 'birth_place', label: 'Lieu de naissance', placeholder: 'Casablanca', icon: MapPin },
          ],
          [
            { kind: 'select', name: 'transport_required', label: 'Transport', options: YESNO },
            { kind: 'select', name: 'canteen_required', label: 'Cantine', options: YESNO },
          ],
          { kind: 'textarea', name: 'special_notes', label: 'Notes', rows: 2 },
        ] as EntityRow[])
      : ([{ kind: 'text', name: 'job_title', label: 'Poste', placeholder: 'Ex. Coordinateur', icon: Briefcase }] as EntityRow[])),
    [
      { kind: 'select', name: 'is_active', label: 'Statut', options: STAFF_STATUT },
      { kind: 'select', name: 'is_primary', label: 'Contact principal', options: YESNO },
    ],
  ];

  const initial: Record<string, string> = {
    first_name: account.first_name, last_name: account.last_name, email: account.email, phone_number: account.phone_number ?? '',
    job_title: membership.job_title ?? '',
    is_active: String(membership.is_active), is_primary: String(membership.is_primary),
    ...(isStudent && profile
      ? {
          gender: profile.gender ?? '', date_of_birth: profile.date_of_birth ?? '', birth_place: profile.birth_place ?? '', admission_number: profile.admission_number ?? '',
          transport_required: String(profile.transport_required ?? false), canteen_required: String(profile.canteen_required ?? false),
          special_notes: profile.special_notes ?? '',
        }
      : {}),
  };

  return (
    <div data-route="utilisateurs-edit" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      {header}
      <Panel className="mx-auto max-w-2xl">
        <EntityForm
          rows={rows}
          initial={initial}
          successMessage="Utilisateur mis à jour."
          validate={(v) => (!v.first_name ? 'Le prénom est requis.' : !v.last_name ? 'Le nom est requis.' : !v.email ? "L'email est requis." : null)}
          onCancel={onCancel}
          onSuccess={onDone}
          onSubmit={async (v) => {
            await updateUser(membership.user, {
              first_name: String(v.first_name), last_name: String(v.last_name),
              email: String(v.email), phone_number: String(v.phone_number || ''),
            });
            // Only PATCH membership fields that actually changed — re-sending an
            // unchanged is_primary=true trips the "one primary per school" rule.
            const memBody: Parameters<typeof updateMembership>[1] = {};
            if (String(v.job_title || '') !== (membership.job_title ?? '')) memBody.job_title = String(v.job_title || '');
            if ((v.is_active === 'true') !== membership.is_active) memBody.is_active = v.is_active === 'true';
            if ((v.is_primary === 'true') !== membership.is_primary) memBody.is_primary = v.is_primary === 'true';
            if (Object.keys(memBody).length) await updateMembership(membership.id, memBody);
            if (isStudent && profile) {
              await updateStudentProfile(profile.id, {
                first_name: String(v.first_name), last_name: String(v.last_name),
                gender: String(v.gender || ''), date_of_birth: v.date_of_birth ? String(v.date_of_birth) : null,
                birth_place: String(v.birth_place || ''),
                admission_number: String(v.admission_number || ''),
                transport_required: v.transport_required === 'true', canteen_required: v.canteen_required === 'true',
                special_notes: String(v.special_notes || ''), is_active: v.is_active === 'true',
              });
            }
          }}
        />
      </Panel>
      {isStudent && profile && <StudentParentsPanel studentId={profile.id} />}
    </div>
  );
}

const REL_TYPES = [
  { value: 'MOTHER', label: 'Mère' }, { value: 'FATHER', label: 'Père' },
  { value: 'GUARDIAN', label: 'Tuteur' }, { value: 'OTHER', label: 'Autre' },
];
const relLabel = (v: string) => REL_TYPES.find((t) => t.value === v)?.label ?? v;

/** Manage a student's parent links: list, add, or change (the API has no unlink). */
function StudentParentsPanel({ studentId }: { studentId: number }) {
  const [relations, setRelations] = useState<ParentRelation[]>([]);
  const [parents, setParents] = useState<{ value: number; label: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<'list' | 'add' | ParentRelation>('list');

  const load = () => { fetchStudentRelations(studentId).then((r) => setRelations(r.results)).catch(() => {}); };
  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchStudentRelations(studentId), fetchExistingParents()]).then(([r, p]) => {
      if (!active) return;
      setRelations(r.results); setParents(p as { value: number; label: string }[]); setLoading(false);
    }).catch(() => active && setLoading(false));
    return () => { active = false; };
  }, [studentId]);

  const rows = (): EntityRow[] => [
    { kind: 'select', name: 'parent', label: 'Parent *', options: parents, searchable: true, placeholder: parents.length ? 'Rechercher un parent…' : 'Aucun parent — créez-en un dans Utilisateurs' },
    { kind: 'select', name: 'relationship_type', label: 'Lien de parenté', options: REL_TYPES },
    [
      { kind: 'select', name: 'is_primary_contact', label: 'Contact principal', options: YESNO },
      { kind: 'select', name: 'receives_billing', label: 'Reçoit la facture', options: YESNO },
    ],
    { kind: 'select', name: 'pickup_authorized', label: "Autorisé à récupérer l'élève", options: YESNO },
  ];

  if (mode !== 'list') {
    const editing = mode === 'add' ? null : mode;
    return (
      <Panel className="mx-auto mt-5 max-w-2xl">
        <div className="mb-4 flex items-center gap-2">
          <button type="button" onClick={() => setMode('list')} aria-label="Retour" className="t-text-3 t-hover ring-focus flex h-8 w-8 items-center justify-center rounded-lg transition">
            <ChevronLeft size={16} />
          </button>
          <h2 className="t-text text-[15px] font-semibold">{editing ? 'Modifier le parent' : 'Lier un parent'}</h2>
        </div>
        <EntityForm
          rows={rows()}
          initial={editing
            ? { parent: String(editing.parent), relationship_type: editing.relationship_type, is_primary_contact: String(editing.is_primary_contact), receives_billing: String(editing.receives_billing), pickup_authorized: String(editing.pickup_authorized) }
            : { parent: '', relationship_type: 'GUARDIAN', is_primary_contact: 'false', receives_billing: 'true', pickup_authorized: 'true' }}
          submitLabel={editing ? 'Enregistrer' : 'Lier le parent'}
          successMessage={editing ? 'Parent mis à jour.' : 'Parent lié.'}
          validate={(v) => (!v.parent ? 'Sélectionnez un parent.' : null)}
          onCancel={() => setMode('list')}
          onSuccess={() => { setMode('list'); load(); }}
          onSubmit={async (v) => {
            const body = { relationship_type: String(v.relationship_type), is_primary_contact: v.is_primary_contact === 'true', receives_billing: v.receives_billing === 'true', pickup_authorized: v.pickup_authorized === 'true' };
            if (editing) await updateParentStudent(editing.id, { ...body, parent: Number(v.parent) });
            else await linkParentStudent({ parent: Number(v.parent), student: studentId, ...body });
          }}
        />
      </Panel>
    );
  }

  return (
    <Panel className="mx-auto mt-5 max-w-2xl">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="t-text text-[15px] font-semibold">Parents <span className="t-text-3 text-[13px] font-normal">{relations.length}</span></h2>
        <AddButton label="Ajouter un parent" onClick={() => setMode('add')} />
      </div>
      {loading ? (
        <div className="flex justify-center py-6"><Loader2 size={18} className="t-text-3 animate-spin" /></div>
      ) : relations.length === 0 ? (
        <p className="t-text-3 py-4 text-[13px]">Aucun parent lié à cet élève.</p>
      ) : (
        <div className="space-y-2">
          {relations.map((r) => (
            <div key={r.id} className="flex items-center justify-between gap-3 rounded-xl border t-border p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={r.parent_full_name} size={30} />
                <div className="min-w-0">
                  <div className="t-text truncate text-[13px] font-medium">{r.parent_full_name}</div>
                  <div className="t-text-3 text-[11px]">{relLabel(r.relationship_type)}</div>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                {r.is_primary_contact && <Pill tone="navy">Principal</Pill>}
                {r.receives_billing && <Pill tone="teal">Facturation</Pill>}
                <ActBtn title="Modifier" onClick={() => setMode(r)}><Pencil size={14} /></ActBtn>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="t-text-3 mt-3 text-[11px]">Le déliement n'est pas disponible (l'API ne supprime pas les relations) — vous pouvez changer le parent associé via « Modifier ».</p>
    </Panel>
  );
}
