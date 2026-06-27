import { useEffect, useState } from 'react';
import { Settings, MessageSquare, Bus, Utensils, Sparkles, Share2, GraduationCap, DoorOpen, RefreshCw } from 'lucide-react';
import { Toast, type ToastType } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { fetchSchoolConfig, updateSchoolConfig, type SchoolConfig } from './api';

type ToggleKey = keyof Pick<SchoolConfig, 'allow_parent_teacher_direct_messages' | 'massar_sync_enabled' | 'transport_enabled' | 'canteen_enabled' | 'clubs_enabled' | 'referral_program_enabled' | 'ai_tutor_enabled' | 'exit_queue_enabled'>;
const TOGGLES: { key: ToggleKey; label: string; desc: string; icon: React.ReactNode }[] = [
  { key: 'transport_enabled', label: 'Transport', desc: 'Activer le module transport scolaire.', icon: <Bus size={16} /> },
  { key: 'canteen_enabled', label: 'Cantine', desc: 'Activer le module cantine et repas.', icon: <Utensils size={16} /> },
  { key: 'clubs_enabled', label: 'Clubs', desc: 'Activer les activités périscolaires.', icon: <GraduationCap size={16} /> },
  { key: 'exit_queue_enabled', label: 'File de sortie', desc: 'Activer la file de sortie des élèves.', icon: <DoorOpen size={16} /> },
  { key: 'allow_parent_teacher_direct_messages', label: 'Messages parents ↔ enseignants', desc: 'Autoriser les échanges directs.', icon: <MessageSquare size={16} /> },
  { key: 'referral_program_enabled', label: 'Programme de parrainage', desc: 'Activer le parrainage de familles.', icon: <Share2 size={16} /> },
  { key: 'ai_tutor_enabled', label: 'Tuteur IA', desc: 'Activer le tuteur IA pour les élèves.', icon: <Sparkles size={16} /> },
  { key: 'massar_sync_enabled', label: 'Synchronisation Massar', desc: 'Activer la synchronisation Massar.', icon: <RefreshCw size={16} /> },
];

function Switch({ on, onClick, busy }: { on: boolean; onClick: () => void; busy: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={busy} aria-pressed={on}
      className="ring-focus relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-50"
      style={{ background: on ? 'var(--role)' : 'var(--panel)' }}>
      <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all" style={{ left: on ? '22px' : '2px' }} />
    </button>
  );
}

export function SettingsPage() {
  const [cfg, setCfg] = useState<SchoolConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  useEffect(() => { fetchSchoolConfig().then((c) => { setCfg(c); if (!c) setError('Aucune configuration trouvée.'); }).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false)); }, []);

  const toggle = async (key: ToggleKey) => {
    if (!cfg) return;
    const next = !cfg[key];
    setSavingKey(key); setCfg({ ...cfg, [key]: next });
    try { await updateSchoolConfig(cfg.id, { [key]: next }); fire('success', 'Paramètre enregistré.'); }
    catch (e) { setCfg({ ...cfg, [key]: !next }); fire('error', e instanceof ApiError ? e.firstMessage : 'Enregistrement impossible.'); }
    finally { setSavingKey(null); }
  };
  const setWindow = async (field: 'communication_window_start' | 'communication_window_end', value: string) => {
    if (!cfg) return;
    setCfg({ ...cfg, [field]: value });
    try { await updateSchoolConfig(cfg.id, { [field]: value || null }); fire('success', 'Plage horaire enregistrée.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Enregistrement impossible.'); }
  };

  return (
    <div data-route="etab-parametres" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text flex items-center gap-2 text-[24px] font-semibold"><Settings size={22} className="t-text-3" /> Paramètres de l’établissement</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Activez ou désactivez les modules et réglez les préférences{cfg?.current_academic_year_name ? ` · ${cfg.current_academic_year_name}` : ''}.</p>
      </section>

      {loading ? <div className="t-text-3 py-10 text-center text-[13px]">Chargement…</div>
        : !cfg ? <div className="t-text-3 py-10 text-center text-[13px]">{error}</div>
          : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="t-surface rounded-2xl border t-border p-2">
                {TOGGLES.map((t) => (
                  <div key={t.key} className="t-hover flex items-center gap-3 rounded-xl px-3 py-3">
                    <span className="t-text-3 shrink-0">{t.icon}</span>
                    <div className="min-w-0 flex-1">
                      <div className="t-text text-[13px] font-medium">{t.label}</div>
                      <div className="t-text-3 text-[11.5px]">{t.desc}</div>
                    </div>
                    <Switch on={!!cfg[t.key]} onClick={() => toggle(t.key)} busy={savingKey === t.key} />
                  </div>
                ))}
              </div>

              <div className="t-surface h-fit rounded-2xl border t-border p-5">
                <div className="t-text mb-1 flex items-center gap-2 text-[14px] font-semibold"><MessageSquare size={16} className="t-text-3" /> Fenêtre de communication</div>
                <p className="t-text-3 mb-4 text-[12px]">Heures pendant lesquelles les messages aux familles peuvent être envoyés.</p>
                <div className="flex items-center gap-3">
                  <label className="flex-1"><span className="t-text-3 mb-1 block text-[11px] font-medium uppercase tracking-wide">Début</span>
                    <input type="time" value={(cfg.communication_window_start ?? '').slice(0, 5)} onChange={(e) => setWindow('communication_window_start', e.target.value)} className="ring-focus h-10 w-full rounded-xl border t-border bg-[var(--bg)] px-3 text-[13px] t-text outline-none" /></label>
                  <label className="flex-1"><span className="t-text-3 mb-1 block text-[11px] font-medium uppercase tracking-wide">Fin</span>
                    <input type="time" value={(cfg.communication_window_end ?? '').slice(0, 5)} onChange={(e) => setWindow('communication_window_end', e.target.value)} className="ring-focus h-10 w-full rounded-xl border t-border bg-[var(--bg)] px-3 text-[13px] t-text outline-none" /></label>
                </div>
              </div>
            </div>
          )}

      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
