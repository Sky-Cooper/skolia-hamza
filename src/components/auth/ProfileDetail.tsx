import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Building2,
  Calendar,
  ChevronLeft,
  Globe,
  type LucideIcon,
  Mail,
  MapPin,
  Pencil,
  Phone,
  User as UserIcon,
} from 'lucide-react';
import { ROLE_META, type SchoolDetail, type User } from '../../config/roles';
import { Avatar } from '../icons';
import { ApiError } from '../../lib/api';
import { EntityForm, type EntityRow, type FormValues } from '../../components/ui';
import { updateMe } from '../../features/auth/api';
import { fetchSchool, updateSchool } from '../../features/school/api';
import { useAuth, useNav } from '../../store/uiStore';
import { RoleBadge } from './RoleBadge';

const LANGUAGES = [
  { value: 'FR', label: 'Français' }, { value: 'AR', label: 'العربية' }, { value: 'EN', label: 'English' },
];
const GENDERS = [
  { value: 'MALE', label: 'Homme' }, { value: 'FEMALE', label: 'Femme' }, { value: 'OTHER', label: 'Autre' },
];
const TODAY_ISO = new Date().toLocaleDateString('en-CA');

export type ProfileDetailView = 'user' | 'school';

interface ProfileDetailProps {
  view: ProfileDetailView;
  /** Where the back button returns to (defaults to the dashboard). */
  backTo?: 'dashboard';
}

/* -------------------------------------------------------------------------- */
/* Shared building blocks                                                     */
/* -------------------------------------------------------------------------- */

function Field({
  icon: IconC,
  label,
  value,
}: {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
}) {
  const empty = value === null || value === undefined || value === '';
  return (
    <div className="flex items-start gap-3 py-2.5">
      {IconC && (
        <span className="t-text-3 mt-0.5 shrink-0">
          <IconC size={16} strokeWidth={1.8} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="t-text-3 text-[10.5px] font-semibold tracking-[0.12em] uppercase">
          {label}
        </div>
        <div className={`mt-0.5 text-[13.5px] ${empty ? 't-text-3 italic' : 't-text'}`}>
          {empty ? '—' : value}
        </div>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="border-t t-border px-5 py-3 first:border-t-0">
      <div
        className="pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase"
        style={{ color: 'var(--role)' }}
      >
        {title}
      </div>
      <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2">{children}</div>
    </div>
  );
}

/** Small "Modifier" button used in the detail banners. */
function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="t-hover ring-focus ml-auto flex shrink-0 items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition"
      style={{ color: 'var(--role)' }}
    >
      <Pencil size={13} strokeWidth={2} />
      Modifier
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* User detail                                                                */
/* -------------------------------------------------------------------------- */

function UserView({ user }: { user: User }) {
  const role = user.role;
  const { refreshMe } = useAuth();
  const [editing, setEditing] = useState(false);

  if (editing) {
    const rows: EntityRow[] = [
      { kind: 'image', name: 'avatar', label: 'Photo de profil', previewUrl: user.avatar },
      [
        { kind: 'text', name: 'first_name', label: 'Prénom', placeholder: 'Ahmed', icon: UserIcon },
        { kind: 'text', name: 'last_name', label: 'Nom', placeholder: 'Alami', icon: UserIcon },
      ],
      { kind: 'tel', name: 'phone_number', label: 'Téléphone', placeholder: '+212 6XX XXX XXX', icon: Phone },
      [
        { kind: 'select', name: 'preferred_language', label: 'Langue', options: LANGUAGES },
        { kind: 'select', name: 'gender', label: 'Genre', placeholder: 'Sélectionner…', options: GENDERS },
      ],
      { kind: 'date', name: 'date_of_birth', label: 'Date de naissance', max: TODAY_ISO },
    ];
    return (
      <div className="px-5 py-5">
        <EntityForm
          rows={rows}
          initial={{
            first_name: user.first_name,
            last_name: user.last_name,
            phone_number: user.phone_number ?? '',
            preferred_language: user.preferred_language ?? 'FR',
            gender: user.gender ?? '',
            date_of_birth: user.date_of_birth ?? '',
          }}
          successMessage="Profil mis à jour."
          onCancel={() => setEditing(false)}
          onSuccess={() => setEditing(false)}
          onSubmit={async (v) => {
            await updateMe({
              first_name: String(v.first_name),
              last_name: String(v.last_name),
              phone_number: String(v.phone_number || ''),
              preferred_language: String(v.preferred_language || ''),
              gender: String(v.gender || ''),
              date_of_birth: String(v.date_of_birth || ''),
              avatar: (v.avatar as File | null) ?? null,
            });
            await refreshMe();
          }}
        />
      </div>
    );
  }

  return (
    <>
      {/* Identity banner */}
      <div className="flex items-center gap-4 px-5 pt-5 pb-4">
        {user.avatar ? (
          <img
            src={user.avatar}
            alt={user.full_name}
            className="h-16 w-16 shrink-0 rounded-full object-cover"
          />
        ) : (
          <Avatar name={user.full_name} size={64} />
        )}
        <div className="min-w-0">
          <div className="t-text truncate text-[18px] font-semibold">{user.full_name}</div>
          <div className="t-text-3 truncate text-[12.5px]">{user.email}</div>
          <div className="mt-1.5">
            <RoleBadge role={role} />
          </div>
        </div>
        <EditButton onClick={() => setEditing(true)} />
      </div>

      <Section title="Coordonnées">
        <Field icon={Mail} label="Email" value={user.email} />
        <Field icon={Phone} label="Téléphone" value={user.phone_number} />
        <Field icon={Globe} label="Langue" value={user.preferred_language?.toUpperCase()} />
        <Field icon={Calendar} label="Date de naissance" value={user.date_of_birth} />
      </Section>

      <Section title="Compte">
        <Field label="Rôle" value={ROLE_META[role].label} />
        <Field
          label="Statut"
          value={
            <span style={{ color: user.is_active ? 'var(--teal)' : 'var(--rose)' }}>
              {user.is_active ? 'Actif' : 'Inactif'}
            </span>
          }
        />
        <Field label="Genre" value={user.gender} />
        <Field label="Identifiant" value={`#${user.id}`} />
      </Section>

      {user.school && (
        <Section title="École">
          <Field icon={Building2} label="Nom" value={user.school.name} />
          <Field icon={MapPin} label="Ville" value={user.school.city} />
        </Section>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* School detail                                                              */
/* -------------------------------------------------------------------------- */

function SchoolView({ user }: { user: User }) {
  const { refreshMe } = useAuth();
  const fallback = user.school;
  const [school, setSchool] = useState<SchoolDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!fallback) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchSchool(fallback.id)
      .then((data) => active && setSchool(data))
      .catch((err) => {
        // Non-directors are not allowed the full record — fall back gracefully.
        if (active) {
          setError(
            err instanceof ApiError && err.status === 403
              ? "Détails complets réservés à la direction."
              : "Impossible de charger les détails de l'école.",
          );
        }
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [fallback]);

  if (!fallback) {
    return (
      <div className="t-text-3 px-5 py-10 text-center text-[13px]">
        Aucune école associée à ce compte.
      </div>
    );
  }

  if (editing && school) {
    const rows: EntityRow[] = [
      { kind: 'image', name: 'logo', label: "Logo de l'établissement", shape: 'rounded', previewUrl: school.logo },
      { kind: 'text', name: 'name', label: "Nom de l'établissement", placeholder: 'École Al Khawarizmi', icon: Building2 },
      [
        { kind: 'email', name: 'email', label: 'Email', placeholder: 'contact@ecole.ma', icon: Mail },
        { kind: 'tel', name: 'phone_number', label: 'Téléphone', placeholder: '+212 5XX XXX XXX', icon: Phone },
      ],
      { kind: 'url', name: 'website', label: 'Site web', placeholder: 'https://ecole.ma', icon: Globe },
      { kind: 'text', name: 'address', label: 'Adresse', placeholder: '123 Rue Exemple', icon: MapPin },
      [
        { kind: 'text', name: 'city', label: 'Ville', placeholder: 'Casablanca', icon: MapPin },
        { kind: 'text', name: 'state', label: 'Région', placeholder: 'Casablanca-Settat', icon: MapPin },
      ],
      [
        { kind: 'text', name: 'postal_code', label: 'Code postal', placeholder: '20000', icon: MapPin },
        { kind: 'text', name: 'country', label: 'Pays', placeholder: 'Maroc', icon: Globe },
      ],
      [
        { kind: 'text', name: 'legal_name', label: 'Raison sociale', placeholder: 'SAS École…', icon: Building2 },
        { kind: 'text', name: 'registration_number', label: "N° d'enregistrement", placeholder: 'RC-123456', icon: Building2 },
      ],
      [
        { kind: 'text', name: 'ice', label: 'ICE', placeholder: '00xxxxxxxxxxxxx', icon: Building2 },
        { kind: 'text', name: 'tax_identifier', label: 'Identifiant fiscal', placeholder: 'IF-xxxxxxx', icon: Building2 },
      ],
      [
        { kind: 'text', name: 'professional_tax_number', label: 'Taxe professionnelle', placeholder: 'TP-xxxxxxx', icon: Building2 },
        { kind: 'text', name: 'cnss_number', label: 'N° CNSS', placeholder: 'CNSS-xxxxxxx', icon: Building2 },
      ],
      [
        { kind: 'text', name: 'currency', label: 'Devise', placeholder: 'MAD', icon: Building2 },
        { kind: 'text', name: 'timezone', label: 'Fuseau horaire', placeholder: 'Africa/Casablanca', icon: Globe },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'Décrivez votre établissement…', rows: 4 },
    ];
    const init: FormValues = {};
    for (const k of ['name', 'email', 'phone_number', 'website', 'address', 'city', 'state', 'postal_code', 'country', 'legal_name', 'registration_number', 'ice', 'tax_identifier', 'professional_tax_number', 'cnss_number', 'currency', 'timezone', 'description'] as const) {
      init[k] = (school[k] as string) ?? '';
    }
    return (
      <div className="px-5 py-5">
        <EntityForm
          rows={rows}
          initial={init}
          successMessage="École mise à jour."
          onCancel={() => setEditing(false)}
          onSuccess={() => setEditing(false)}
          onSubmit={async (v) => {
            const body: Record<string, string | File> = {};
            for (const [key, val] of Object.entries(v)) {
              if (val instanceof File) body[key] = val;
              else if (typeof val === 'string' && val !== '') body[key] = val;
            }
            const updated = await updateSchool(school.id, body as Parameters<typeof updateSchool>[1]);
            setSchool(updated);
            refreshMe().catch(() => {});
          }}
        />
      </div>
    );
  }

  const name = school?.name ?? fallback.name;
  const logo = school?.logo ?? fallback.logo;

  return (
    <>
      {/* Banner */}
      <div className="flex items-center gap-4 px-5 pt-5 pb-4">
        {logo ? (
          <img
            src={logo}
            alt={name}
            className="h-16 w-16 shrink-0 rounded-2xl border t-border object-cover"
          />
        ) : (
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white"
            style={{ background: 'var(--accent)' }}
          >
            <Building2 size={28} strokeWidth={1.8} />
          </div>
        )}
        <div className="min-w-0">
          <div className="t-text truncate text-[18px] font-semibold">{name}</div>
          <div className="t-text-3 truncate text-[12.5px]">
            {school?.city ?? fallback.city} · {school?.currency ?? fallback.currency}
          </div>
        </div>
        {/* Only directors can load (and therefore edit) the full record. */}
        {school && <EditButton onClick={() => setEditing(true)} />}
      </div>

      {loading && (
        <div className="t-text-3 px-5 py-8 text-center text-[13px]">Chargement…</div>
      )}

      {error && !loading && (
        <div className="px-5 pb-2">
          <div
            className="rounded-xl px-3 py-2 text-[12px]"
            style={{ background: 'var(--gold-soft)', color: 'var(--gold-600, var(--gold))' }}
          >
            {error}
          </div>
        </div>
      )}

      {school && !loading && (
        <>
          <Section title="Contact">
            <Field icon={Mail} label="Email" value={school.email} />
            <Field icon={Phone} label="Téléphone" value={school.phone_number} />
            <Field icon={Globe} label="Site web" value={school.website} />
            <Field
              icon={MapPin}
              label="Adresse"
              value={[school.address, school.city, school.postal_code, school.country]
                .filter(Boolean)
                .join(', ')}
            />
          </Section>

          <Section title="Informations légales">
            <Field label="Raison sociale" value={school.legal_name} />
            <Field label="N° de registre" value={school.registration_number} />
            <Field label="ICE" value={school.ice} />
            <Field label="Identifiant fiscal" value={school.tax_identifier} />
            <Field label="Taxe professionnelle" value={school.professional_tax_number} />
            <Field label="N° CNSS" value={school.cnss_number} />
          </Section>

          <Section title="Configuration">
            <Field label="Devise" value={school.currency} />
            <Field label="Fuseau horaire" value={school.timezone} />
            <Field
              label="Statut"
              value={
                <span style={{ color: school.is_active ? 'var(--teal)' : 'var(--rose)' }}>
                  {school.is_active ? 'Active' : 'Inactive'}
                </span>
              }
            />
            <Field label="Identifiant" value={`#${school.id}`} />
          </Section>

          {school.description && (
            <Section title="À propos">
              <div className="t-text-2 col-span-full py-2 text-[13px] leading-relaxed">
                {school.description}
              </div>
            </Section>
          )}
        </>
      )}

      {/* Fallback-only view when full detail is unavailable */}
      {!school && !loading && (
        <Section title="École">
          <Field icon={Building2} label="Nom" value={fallback.name} />
          <Field icon={MapPin} label="Ville" value={fallback.city} />
          <Field label="Devise" value={fallback.currency} />
          <Field label="Fuseau horaire" value={fallback.timezone} />
        </Section>
      )}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Page                                                                       */
/* -------------------------------------------------------------------------- */

export function ProfileDetail({ view, backTo = 'dashboard' }: ProfileDetailProps) {
  const { user } = useAuth();
  const { setRoute } = useNav();

  if (!user) return null;

  const title = view === 'user' ? 'Mon profil' : 'Mon école';
  const subtitle =
    view === 'user'
      ? "Vos informations personnelles et d'accès."
      : "Les informations de votre établissement.";
  const TitleIcon = view === 'user' ? UserIcon : Building2;

  return (
    <div
      data-route={view}
      className="px-6 pb-16 lg:px-10"
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      {/* Page header */}
      <section className="flex flex-wrap items-center gap-3 pt-6 pb-6">
        <button
          type="button"
          onClick={() => setRoute(backTo)}
          className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition"
          aria-label="Retour"
        >
          <ChevronLeft size={18} />
        </button>
        <div
          className="flex h-11 w-11 items-center justify-center rounded-2xl text-white"
          style={{ background: 'var(--accent)' }}
        >
          <TitleIcon size={20} strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="t-text text-[24px] font-semibold">{title}</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">{subtitle}</p>
        </div>
      </section>

      {/* Detail card */}
      <div
        className="t-surface mx-auto max-w-3xl overflow-hidden rounded-2xl border t-border"
        style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}
      >
        {view === 'user' ? <UserView user={user} /> : <SchoolView user={user} />}
      </div>
    </div>
  );
}
