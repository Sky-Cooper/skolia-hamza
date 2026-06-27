import { useEffect, useMemo, useState } from 'react';
import { Loader2, Eye, Download, FileText, ChevronLeft, Plus, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import {
  GridTable, Pill, Toast, KpiCard, KpiGrid, Panel, Pagination,
  type Column, type ToastType, type PillTone, type FilterValues,
} from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { Money, num, monthLabel } from './shared';
import {
  fetchAccountingReports, fetchAccountingReport, generateAccountingReport, downloadAccountingReport,
  type AccountingReportListItem, type AccountingReportDetail,
} from './api';

const REPORT_TONE: Record<string, PillTone> = { COMPLETED: 'teal', GENERATING: 'gold', FAILED: 'rose', PENDING: 'slate' };
const reportLabel = (s: string) => ({ COMPLETED: 'Généré', GENERATING: 'En cours', FAILED: 'Échec', PENDING: 'En attente' }[s] ?? s);
const NOW = new Date();
// The monthly bilan is closed for the previous (completed) month — computed, not chosen.
const PREV = new Date(NOW.getFullYear(), NOW.getMonth() - 1, 1);
const TARGET = { month: PREV.getMonth() + 1, year: PREV.getFullYear() };
const PAGE_SIZE = 15;

export function AccountingReportsPage() {
  const { user } = useAuth();
  const schoolId = user?.school?.id ?? null;
  const [list, setList] = useState<AccountingReportListItem[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<AccountingReportDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [filters, setFilters] = useState<FilterValues>({});
  const [exporting, setExporting] = useState<number | null>(null);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (type: ToastType, msg: string) => setToast({ type, msg, key: Date.now() });

  const load = () => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée à votre compte.'); return; }
    setLoading(true);
    fetchAccountingReports(schoolId, page)
      .then((r) => { setList(r.results); setCount(r.count); })
      .catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Impossible de charger les rapports.'))
      .finally(() => setLoading(false));
  };
  useEffect(load, [schoolId, page]);

  const generate = async () => {
    if (!schoolId) return;
    setGenerating(true);
    try {
      const report = await generateAccountingReport(schoolId, TARGET.month, TARGET.year);
      fire('success', `Rapport ${monthLabel(report.month)} ${report.year} généré.`);
      setDetail(report); load();
    } catch (e) {
      fire('error', e instanceof ApiError ? e.firstMessage : 'Génération impossible.');
    } finally { setGenerating(false); }
  };

  const openDetail = (id: number) => {
    if (!schoolId) return;
    setDetailLoading(true);
    fetchAccountingReport(schoolId, id).then(setDetail).catch((e) => fire('error', e instanceof ApiError ? e.firstMessage : 'Erreur.')).finally(() => setDetailLoading(false));
  };

  const exportReport = async (r: AccountingReportListItem) => {
    if (!schoolId) return;
    setExporting(r.id);
    try { await downloadAccountingReport(schoolId, r.id, `rapport-comptable-${r.year}-${String(r.month).padStart(2, '0')}.xlsx`); }
    catch { fire('error', 'Export impossible (le rapport doit être généré).'); }
    finally { setExporting(null); }
  };

  /* ---------- detail ---------- */
  if (detail) {
    const s = detail.summary_data;
    const result = Number(s?.operating_result ?? 0);
    return (
      <div data-route="finance-report-detail" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
        <section className="flex flex-wrap items-center justify-between gap-3 pt-6 pb-5">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setDetail(null)} className="t-text-2 t-hover ring-focus flex h-9 items-center gap-1.5 rounded-xl border t-border px-3 text-[13px] font-medium transition"><ChevronLeft size={17} /> Retour</button>
            <h1 className="t-text text-[20px] font-semibold">Rapport comptable — {monthLabel(detail.month)} {detail.year}</h1>
            <Pill tone={REPORT_TONE[detail.status] ?? 'slate'} dot>{reportLabel(detail.status)}</Pill>
          </div>
          <button type="button" onClick={() => exportReport(detail)} disabled={exporting === detail.id} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition disabled:opacity-60" style={{ color: 'var(--role)' }}>
            {exporting === detail.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Exporter (Excel)
          </button>
        </section>

        {s && (
          <KpiGrid>
            <KpiCard label="Revenus" value={num(s.total_revenue)} sub="MAD" tone="teal" />
            <KpiCard label="Salaires" value={num(s.total_payroll)} sub="MAD" tone="navy" />
            <KpiCard label="Charges" value={num(s.total_expenses)} sub="MAD" tone="gold" />
            <KpiCard label="Résultat d'exploitation" value={num(s.operating_result)} sub="MAD" tone={result >= 0 ? 'role' : 'rose'} />
          </KpiGrid>
        )}

        {detail.report_data?.sections?.length ? (
          <div className="space-y-5">
            {detail.report_data.sections.map((sec) => (
              <Panel key={sec.section} className="mx-auto max-w-3xl">
                <h2 className="t-text mb-3 text-[14px] font-semibold">{sec.title}</h2>
                <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
                  {(sec.rows ?? []).map((ln) => (
                    <div key={ln.code} className="flex items-center justify-between gap-4 py-2">
                      <span className={`text-[12.5px] ${ln.highlight ? 't-text font-semibold' : 't-text-2'}`}>{ln.label}</span>
                      <span className={`num text-[12.5px] ${ln.highlight ? 'font-semibold' : ''}`} style={ln.highlight ? { color: 'var(--teal)' } : undefined}>
                        {ln.is_percentage ? `${num(ln.amount)} %` : <Money value={ln.amount} />}
                      </span>
                    </div>
                  ))}
                  {sec.total && (
                    <div className="flex items-center justify-between gap-4 py-2.5">
                      <span className="t-text text-[12.5px] font-semibold">{sec.total.label}</span>
                      <Money value={sec.total.amount} strong />
                    </div>
                  )}
                </div>
              </Panel>
            ))}
          </div>
        ) : detail.status === 'FAILED' ? (
          <Panel className="mx-auto flex max-w-3xl flex-col items-center gap-2 py-12"><AlertTriangle size={20} className="t-text-3" /><p className="t-text-2 text-[13px]">{detail.error_message || 'La génération a échoué.'}</p></Panel>
        ) : null}

        {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
      </div>
    );
  }

  /* ---------- list ---------- */
  const chargesOf = (r: AccountingReportListItem) =>
    r.summary_data ? Number(r.summary_data.total_expenses) + Number(r.summary_data.total_payroll) + Number(r.summary_data.total_taxes) : 0;

  // The reports endpoint isn't filterable server-side, so apply the Statut filter on the page.
  const rows = useMemo(
    () => (filters.status ? list.filter((r) => r.status === filters.status) : list),
    [list, filters.status],
  );

  const columns: Column<AccountingReportListItem>[] = [
    { key: 'period', header: 'Période', width: '1.4fr', sortClient: (a, b) => (a.year - b.year) || (a.month - b.month), render: (r) => <span className="t-text text-[13px] font-medium">{monthLabel(r.month)} {r.year}</span> },
    { key: 'rev', header: 'Revenus', width: '1.1fr', align: 'right', sortClient: (a, b) => Number(a.summary_data?.total_revenue ?? 0) - Number(b.summary_data?.total_revenue ?? 0), render: (r) => r.summary_data ? <Money value={r.summary_data.total_revenue} /> : <span className="t-text-3">—</span> },
    { key: 'exp', header: 'Charges', width: '1.1fr', align: 'right', sortClient: (a, b) => chargesOf(a) - chargesOf(b), render: (r) => r.summary_data ? <span className="num t-text-3 text-[11.5px]">{num(chargesOf(r))}</span> : <span className="t-text-3">—</span> },
    {
      key: 'result', header: 'Résultat', width: '1.2fr', align: 'right', headerClassName: 'pr-6', className: 'pr-6',
      sortClient: (a, b) => Number(a.summary_data?.operating_result ?? 0) - Number(b.summary_data?.operating_result ?? 0),
      render: (r) => r.summary_data
        ? <span className="num inline-flex items-center gap-1 text-[12px] font-semibold" style={{ color: Number(r.summary_data.operating_result) >= 0 ? 'var(--teal)' : 'var(--rose)' }}>{Number(r.summary_data.operating_result) >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{num(r.summary_data.operating_result)}</span>
        : <span className="t-text-3">—</span>,
    },
    { key: 'status', header: 'Statut', width: '0.9fr', filter: { type: 'select', key: 'status', options: [{ value: 'COMPLETED', label: 'Généré' }, { value: 'GENERATING', label: 'En cours' }, { value: 'FAILED', label: 'Échec' }, { value: 'PENDING', label: 'En attente' }] }, render: (r) => <Pill tone={REPORT_TONE[r.status] ?? 'slate'} dot>{reportLabel(r.status)}</Pill> },
    {
      key: 'actions', header: '', width: '96px', align: 'right', render: (r) => (
        <div className="flex items-center justify-end gap-1">
          <button type="button" title="Détail" onClick={(e) => { e.stopPropagation(); openDetail(r.id); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition"><Eye size={15} /></button>
          <button type="button" title="Exporter" onClick={(e) => { e.stopPropagation(); exportReport(r); }} className="t-text-3 t-hover ring-focus flex h-7 w-7 items-center justify-center rounded-lg transition">{exporting === r.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}</button>
        </div>
      ),
    },
  ];

  return (
    <div data-route="finance-reports" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Rapports comptables</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Générez le bilan mensuel (revenus, salaires, charges, TVA, résultat) et exportez-le en Excel.</p>
      </section>

      <Panel className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}><FileText size={20} /></span>
            <div className="min-w-0">
              <div className="t-text-3 text-[11px] font-medium uppercase tracking-wide">Prochain bilan à générer</div>
              <div className="t-text text-[16px] font-semibold">{monthLabel(TARGET.month)} {TARGET.year}</div>
              <div className="t-text-3 mt-0.5 text-[11.5px]">Mois précédent clôturé · un rapport par mois ; régénérer écrase l’existant.</div>
            </div>
          </div>
          <button type="button" onClick={generate} disabled={generating} className="ring-focus flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-medium text-white transition disabled:opacity-60" style={{ background: 'var(--role)' }}>
            {generating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Générer le rapport
          </button>
        </div>
      </Panel>

      {error ? (
        <Panel className="flex flex-col items-center gap-2 py-16"><AlertTriangle size={22} className="t-text-3" /><p className="t-text-2 text-[13px]">{error}</p></Panel>
      ) : (
        <>
          <GridTable loading={loading || detailLoading} data={rows} rowKey={(r) => r.id} columns={columns} onRowClick={(r) => openDetail(r.id)} filters={filters} onFiltersChange={setFilters} minWidth={840} emptyMessage="Aucun rapport généré. Cliquez sur « Générer le rapport »." />
          <Pagination page={page} count={count} pageSize={PAGE_SIZE} onChange={setPage} />
        </>
      )}

      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}
