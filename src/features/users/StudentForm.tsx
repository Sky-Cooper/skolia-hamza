import { useEffect, useState, type FormEvent } from 'react';
import { User, Mail, Phone, Lock, Hash, Check, Loader2, MapPin } from 'lucide-react';
import { AuthField } from '../auth/AuthField';
import { DatePicker, FormSelect, ImagePicker, Toast, type ToastType } from '../../components/ui';
import { ApiError } from '../../lib/api';
import {
  createStudentProfile, linkParentStudent, setStudentUser, createUser,
  fetchAcademicYearOptions, fetchClassroomOptions, fetchExistingParents, type Option,
} from './api';

const GENDERS = [{ value: 'MALE', label: 'Garçon' }, { value: 'FEMALE', label: 'Fille' }, { value: 'OTHER', label: 'Autre' }];
const RELATIONSHIPS = [
  { value: 'MOTHER', label: 'Mère' }, { value: 'FATHER', label: 'Père' },
  { value: 'GUARDIAN', label: 'Tuteur' }, { value: 'OTHER', label: 'Autre' },
];
const TODAY = new Date().toLocaleDateString('en-CA');

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <div className="pt-1 text-[11px] font-bold tracking-[0.14em] uppercase" style={{ color: 'var(--role)' }}>{children}</div>;
}

function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" className="hidden" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="flex h-4 w-4 items-center justify-center rounded border-2 transition" style={{ borderColor: checked ? 'var(--gold)' : 'var(--scholia-border)', background: checked ? 'var(--gold)' : 'transparent' }}>
        {checked && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
      </span>
      <span className="t-text-2 text-[12.5px]">{label}</span>
    </label>
  );
}

export function StudentForm({ onDone }: { onDone?: () => void }) {
  const [formKey, setFormKey] = useState(0);
  return <StudentFormInner key={formKey} onDone={() => { setFormKey((k) => k + 1); onDone?.(); }} />;
}

function StudentFormInner({ onDone }: { onDone: () => void }) {
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const [years, setYears] = useState<Option[]>([]);
  const [classes, setClasses] = useState<Option[]>([]);
  const [parents, setParents] = useState<Option[]>([]);
  useEffect(() => {
    fetchAcademicYearOptions().then(setYears).catch(() => {});
    fetchClassroomOptions().then(setClasses).catch(() => {});
    fetchExistingParents().then(setParents).catch(() => {});
  }, []);

  // Student
  const [photo, setPhoto] = useState<File | null>(null);
  const [s, setS] = useState({ first_name: '', last_name: '', gender: '', date_of_birth: '', birth_place: '', admission_number: '', academic_year: '', classroom: '' });
  const setSf = (k: keyof typeof s) => (v: string) => setS((p) => ({ ...p, [k]: v }));

  // Parent
  const [parentMode, setParentMode] = useState<'existing' | 'new' | 'none'>('existing');
  const [p, setP] = useState({ parent_id: '', first_name: '', last_name: '', email: '', phone: '', password: '', password_confirm: '', relationship_type: 'GUARDIAN', is_primary_contact: true, receives_billing: true });
  const setPf = (k: keyof typeof p) => (v: string) => setP((prev) => ({ ...prev, [k]: v }));

  // Mobile login
  const [mobileOn, setMobileOn] = useState(false);
  const [m, setM] = useState({ email: '', password: '', password_confirm: '' });
  const setMf = (k: keyof typeof m) => (v: string) => setM((prev) => ({ ...prev, [k]: v }));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!s.first_name || !s.last_name) { fire('warning', "Le prénom et le nom de l'élève sont requis."); return; }
    if (parentMode === 'new' && p.email) {
      if (!p.first_name || !p.last_name || !p.password || !p.password_confirm) { fire('warning', 'Complétez les informations du parent.'); return; }
      if (p.password.length < 8 || p.password !== p.password_confirm) { fire('error', 'Mot de passe parent invalide (≥ 8 caractères, identiques).'); return; }
    }
    if (mobileOn) {
      if (!m.email || !m.password || !m.password_confirm) { fire('warning', "Complétez l'accès mobile de l'élève."); return; }
      if (m.password.length < 8 || m.password !== m.password_confirm) { fire('error', 'Mot de passe élève invalide (≥ 8 caractères, identiques).'); return; }
    }

    setLoading(true);
    let createdId: number | null = null;
    try {
      const student = await createStudentProfile({
        first_name: s.first_name, last_name: s.last_name,
        gender: s.gender || undefined, date_of_birth: s.date_of_birth || undefined,
        birth_place: s.birth_place || undefined,
        admission_number: s.admission_number || undefined,
        current_academic_year: s.academic_year ? Number(s.academic_year) : undefined,
        current_classroom: s.classroom ? Number(s.classroom) : undefined,
        photo,
      });
      createdId = student.id;

      // Parent link
      let parentUserId: number | null = null;
      if (parentMode === 'existing' && p.parent_id) parentUserId = Number(p.parent_id);
      else if (parentMode === 'new' && p.email) {
        const res = await createUser('PARENT', { first_name: p.first_name, last_name: p.last_name, email: p.email, password: p.password, password_confirm: p.password_confirm, phone_number: p.phone });
        parentUserId = res.user_id;
      }
      if (parentUserId) {
        await linkParentStudent({ parent: parentUserId, student: student.id, relationship_type: p.relationship_type, is_primary_contact: p.is_primary_contact, receives_billing: p.receives_billing });
      }

      // Optional mobile login
      if (mobileOn) {
        const res = await createUser('STUDENT', { first_name: student.first_name, last_name: student.last_name, email: m.email, password: m.password, password_confirm: m.password_confirm });
        await setStudentUser(student.id, res.user_id);
      }

      fire('success', 'Élève créé avec succès.');
      setTimeout(onDone, 700);
    } catch (err) {
      const detail = err instanceof ApiError ? err.firstMessage : (err as Error).message;
      fire('error', (createdId ? "Élève créé, mais une étape a échoué : " : '') + detail);
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      {/* ── Élève ── */}
      <SectionTitle>Élève</SectionTitle>
      <ImagePicker label="Photo (optionnel)" value={photo} onChange={setPhoto} />
      <div className="grid grid-cols-2 gap-3">
        <AuthField id="s_first" label="Prénom *" placeholder="Yasmine" icon={User} value={s.first_name} onChange={(e) => setSf('first_name')(e.target.value)} />
        <AuthField id="s_last" label="Nom *" placeholder="Berrada" icon={User} value={s.last_name} onChange={(e) => setSf('last_name')(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Genre" placeholder="Sélectionner…" value={s.gender} onChange={setSf('gender')} options={GENDERS} />
        <DatePicker label="Date de naissance" max={TODAY} value={s.date_of_birth} onChange={setSf('date_of_birth')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <AuthField id="s_adm" label="N° d'admission (optionnel)" placeholder="ADM-2026-001" icon={Hash} value={s.admission_number} onChange={(e) => setSf('admission_number')(e.target.value)} />
        <AuthField id="s_birth" label="Lieu de naissance (optionnel)" placeholder="Casablanca" icon={MapPin} value={s.birth_place} onChange={(e) => setSf('birth_place')(e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Année scolaire" placeholder="Sélectionner…" value={s.academic_year} onChange={setSf('academic_year')} options={years} />
        <FormSelect label="Classe" placeholder="Sélectionner…" value={s.classroom} onChange={setSf('classroom')} options={classes} />
      </div>

      {/* ── Parent / Tuteur ── */}
      <SectionTitle>Parent / Tuteur</SectionTitle>
      <div className="flex gap-1.5">
        {([['existing', 'Parent existant'], ['new', 'Nouveau parent'], ['none', 'Sans parent']] as const).map(([mode, label]) => {
          const active = parentMode === mode;
          return (
            <button key={mode} type="button" onClick={() => setParentMode(mode)}
              className="ring-focus rounded-full px-3.5 py-1.5 text-[12px] font-medium transition"
              style={active ? { background: 'color-mix(in srgb, var(--role) 14%, transparent)', color: 'var(--role)' } : { border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
              {label}
            </button>
          );
        })}
      </div>

      {parentMode === 'existing' && (
        <FormSelect label="Parent" placeholder="Rechercher un parent…" value={p.parent_id} onChange={setPf('parent_id')} options={parents} />
      )}
      {parentMode === 'new' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <AuthField id="p_first" label="Prénom parent" placeholder="Mme" icon={User} value={p.first_name} onChange={(e) => setPf('first_name')(e.target.value)} />
            <AuthField id="p_last" label="Nom parent" placeholder="Berrada" icon={User} value={p.last_name} onChange={(e) => setPf('last_name')(e.target.value)} />
          </div>
          <AuthField id="p_email" label="E-mail parent" type="email" placeholder="parent@mail.ma" icon={Mail} value={p.email} onChange={(e) => setPf('email')(e.target.value)} />
          <AuthField id="p_phone" label="Téléphone" type="tel" placeholder="+212 6XX XXX XXX" icon={Phone} value={p.phone} onChange={(e) => setPf('phone')(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <AuthField id="p_pw" label="Mot de passe" type="password" placeholder="••••••••" icon={Lock} value={p.password} onChange={(e) => setPf('password')(e.target.value)} minLength={8} />
            <AuthField id="p_pw2" label="Confirmer" type="password" placeholder="••••••••" icon={Lock} value={p.password_confirm} onChange={(e) => setPf('password_confirm')(e.target.value)} minLength={8} />
          </div>
        </>
      )}
      {parentMode !== 'none' && (
        <>
          <FormSelect label="Lien de parenté" value={p.relationship_type} onChange={setPf('relationship_type')} options={RELATIONSHIPS} />
          <div className="flex flex-wrap gap-5">
            <Checkbox checked={p.is_primary_contact} onChange={(v) => setP((prev) => ({ ...prev, is_primary_contact: v }))} label="Contact principal" />
            <Checkbox checked={p.receives_billing} onChange={(v) => setP((prev) => ({ ...prev, receives_billing: v }))} label="Reçoit la facturation" />
          </div>
        </>
      )}

      {/* ── Accès mobile (optionnel) ── */}
      <SectionTitle>Accès mobile (optionnel)</SectionTitle>
      <Checkbox checked={mobileOn} onChange={setMobileOn} label="Créer un compte mobile pour l'élève" />
      {mobileOn && (
        <>
          <AuthField id="m_email" label="E-mail élève" type="email" placeholder="eleve@mail.ma" icon={Mail} value={m.email} onChange={(e) => setMf('email')(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <AuthField id="m_pw" label="Mot de passe" type="password" placeholder="••••••••" icon={Lock} value={m.password} onChange={(e) => setMf('password')(e.target.value)} minLength={8} />
            <AuthField id="m_pw2" label="Confirmer" type="password" placeholder="••••••••" icon={Lock} value={m.password_confirm} onChange={(e) => setMf('password_confirm')(e.target.value)} minLength={8} />
          </div>
        </>
      )}

      <div className="flex gap-3 pt-1">
        <button type="button" onClick={onDone} className="flex items-center justify-center px-5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-95" style={{ background: 'var(--scholia-ink-50)', border: '1px solid var(--scholia-border)', borderRadius: 'var(--radius-xl)', color: 'var(--scholia-ink-600)' }}>
          Annuler
        </button>
        <button type="submit" disabled={loading} className="flex flex-1 items-center justify-center gap-2.5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60" style={{ background: 'var(--gold)', color: '#FFFFFF', borderRadius: 'var(--radius-xl)', boxShadow: '0 8px 24px -6px rgba(212,168,67,0.40), 0 2px 6px -2px rgba(212,168,67,0.20)' }}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><Check className="h-3.5 w-3.5" />Créer l'élève</>}
        </button>
      </div>

      <div className="fixed top-4 right-4 z-[200]">
        {toast && <Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} />}
      </div>
    </form>
  );
}
