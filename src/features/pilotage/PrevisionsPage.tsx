import { useEffect, useMemo, useState } from 'react';
import { GridTable, KpiCard, KpiGrid, type Column, type FilterValues } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { Money } from '../finance/shared';
import { fetchDailySummary, type DailyRow } from './api';

const fmtD = (s: string) => new Date(s).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: '2-digit' });
const isoDaysAgo = (days: number) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

export function PrevisionsPage() {
  const schoolId = useAuth().user?.school?.id ?? null;
  const [rows, setRows] = useState<DailyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [range, setRange] = useState<FilterValues>({ start: isoDaysAgo(90), end: new Date().toISOString().slice(0, 10) });

  useEffect(() => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée.'); return; }
    const start = String(range.start || isoDaysAgo(90)), end = String(range.end || new Date().toISOString().slice(0, 10));
    setLoading(true);
    fetchDailySummary(schoolId, start, end).then((r) => setRows(r.results)).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false));
  }, [schoolId, range.start, range.end]);

  const totals = useMemo(() => rows.reduce((a, r) => ({
    rev: a.rev + r.total_revenue, exp: a.exp + r.total_expense, net: a.net + r.net,
    tuition: a.tuition + r.tuition_revenue, transport: a.transport + r.transport_revenue, canteen: a.canteen + r.canteen_revenue,
  }), { rev: 0, exp: 0, net: 0, tuition: 0, transport: 0, canteen: 0 }), [rows]);

  const sorted = useMemo(() => [...rows].sort((a, b) => b.date.localeCompare(a.date)), [rows]);

  const columns: Column<DailyRow>[] = [
    { key: 'date', header: 'Date', width: '1.1fr', sortClient: (a, b) => a.date.localeCompare(b.date), filter: { type: 'dateRange', keyFrom: 'start', keyTo: 'end' }, render: (r) => <span className="num t-text-2 text-[12px]">{fmtD(r.date)}</span> },
    { key: 'tuition', header: 'Scolarité', width: '1fr', align: 'right', render: (r) => r.tuition_revenue ? <Money value={r.tuition_revenue} /> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'transport', header: 'Transport', width: '1fr', align: 'right', render: (r) => r.transport_revenue ? <Money value={r.transport_revenue} /> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'canteen', header: 'Cantine', width: '1fr', align: 'right', render: (r) => r.canteen_revenue ? <Money value={r.canteen_revenue} /> : <span className="t-text-3 text-[12px]">—</span> },
    { key: 'rev', header: 'Recettes', width: '1.1fr', align: 'right', render: (r) => <Money value={r.total_revenue} tone="var(--teal)" /> },
    { key: 'exp', header: 'Dépenses', width: '1.1fr', align: 'right', render: (r) => <Money value={r.total_expense} tone="var(--rose)" /> },
    { key: 'net', header: 'Net', width: '1.1fr', align: 'right', render: (r) => <Money value={r.net} tone={r.net < 0 ? 'var(--rose)' : 'var(--teal)'} strong /> },
  ];

  return (
    <div data-route="pil-previsions" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Prévisions financières</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Recettes et dépenses quotidiennes consolidées sur la période.</p>
      </section>

      <KpiGrid>
        <KpiCard label="Recettes (période)" value={<Money value={totals.rev} />} tone="teal" loading={loading} />
        <KpiCard label="Dépenses (période)" value={<Money value={totals.exp} />} tone="rose" loading={loading} />
        <KpiCard label="Résultat net" value={<Money value={totals.net} />} tone={totals.net < 0 ? 'rose' : 'navy'} loading={loading} />
        <KpiCard label="Jours avec activité" value={rows.length} tone="role" loading={loading} />
      </KpiGrid>

      <GridTable loading={loading} data={sorted} rowKey={(r) => r.date} columns={columns} filters={range} onFiltersChange={setRange} minWidth={1040} emptyMessage={error ?? 'Aucune donnée sur la période (le récapitulatif quotidien est calculé chaque nuit).'} />
    </div>
  );
}
