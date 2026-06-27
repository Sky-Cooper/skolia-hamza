import { useState } from 'react';
import { ChevronLeft, User, Mail, Phone, Lock, Shield, GraduationCap, Users as UsersIcon, Bus, UserRound } from 'lucide-react';
import { EntityForm, Panel, type EntityRow, type FormValues } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { createUser, type CreatableRole } from './api';
import { StudentForm } from './StudentForm';
import { UsersListView } from './UsersListView';

const ROLE_META: Record<CreatableRole, { label: string; icon: typeof Shield; color: string; hint: string }> = {
  ADMINISTRATOR: { label: 'Administrateur', icon: Shield, color: '#6366F1', hint: 'Gère l’établissement avec le directeur.' },
  TEACHER: { label: 'Enseignant', icon: GraduationCap, color: '#14B8A6', hint: 'Classes, notes, présences et devoirs.' },
  PARENT: { label: 'Parent', icon: UsersIcon, color: '#D4A843', hint: 'Suit la scolarité via l’app mobile.' },
  DRIVER: { label: 'Chauffeur', icon: Bus, color: '#3B82F6', hint: 'Trajets et embarquements (app mobile).' },
  STUDENT: { label: 'Élève', icon: UserRound, color: '#0EA5E9', hint: 'Dossier complet : profil, classe, parent et accès mobile (optionnel).' },
};

export function UsersPage() {
  const [view, setView] = useState<'list' | 'create'>('list');
  const [reloadKey, setReloadKey] = useState(0);

  if (view === 'create') {
    return <CreateUserView onBack={() => setView('list')} onCreated={() => { setView('list'); setReloadKey((k) => k + 1); }} />;
  }
  return <UsersListView onAdd={() => setView('create')} reloadKey={reloadKey} />;
}

function CreateUserView({ onBack, onCreated }: { onBack: () => void; onCreated: () => void }) {
  const { role: myRole } = useAuth();
  const canCreateAdmin = myRole === 'DIRECTOR' || myRole === 'SUPERADMIN';
  const roles: CreatableRole[] = [
    ...(canCreateAdmin ? (['ADMINISTRATOR'] as CreatableRole[]) : []),
    'TEACHER', 'PARENT', 'DRIVER', 'STUDENT',
  ];
  const [role, setRole] = useState<CreatableRole>(roles[0]);

  return (
    <div data-route="utilisateurs-create" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex items-center gap-3 pt-6 pb-6">
        <button type="button" onClick={onBack} aria-label="Retour" className="t-text-3 t-hover ring-focus flex h-9 w-9 items-center justify-center rounded-xl transition">
          <ChevronLeft size={18} />
        </button>
        <h1 className="t-text text-[22px] font-semibold">Nouvel utilisateur</h1>
      </section>

      <div className="mx-auto max-w-2xl">
        <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {roles.map((r) => {
            const meta = ROLE_META[r];
            const Icon = meta.icon;
            const active = r === role;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRole(r)}
                className="ring-focus flex flex-col items-center gap-2 rounded-2xl border px-2 py-3.5 transition-all"
                style={{ borderColor: active ? meta.color : 'var(--border)', background: active ? `color-mix(in srgb, ${meta.color} 10%, transparent)` : 'var(--surface)' }}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ color: meta.color, background: `color-mix(in srgb, ${meta.color} 14%, transparent)` }}>
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span className="text-[12px] font-medium" style={{ color: active ? meta.color : 'var(--text-secondary)' }}>{meta.label}</span>
              </button>
            );
          })}
        </div>

        <p className="t-text-3 mb-4 text-[12px]">{ROLE_META[role].hint}</p>

        <Panel>
          {role === 'STUDENT' ? (
            <StudentForm onDone={onCreated} />
          ) : (
            <CreateUserForm key={role} role={role} roleLabel={ROLE_META[role].label} onDone={onCreated} onCancel={onBack} />
          )}
        </Panel>
      </div>
    </div>
  );
}

function CreateUserForm({ role, roleLabel, onDone, onCancel }: { role: CreatableRole; roleLabel: string; onDone: () => void; onCancel: () => void }) {
  const rows: EntityRow[] = [
    { kind: 'image', name: 'avatar', label: 'Photo (optionnel)' },
    [
      { kind: 'text', name: 'first_name', label: 'Prénom *', placeholder: 'Ahmed', icon: User },
      { kind: 'text', name: 'last_name', label: 'Nom *', placeholder: 'Alami', icon: User },
    ],
    { kind: 'email', name: 'email', label: 'E-mail *', placeholder: 'membre@ecole.ma', icon: Mail },
    { kind: 'tel', name: 'phone_number', label: 'Téléphone', placeholder: '+212 6XX XXX XXX', icon: Phone },
    [
      { kind: 'password', name: 'password', label: 'Mot de passe *', placeholder: '••••••••', icon: Lock, minLength: 8 },
      { kind: 'password', name: 'password_confirm', label: 'Confirmer *', placeholder: '••••••••', icon: Lock, minLength: 8 },
    ],
  ];

  const validate = (v: FormValues) => {
    if (!v.first_name || !v.last_name || !v.email || !v.password || !v.password_confirm) return 'Veuillez remplir tous les champs obligatoires.';
    if (String(v.password).length < 8) return 'Le mot de passe doit contenir au moins 8 caractères.';
    if (v.password !== v.password_confirm) return 'Les mots de passe ne correspondent pas.';
    return null;
  };

  return (
    <EntityForm
      rows={rows}
      submitLabel="Créer le compte"
      successMessage={`${roleLabel} créé avec succès.`}
      validate={validate}
      onCancel={onCancel}
      onSuccess={onDone}
      onSubmit={async (v) => {
        await createUser(role, {
          first_name: String(v.first_name),
          last_name: String(v.last_name),
          email: String(v.email),
          password: String(v.password),
          password_confirm: String(v.password_confirm),
          phone_number: String(v.phone_number || ''),
          avatar: (v.avatar as File | null) ?? null,
        });
      }}
    />
  );
}
