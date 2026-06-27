import { useState, type FormEvent } from 'react';
import { Mail, Lock, Loader2, ArrowRight } from 'lucide-react';
import { Toast, type ToastType } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../store/uiStore';
import { AuthShell } from './AuthShell';
import { AuthField } from './AuthField';

const PILLS = ['Gestion Intégrée', 'Intelligence Artificielle', 'Sécurité Bancaire'];

export function LoginForm({ onSwitch }: { onSwitch: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToastState] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToastState({ type, msg, key: Date.now() });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setToastState(null);
    setLoading(true);
    try {
      await login(email.trim(), password.trim());
      // Success → store sets the user and App swaps to the dashboard.
    } catch (err) {
      if (err instanceof ApiError) {
        const msg = err.firstMessage.toLowerCase();
        const pending = msg.includes('activate') || msg.includes('pending') || msg.includes('approval') || msg.includes('contact');
        fire(pending ? 'info' : 'error', pending ? err.firstMessage : 'Identifiants incorrects. Veuillez réessayer.');
      } else {
        fire('error', (err as Error).message);
      }
      setLoading(false);
    }
  };

  const panelMiddle = (
    <div className="space-y-3">
      <p className="text-[10px] font-black tracking-[0.18em] uppercase" style={{ color: 'rgba(255,255,255,0.4)' }}>
        La plateforme
      </p>
      <div className="flex flex-wrap gap-2">
        {PILLS.map((pill) => (
          <span key={pill} className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-bold tracking-widest text-white/70 uppercase backdrop-blur-md">
            {pill}
          </span>
        ))}
      </div>
    </div>
  );

  const toastEl = toast && (
    <Toast key={toast.key} type={toast.type}
      title={toast.type === 'info' ? 'Compte en attente' : 'Accès refusé'}
      message={toast.msg} onClose={() => setToastState(null)} />
  );

  return (
    <AuthShell panelMiddle={panelMiddle} toast={toastEl}>
      <div className="m-auto w-full max-w-sm">
        {/* Header */}
        <div className="mb-8">
          <p className="mb-2 text-[10px] font-black tracking-[0.18em] uppercase" style={{ color: 'var(--scholia-ink-300)' }}>
            Espace sécurisé
          </p>
          <h2 className="mb-1 leading-tight font-black" style={{ fontSize: '1.6rem', color: 'var(--skolia-navy)', letterSpacing: '-0.02em' }}>
            Connexion
          </h2>
          <p className="text-[13px]" style={{ color: 'var(--scholia-ink-400)' }}>
            Accédez à votre espace institutionnel.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <AuthField
            id="email" label="Adresse e-mail" type="email" placeholder="directeur@ecole.ma"
            icon={Mail} value={email} onChange={(e) => setEmail(e.target.value)}
            required autoComplete="email"
          />

          <div>
            <AuthField
              id="password" label="Mot de passe" type="password" placeholder="••••••••"
              icon={Lock} value={password} onChange={(e) => setPassword(e.target.value)}
              required autoComplete="current-password"
            />
            <div className="mt-2 text-right">
              <button type="button" onClick={() => fire('info', 'Réinitialisation du mot de passe bientôt disponible.')}
                className="text-[10px] font-bold tracking-wider uppercase transition-colors hover:underline" style={{ color: 'var(--scholia-ink-400)' }}>
                Mot de passe oublié ?
              </button>
            </div>
          </div>

          <button
            type="submit" disabled={loading}
            className="flex w-full items-center justify-center gap-2.5 py-4 text-[11px] font-black tracking-[0.12em] uppercase transition-all active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            style={{ background: '#0A1F3F', color: '#FFFFFF', borderRadius: 'var(--radius-xl)', boxShadow: '0 8px 24px -6px rgba(10,31,63,0.35), 0 2px 6px -2px rgba(10,31,63,0.15)' }}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <><span>Se connecter</span><ArrowRight className="h-3.5 w-3.5" /></>}
          </button>
        </form>

        <p className="mt-8 text-center text-[10px] font-medium tracking-[0.18em] uppercase" style={{ color: 'var(--scholia-ink-300)' }}>
          Pas encore de compte ? <span className="mx-2">·</span>
          <button type="button" onClick={onSwitch} className="font-bold transition-colors hover:underline" style={{ color: 'var(--skolia-navy)' }}>
            Inscrire mon établissement
          </button>
        </p>
      </div>
    </AuthShell>
  );
}
