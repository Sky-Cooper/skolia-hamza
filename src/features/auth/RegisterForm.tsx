import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  User, Mail, Lock, Building2, Loader2, ArrowRight, Check, Phone, MapPin,
  ArrowLeft, Globe, FileText, Hash, Image as ImageIcon,
} from 'lucide-react';
import { FormSelect, Toast, type ToastType } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../store/uiStore';
import { AuthShell } from './AuthShell';
import { AuthField } from './AuthField';

// ── Morocco geo data ─────────────────────────────────────────────
const MA_REGIONS = [
  'Tanger-Tétouan-Al Hoceïma', "L'Oriental", 'Fès-Meknès',
  'Rabat-Salé-Kénitra', 'Béni Mellal-Khénifra', 'Casablanca-Settat',
  'Marrakech-Safi', 'Drâa-Tafilalet', 'Souss-Massa',
  'Guelmim-Oued Noun', 'Laâyoune-Sakia El Hamra', 'Dakhla-Oued Ed-Dahab',
];

const MA_CITIES: Record<string, string[]> = {
  'Tanger-Tétouan-Al Hoceïma': ['Tanger', 'Tétouan', 'Al Hoceïma', 'Larache', 'Chefchaouen', 'Fnideq', 'Martil'],
  "L'Oriental": ['Oujda', 'Nador', 'Berkane', 'Taourirt', 'Jerada', 'Guercif'],
  'Fès-Meknès': ['Fès', 'Meknès', 'Taza', 'Ifrane', 'Sefrou', 'Moulay Yacoub'],
  'Rabat-Salé-Kénitra': ['Rabat', 'Salé', 'Kénitra', 'Témara', 'Skhirate', 'Khémisset'],
  'Béni Mellal-Khénifra': ['Béni Mellal', 'Khénifra', 'Azilal', 'Fquih Ben Salah', 'Khouribga'],
  'Casablanca-Settat': ['Casablanca', 'Mohammedia', 'El Jadida', 'Settat', 'Berrechid', 'Ben Slimane'],
  'Marrakech-Safi': ['Marrakech', 'Safi', 'Essaouira', 'El Kelaa des Sraghna', 'Chichaoua'],
  'Drâa-Tafilalet': ['Errachidia', 'Ouarzazate', 'Zagora', 'Tinghir', 'Midelt'],
  'Souss-Massa': ['Agadir', 'Inzegan', 'Ait Melloul', 'Taroudant', 'Tiznit', 'Chtouka Ait Baha'],
  'Guelmim-Oued Noun': ['Guelmim', 'Tan-Tan', 'Sidi Ifni', 'Assa-Zag'],
  'Laâyoune-Sakia El Hamra': ['Laâyoune', 'Boujdour', 'Smara', 'Es-Semara'],
  'Dakhla-Oued Ed-Dahab': ['Dakhla', 'Aousserd'],
};

const STEP_META = [
  { label: 'Directeur', desc: 'Vos informations personnelles.' },
  { label: 'École', desc: "Nom et contact de l'établissement." },
  { label: 'Localisation', desc: 'Adresse et géographie.' },
  { label: 'Identité', desc: "Informations légales de l'établissement." },
  { label: 'Finalisation', desc: 'Logo, description et confirmation.' },
];

// Which wizard step each backend field belongs to (for jumping to errors).
const FIELD_STEP: Record<string, number> = {
  first_name: 1, last_name: 1, email: 1, phone_number: 1, password: 1, password_confirm: 1,
  school_name: 2, school_email: 2, school_phone_number: 2,
  school_address: 3, school_city: 3, school_state: 3, school_postal_code: 3, school_country: 3,
  school_legal_name: 4, school_registration_number: 4, school_website: 4,
  school_description: 5, school_logo: 5,
};

export function RegisterForm({ onSwitch }: { onSwitch: () => void }) {
  const { registerDirector } = useAuth();

  const [step, setStep] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToastState] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToastState({ type, msg, key: Date.now() });

  const logoInputRef = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const [form, setForm] = useState({
    first_name: '', last_name: '', email: '', phone_number: '', password: '', password_confirm: '',
    school_name: '', school_email: '', school_phone_number: '',
    school_address: '', school_city: '', school_state: '', school_postal_code: '', school_country: 'Morocco',
    school_legal_name: '', school_registration_number: '', school_website: '', school_description: '',
  });

  const set = (id: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((p) => ({ ...p, [id]: e.target.value }));
    setErrors((prev) => (prev[id] ? { ...prev, [id]: '' } : prev));
  };

  const setVal = (id: keyof typeof form) => (v: string) =>
    setForm((p) => {
      const next = { ...p, [id]: v };
      if (id === 'school_state') next.school_city = '';
      return next;
    });

  const goNext = () => {
    if (step === 1) {
      if (!form.first_name || !form.last_name || !form.email || !form.password || !form.password_confirm) {
        fire('warning', 'Veuillez remplir tous les champs obligatoires.');
        return;
      }
      if (form.password.length < 8) {
        fire('error', 'Le mot de passe doit contenir au moins 8 caractères.');
        return;
      }
      if (form.password !== form.password_confirm) {
        fire('error', 'Les mots de passe ne correspondent pas.');
        return;
      }
    }
    if (step === 2 && (!form.school_name || !form.school_email)) {
      fire('warning', "Nom et email de l'établissement requis.");
      return;
    }
    setStep((s) => s + 1);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await registerDirector({ ...form, school_logo: logo });
      setIsSuccess(true);
    } catch (err) {
      if (err instanceof ApiError) {
        const fieldErrors = err.fieldErrors;
        setErrors(fieldErrors);

        // Jump to the earliest step that has an error so the user can see it.
        const erroredSteps = Object.keys(fieldErrors)
          .map((f) => FIELD_STEP[f])
          .filter((s): s is number => typeof s === 'number');
        if (erroredSteps.length) setStep(Math.min(...erroredSteps));

        const already = err.firstMessage.toLowerCase().includes('exist');
        fire(
          already ? 'warning' : 'error',
          already ? 'Un compte avec cet email existe déjà. Connectez-vous.' : err.firstMessage,
        );
      } else {
        fire('error', (err as Error).message);
      }
      setLoading(false);
    }
  };

  useEffect(() => () => { if (logoPreview) URL.revokeObjectURL(logoPreview); }, [logoPreview]);

  const btnStyle: React.CSSProperties = {
    background: '#0A1F3F', color: '#FFFFFF', borderRadius: 'var(--radius-xl)',
    boxShadow: '0 8px 24px -6px rgba(10,31,63,0.35), 0 2px 6px -2px rgba(10,31,63,0.15)',
  };

  const BackBtn = ({ to }: { to: number }) => (
    <button type="button" onClick={() => setStep(to)}
      className="flex items-center justify-center px-5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-95"
      style={{ background: 'var(--scholia-ink-50)', border: '1px solid var(--scholia-border)', borderRadius: 'var(--radius-xl)', color: 'var(--scholia-ink-600)' }}>
      <ArrowLeft className="h-3.5 w-3.5" />
    </button>
  );

  const NextBtn = ({
    label = 'Continuer',
    type = 'button',
    disabled = false,
  }: {
    label?: string;
    type?: 'button' | 'submit';
    disabled?: boolean;
  }) => (
    <button type={type} disabled={disabled} onClick={type === 'button' ? goNext : undefined}
      className="flex flex-1 items-center justify-center gap-2.5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
      style={btnStyle}>
      {loading && type === 'submit'
        ? <Loader2 className="h-4 w-4 animate-spin" />
        : <><span>{label}</span><ArrowRight className="h-3.5 w-3.5" /></>}
    </button>
  );

  // Navy-panel step tracker.
  const stepTracker = (
    <div className="space-y-2">
      {STEP_META.map(({ label }, i) => {
        const idx = i + 1;
        const done = step > idx;
        const current = step === idx;
        return (
          <div key={label} className="flex items-center gap-3">
            <div className="flex flex-col items-center">
              {i > 0 && (
                <div className="mb-1 w-px transition-all" style={{ height: '12px', background: done || current ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.08)' }} />
              )}
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all"
                style={{ background: done ? 'var(--skolia-teal)' : current ? '#D4A843' : 'rgba(255,255,255,0.07)', border: `2px solid ${done ? 'var(--skolia-teal)' : current ? '#D4A843' : 'rgba(255,255,255,0.12)'}` }}>
                {done ? <Check className="h-3.5 w-3.5 text-white" strokeWidth={3} />
                  : <span className="text-[10px] font-black" style={{ color: current ? '#0A1F3F' : 'rgba(255,255,255,0.25)' }}>{idx}</span>}
              </div>
            </div>
            <div>
              <p className="text-[11px] leading-none font-semibold transition-colors" style={{ color: done ? 'rgba(255,255,255,0.5)' : current ? '#FFFFFF' : 'rgba(255,255,255,0.22)' }}>{label}</p>
              {current && <p className="mt-0.5 text-[9px] font-medium" style={{ color: '#D4A843' }}>En cours</p>}
            </div>
          </div>
        );
      })}
    </div>
  );

  const toastEl = toast && (
    <Toast key={toast.key} type={toast.type}
      title={toast.type === 'success' ? 'Dossier reçu' : toast.type === 'warning' ? 'Attention' : 'Erreur'}
      message={toast.msg} onClose={() => setToastState(null)} />
  );

  return (
    <AuthShell panelMiddle={stepTracker} toast={toastEl}>
      {isSuccess ? (
        <div className="m-auto flex w-full max-w-sm flex-col items-center text-center">
          <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl" style={{ background: 'rgba(26,122,109,0.1)' }}>
            <Check className="h-10 w-10" style={{ color: 'var(--skolia-teal)' }} />
          </div>
          <h2 className="mb-3 text-2xl font-black" style={{ color: 'var(--skolia-navy)', letterSpacing: '-0.02em' }}>Dossier soumis</h2>
          <p className="mb-8 text-[13px] leading-relaxed font-medium" style={{ color: 'var(--scholia-ink-500)' }}>
            Votre profil institutionnel est en cours de vérification. Notre équipe vous contactera sous 24 à 48 heures.
          </p>
          <button onClick={onSwitch} className="px-8 py-3.5 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-95"
            style={{ ...btnStyle, display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
            Retour à la connexion <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-sm">
          {/* Step header */}
          <div className="mb-8">
            <p className="mb-2 text-[10px] font-black tracking-[0.18em] uppercase" style={{ color: 'var(--scholia-ink-300)' }}>Étape {step} sur 5</p>
            <h2 className="mb-1 leading-tight font-black" style={{ fontSize: '1.6rem', color: 'var(--skolia-navy)', letterSpacing: '-0.02em' }}>{STEP_META[step - 1].label}</h2>
            <p className="text-[13px]" style={{ color: 'var(--scholia-ink-400)' }}>{STEP_META[step - 1].desc}</p>
          </div>

          {/* Step 1: Director */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <AuthField id="first_name" label="Prénom *" placeholder="Ahmed" icon={User} value={form.first_name} onChange={set('first_name')} error={errors.first_name} required autoComplete="given-name" />
                <AuthField id="last_name" label="Nom *" placeholder="Alami" icon={User} value={form.last_name} onChange={set('last_name')} error={errors.last_name} required autoComplete="family-name" />
              </div>
              <AuthField id="email" label="E-mail *" type="email" placeholder="directeur@ecole.ma" icon={Mail} value={form.email} onChange={set('email')} error={errors.email} required autoComplete="email" />
              <AuthField id="phone_number" label="Téléphone" type="tel" placeholder="+212 6XX XXX XXX" icon={Phone} value={form.phone_number} onChange={set('phone_number')} error={errors.phone_number} autoComplete="tel" />
              <div className="grid grid-cols-2 gap-3">
                <AuthField id="password" label="Mot de passe *" type="password" placeholder="••••••••" icon={Lock} value={form.password} onChange={set('password')} error={errors.password} required minLength={8} autoComplete="new-password" />
                <AuthField id="password_confirm" label="Confirmer *" type="password" placeholder="••••••••" icon={Lock} value={form.password_confirm} onChange={set('password_confirm')} error={errors.password_confirm} required minLength={8} autoComplete="new-password" />
              </div>
              <div className="flex gap-3"><NextBtn /></div>
            </div>
          )}

          {/* Step 2: School basics */}
          {step === 2 && (
            <div className="space-y-5">
              <AuthField id="school_name" label="Nom de l'établissement *" placeholder="École Al Khawarizmi" icon={Building2} value={form.school_name} onChange={set('school_name')} error={errors.school_name} required />
              <AuthField id="school_email" label="Email de l'école *" type="email" placeholder="contact@ecole.ma" icon={Mail} value={form.school_email} onChange={set('school_email')} error={errors.school_email} required />
              <AuthField id="school_phone_number" label="Téléphone" type="tel" placeholder="+212 5XX XXX XXX" icon={Phone} value={form.school_phone_number} onChange={set('school_phone_number')} error={errors.school_phone_number} />
              <div className="flex gap-3"><BackBtn to={1} /><NextBtn /></div>
            </div>
          )}

          {/* Step 3: Location */}
          {step === 3 && (
            <div className="space-y-5">
              <AuthField id="school_address" label="Adresse" placeholder="123 Rue Exemple, Apt 4" icon={MapPin} value={form.school_address} onChange={set('school_address')} error={errors.school_address} />
              <FormSelect label="Région" value={form.school_state} onChange={setVal('school_state')} placeholder="Sélectionner une région…" options={MA_REGIONS.map((r) => ({ value: r, label: r }))} />
              <FormSelect label="Ville" value={form.school_city} onChange={setVal('school_city')}
                placeholder={form.school_state ? 'Sélectionner une ville…' : "Choisir une région d'abord…"}
                disabled={!form.school_state}
                options={(form.school_state ? MA_CITIES[form.school_state] ?? [] : []).map((c) => ({ value: c, label: c }))} />
              <div className="grid grid-cols-2 gap-3">
                <AuthField id="school_postal_code" label="Code postal" placeholder="20000" icon={Hash} value={form.school_postal_code} onChange={set('school_postal_code')} error={errors.school_postal_code} />
                <FormSelect label="Pays" value="Morocco" disabled options={[{ value: 'Morocco', label: 'Maroc' }]} />
              </div>
              <div className="flex gap-3"><BackBtn to={2} /><NextBtn /></div>
            </div>
          )}

          {/* Step 4: Legal identity */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <AuthField id="school_legal_name" label="Raison sociale" placeholder="SAS École Al Khawarizmi" icon={FileText} value={form.school_legal_name} onChange={set('school_legal_name')} error={errors.school_legal_name} />
                <AuthField id="school_registration_number" label="N° d'enregistrement" placeholder="RC-123456" icon={Hash} value={form.school_registration_number} onChange={set('school_registration_number')} error={errors.school_registration_number} />
              </div>
              <AuthField id="school_website" label="Site web" type="url" placeholder="https://ecole.ma" icon={Globe} value={form.school_website} onChange={set('school_website')} error={errors.school_website} />
              <div className="flex gap-3"><BackBtn to={3} /><NextBtn /></div>
            </div>
          )}

          {/* Step 5: Description, logo & terms */}
          {step === 5 && (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label htmlFor="school_description" className="mb-2 block text-[10px] font-black tracking-[0.14em] uppercase" style={{ color: 'var(--scholia-ink-400)' }}>Description</label>
                <textarea id="school_description" rows={4} placeholder="Décrivez brièvement votre établissement…" value={form.school_description} onChange={set('school_description')}
                  className="w-full resize-none px-4 py-3 text-[13px] font-medium outline-none transition-all"
                  style={{ backgroundColor: 'var(--scholia-surface)', border: '1px solid var(--scholia-border)', borderRadius: 'var(--radius-xl)', color: 'var(--scholia-ink-900)' }} />
              </div>

              {/* Logo picker */}
              <div>
                <p className="mb-2 text-[10px] font-black tracking-[0.14em] uppercase" style={{ color: 'var(--scholia-ink-400)' }}>Logo de l'établissement</p>
                <button type="button" onClick={() => logoInputRef.current?.click()}
                  className="flex w-full items-center gap-4 px-4 py-3 transition-all"
                  style={{ backgroundColor: 'var(--scholia-ink-50)', border: '1px dashed var(--scholia-border)', borderRadius: 'var(--radius-xl)' }}>
                  {logoPreview
                    ? <img src={logoPreview} alt="logo" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                    : <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg" style={{ background: 'var(--scholia-border)' }}>
                        <ImageIcon className="h-5 w-5" style={{ color: 'var(--scholia-ink-400)' }} />
                      </div>}
                  <div className="min-w-0 text-left">
                    <p className="truncate text-[12px] font-semibold" style={{ color: 'var(--scholia-ink-700)' }}>{logo ? logo.name : 'Choisir un logo'}</p>
                    <p className="text-[10px]" style={{ color: 'var(--scholia-ink-400)' }}>PNG, JPG — max 2 Mo (optionnel)</p>
                  </div>
                </button>
                <input ref={logoInputRef} type="file" accept="image/*" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) { setLogo(f); setLogoPreview(URL.createObjectURL(f)); } }} />
              </div>

              {/* Terms */}
              <label className="flex cursor-pointer items-start gap-2">
                <div className="relative mt-0.5 flex shrink-0 items-center justify-center">
                  <input type="checkbox" className="peer absolute h-4 w-4 cursor-pointer opacity-0" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />
                  <div className="flex h-4 w-4 items-center justify-center rounded border-2 transition-all"
                    style={{ borderColor: termsAccepted ? 'var(--skolia-navy)' : 'var(--scholia-border)', background: termsAccepted ? 'var(--skolia-navy)' : 'transparent' }}>
                    <Check className={`h-2.5 w-2.5 text-white transition-transform ${termsAccepted ? 'scale-100' : 'scale-0'}`} />
                  </div>
                </div>
                <span className="text-[11px] font-medium" style={{ color: 'var(--scholia-ink-500)' }}>
                  J'accepte les <span className="font-bold" style={{ color: 'var(--skolia-navy)' }}>Conditions d'utilisation</span> et la{' '}
                  <span className="font-bold underline underline-offset-2" style={{ color: 'var(--skolia-navy)' }}>Politique de confidentialité</span>.
                </span>
              </label>

              <div className="flex gap-3">
                <BackBtn to={4} />
                <NextBtn label="Soumettre le dossier" type="submit" disabled={loading || !termsAccepted} />
              </div>
            </form>
          )}

          <p className="mt-8 text-center text-[10px] font-medium tracking-[0.18em] uppercase" style={{ color: 'var(--scholia-ink-300)' }}>
            Déjà inscrit ? <span className="mx-2">·</span>
            <button type="button" onClick={onSwitch} className="font-bold transition-colors hover:underline" style={{ color: 'var(--skolia-navy)' }}>Connexion</button>
          </p>
        </div>
      )}
    </AuthShell>
  );
}
