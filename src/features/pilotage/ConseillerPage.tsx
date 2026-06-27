import { useEffect, useMemo, useState } from 'react';
import { Sparkles, Check, X, CircleCheck, RefreshCw, TrendingUp, Wallet } from 'lucide-react';
import { FilterBar, KpiCard, KpiGrid, Pill, ConfirmDialog, Toast, type FilterDef, type FilterValues, type ToastType, type PillTone } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { Money } from '../finance/shared';
import {
  fetchRecommendations, recommendationAction, generateRecommendations,
  REC_STATUS, REC_CATEGORY, type Recommendation,
} from './api';

const CL = Object.fromEntries(REC_CATEGORY.map((c) => [c.value, c.label]));
const SL = Object.fromEntries(REC_STATUS.map((s) => [s.value, s.label]));
const CAT_TONE: Record<string, PillTone> = { REVENUE: 'teal', COST: 'rose', RETENTION: 'gold', GROWTH: 'navy', OPERATIONAL: 'slate' };
const STATUS_TONE: Record<string, PillTone> = { NEW: 'navy', VIEWED: 'slate', ACCEPTED: 'gold', DISMISSED: 'rose', COMPLETED: 'teal' };
const PRIO_TONE: Record<string, PillTone> = { LOW: 'slate', MEDIUM: 'navy', HIGH: 'gold', URGENT: 'rose', CRITICAL: 'rose' };

export function ConseillerPage() {
  const schoolId = useAuth().user?.school?.id ?? null;
  const [filters, setFilters] = useState<FilterValues>({});
  const [rows, setRows] = useState<Recommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [confirmGen, setConfirmGen] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const load = () => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée.'); return; }
    setLoading(true);
    fetchRecommendations(schoolId).then((r) => setRows(r.results)).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false));
  };
  useEffect(load, [schoolId]);

  const filtered = useMemo(() => rows.filter((r) =>
    (!filters.status || r.status === filters.status) &&
    (!filters.category || r.category === filters.category)), [rows, filters]);

  const kpis = useMemo(() => ({
    open: rows.filter((r) => r.status === 'NEW' || r.status === 'VIEWED').length,
    accepted: rows.filter((r) => r.status === 'ACCEPTED').length,
    completed: rows.filter((r) => r.status === 'COMPLETED').length,
    impact: rows.filter((r) => r.status !== 'DISMISSED' && r.status !== 'COMPLETED').reduce((n, r) => n + (parseFloat(r.estimated_impact_mad || '0') || 0), 0),
  }), [rows]);

  const act = async (r: Recommendation, action: 'accept' | 'dismiss' | 'complete') => {
    if (!schoolId) return;
    try { await recommendationAction(schoolId, r.id, action); fire('success', 'Recommandation mise à jour.'); load(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Action impossible.'); }
  };
  const generate = async () => {
    if (!schoolId) return; setGenerating(true); setConfirmGen(false);
    try { await generateRecommendations(schoolId); fire('success', 'Génération lancée — les recommandations arrivent.'); setTimeout(load, 1500); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Génération impossible.'); }
    finally { setGenerating(false); }
  };

  const filterDefs: FilterDef[] = [
    { type: 'select', key: 'status', label: 'Statut', options: REC_STATUS, primary: true },
    { type: 'select', key: 'category', label: 'Catégorie', options: REC_CATEGORY, primary: true },
  ];

  return (
    <div data-route="pil-conseiller" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text flex items-center gap-2 text-[24px] font-semibold"><Sparkles size={22} style={{ color: 'var(--role)' }} /> Le Conseiller</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Recommandations stratégiques générées par l’IA pour votre établissement.</p>
        </div>
        <button type="button" onClick={() => setConfirmGen(true)} disabled={generating || !schoolId} className="ring-focus flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}>
          <RefreshCw size={16} className={generating ? 'animate-spin' : ''} /> {generating ? 'Génération…' : 'Générer de nouvelles recommandations'}
        </button>
      </section>

      <KpiGrid>
        <KpiCard label="À traiter" value={kpis.open} tone="navy" />
        <KpiCard label="Acceptées" value={kpis.accepted} tone="gold" />
        <KpiCard label="Réalisées" value={kpis.completed} tone="teal" />
        <KpiCard label="Impact estimé (ouvert)" value={<Money value={kpis.impact} />} tone="role" />
      </KpiGrid>

      <FilterBar filters={filterDefs} value={filters} onChange={setFilters} />

      {loading ? <div className="t-text-3 py-10 text-center text-[13px]">Chargement…</div>
        : error ? <div className="t-text-3 py-10 text-center text-[13px]">{error}</div>
          : filtered.length === 0 ? <div className="t-surface rounded-2xl border t-border py-12 text-center"><Sparkles size={28} className="mx-auto mb-2 t-text-3" /><p className="t-text-2 text-[13px]">Aucune recommandation. Cliquez « Générer ».</p></div>
            : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {filtered.map((r) => (
                  <div key={r.id} className="t-surface flex flex-col rounded-2xl border t-border p-5">
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Pill tone={CAT_TONE[r.category] ?? 'slate'} dot>{CL[r.category] ?? r.category}</Pill>
                      <Pill tone={PRIO_TONE[r.priority] ?? 'slate'}>{r.priority}</Pill>
                      <Pill tone={STATUS_TONE[r.status] ?? 'slate'} dot>{SL[r.status] ?? r.status}</Pill>
                      <div className="flex-1" />
                      {r.estimated_impact_mad && Number(r.estimated_impact_mad) > 0 && (
                        <span className="num inline-flex items-center gap-1 text-[12.5px] font-semibold" style={{ color: 'var(--teal)' }}><TrendingUp size={13} /><Money value={r.estimated_impact_mad} /></span>
                      )}
                    </div>
                    <h3 className="t-text text-[15px] font-semibold">{r.title}</h3>
                    <p className="t-text-2 mt-1.5 flex-1 whitespace-pre-wrap text-[13px] leading-relaxed">{r.recommendation_text}</p>
                    {r.impact_timeframe && <div className="t-text-3 mt-2 flex items-center gap-1.5 text-[11.5px]"><Wallet size={12} /> Horizon : {r.impact_timeframe}</div>}
                    {r.status !== 'COMPLETED' && r.status !== 'DISMISSED' && (
                      <div className="mt-4 flex items-center gap-2 border-t t-border pt-3">
                        {r.status !== 'ACCEPTED' && <button type="button" onClick={() => act(r, 'accept')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--gold)' }}><Check size={13} /> Accepter</button>}
                        <button type="button" onClick={() => act(r, 'complete')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--teal)' }}><CircleCheck size={13} /> Marquer réalisée</button>
                        <button type="button" onClick={() => act(r, 'dismiss')} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><X size={13} /> Écarter</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

      <ConfirmDialog open={confirmGen} title="Générer des recommandations" message="Le Conseiller va analyser les données de l’établissement et proposer de nouvelles recommandations. Continuer ?" tone="gold" confirmLabel="Générer" onConfirm={generate} onCancel={() => setConfirmGen(false)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
