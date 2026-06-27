import { useEffect, useState } from 'react';
import { Download, Database, RefreshCw, Clock, AlertTriangle } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, Toast,
  type Column, type ToastType, type PillTone,
} from '../../components/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../store/uiStore';
import { fmtDate } from '../finance/shared';
import { fetchExports, requestExport, EXPORT_STATUS, type ExportRequest } from './api';

const STATUS_TONE: Record<string, PillTone> = { PENDING: 'gold', PROCESSING: 'navy', COMPLETED: 'teal', FAILED: 'rose' };
const SL = Object.fromEntries(EXPORT_STATUS.map((s) => [s.value, s.label]));
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

export function DataExportPage() {
  const schoolId = useAuth().user?.school?.id ?? null;
  const [rows, setRows] = useState<ExportRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const load = () => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée à votre compte.'); return; }
    setLoading(true);
    fetchExports(schoolId).then((r) => setRows(r.results)).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false));
  };
  useEffect(load, [schoolId]);

  const pendingActive = rows.some((r) => r.status === 'PENDING' || r.status === 'PROCESSING');
  const thisMonth = rows.some((r) => {
    if (r.status === 'FAILED' || !r.created_at) return false;
    const d = new Date(r.created_at), n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  });

  const ask = async () => {
    if (!schoolId) return;
    setRequesting(true);
    try {
      const r = await requestExport(schoolId);
      fire('success', r.message || 'Demande enregistrée.');
      load();
    } catch (e) {
      fire('error', e instanceof ApiError ? (e.firstMessage || 'Demande impossible.') : 'Demande impossible.');
    } finally { setRequesting(false); }
  };

  const kpis = {
    total: rows.length,
    completed: rows.filter((r) => r.status === 'COMPLETED').length,
    pending: rows.filter((r) => r.status === 'PENDING' || r.status === 'PROCESSING').length,
    failed: rows.filter((r) => r.status === 'FAILED').length,
  };

  const columns: Column<ExportRequest>[] = [
    { key: 'status', header: 'Statut', width: '1fr', render: (r) => <Pill tone={STATUS_TONE[r.status] ?? 'slate'} dot>{SL[r.status] ?? r.status}</Pill> },
    { key: 'by', header: 'Demandé par', width: '1.3fr', render: (r) => <span className="t-text-2 truncate text-[12px]">{r.requested_by_name || '—'}</span> },
    { key: 'size', header: 'Taille', width: '0.9fr', align: 'right', render: (r) => <span className="num t-text-2 text-[12px]">{r.file_size_display || '—'}</span> },
    { key: 'requested', header: 'Demandé le', width: '1.2fr', render: (r) => <span className="num t-text-2 text-[12px]">{dtm(r.created_at)}</span> },
    { key: 'completed', header: 'Terminé le', width: '1.2fr', render: (r) => <span className="num t-text-3 text-[12px]">{dtm(r.completed_at)}</span> },
    { key: 'expires', header: 'Disponible jusqu’au', width: '1.2fr', render: (r) => <span className="num t-text-3 text-[12px]">{r.expires_at ? fmtDate(r.expires_at) : '—'}</span> },
    {
      key: 'dl', header: '', width: '150px', align: 'right', render: (r) => r.status === 'COMPLETED' && r.download_url ? (
        <a href={r.download_url} target="_blank" rel="noreferrer" className="ring-focus inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[12px] font-medium text-white transition" style={{ background: 'var(--role)' }}><Download size={14} /> Télécharger</a>
      ) : r.status === 'FAILED' && r.error_message ? (
        <span className="t-text-3 inline-flex items-center gap-1 text-[11px]" title={r.error_message}><AlertTriangle size={12} /> Échec</span>
      ) : <span className="t-text-3 text-[11px]">—</span>,
    },
  ];

  return (
    <div data-route="export-data" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Export des données</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Exportez l’ensemble des données de votre établissement (archive ZIP).</p>
        </div>
        <button type="button" onClick={ask} disabled={requesting || pendingActive || thisMonth || !schoolId}
          className="ring-focus flex items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}>
          <Database size={16} /> {requesting ? 'Envoi…' : 'Demander un export'}
        </button>
      </section>

      <div className="t-surface mb-5 flex items-start gap-3 rounded-2xl border t-border p-4">
        <Clock size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--gold)' }} />
        <div className="t-text-2 text-[12.5px] leading-relaxed">
          La génération est <span className="font-medium">traitée chaque nuit (vers 3h00)</span> : votre fichier sera disponible le lendemain matin.
          Vous pouvez demander <span className="font-medium">un export par mois</span>. Le lien de téléchargement expire après quelques jours.
          {thisMonth && !pendingActive && <span className="mt-1 block" style={{ color: 'var(--rose)' }}>Un export a déjà été demandé ce mois-ci.</span>}
          {pendingActive && <span className="mt-1 block" style={{ color: 'var(--navy)' }}>Un export est en cours de préparation.</span>}
        </div>
      </div>

      <KpiGrid>
        <KpiCard label="Demandes" value={kpis.total} tone="navy" />
        <KpiCard label="Disponibles" value={kpis.completed} tone="teal" />
        <KpiCard label="En préparation" value={kpis.pending} tone="gold" />
        <KpiCard label="Échecs" value={kpis.failed} tone={kpis.failed > 0 ? 'rose' : 'role'} />
      </KpiGrid>

      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="t-text text-[16px] font-semibold">Historique des exports</h2>
        <button type="button" onClick={load} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium t-text-2 transition"><RefreshCw size={13} /> Actualiser</button>
      </div>

      <GridTable loading={loading} data={rows} rowKey={(r) => r.id} columns={columns} minWidth={1100} emptyMessage={error ?? 'Aucun export demandé pour l’instant.'} />

      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
