import { useEffect, useMemo, useState } from 'react';
import { GridTable, Pill, KpiCard, KpiGrid, type Column, type FilterValues, type PillTone } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { Money } from '../finance/shared';
import { fetchProfitability, type ClassroomProfit, type ProfitabilityData } from './api';

const marginTone = (m: number): PillTone => (m >= 20 ? 'teal' : m >= 0 ? 'gold' : 'rose');

export function ProfitabilityPage() {
  const schoolId = useAuth().user?.school?.id ?? null;
  const [data, setData] = useState<ProfitabilityData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterValues>({});

  useEffect(() => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée.'); return; }
    setLoading(true);
    fetchProfitability(schoolId).then(setData).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false));
  }, [schoolId]);

  const t = data?.school_totals;
  const rows = useMemo(() => {
    let r = data?.classrooms ?? [];
    if (filters.search) r = r.filter((c) => c.classroom_name.toLowerCase().includes(String(filters.search).toLowerCase()));
    return r;
  }, [data, filters]);

  const columns: Column<ClassroomProfit>[] = [
    { key: 'name', header: 'Classe', width: '1.4fr', sortClient: (a, b) => a.classroom_name.localeCompare(b.classroom_name), filter: { type: 'search', key: 'search', placeholder: 'Classe…' }, render: (c) => <span className="min-w-0"><span className="t-text block truncate text-[13px] font-medium">{c.classroom_name}</span><span className="t-text-3 block truncate text-[11px]">{c.grade_level}</span></span> },
    { key: 'students', header: 'Élèves', width: '1fr', sortClient: (a, b) => a.student_count - b.student_count, render: (c) => <span className="num t-text-2 text-[12px]">{c.student_count} / {c.capacity} <span className="t-text-3">({Math.round(c.fill_rate_pct)}%)</span></span> },
    { key: 'rev', header: 'Recettes', width: '1.1fr', align: 'right', sortClient: (a, b) => Number(a.total_revenue) - Number(b.total_revenue), render: (c) => <Money value={c.total_revenue} /> },
    { key: 'cost', header: 'Coûts', width: '1.1fr', align: 'right', sortClient: (a, b) => Number(a.total_cost) - Number(b.total_cost), render: (c) => <Money value={c.total_cost} /> },
    { key: 'profit', header: 'Résultat', width: '1.1fr', align: 'right', sortClient: (a, b) => a.profit - b.profit, render: (c) => <Money value={c.profit} tone={c.profit < 0 ? 'var(--rose)' : 'var(--teal)'} strong /> },
    { key: 'margin', header: 'Marge', width: '0.9fr', align: 'right', sortClient: (a, b) => a.margin_pct - b.margin_pct, render: (c) => <Pill tone={marginTone(c.margin_pct)}>{c.margin_pct}%</Pill> },
    { key: 'collect', header: 'Recouvrement', width: '1fr', align: 'right', sortClient: (a, b) => a.collection_rate_pct - b.collection_rate_pct, render: (c) => <span className="num t-text-2 text-[12px]">{Math.round(c.collection_rate_pct)}%</span> },
  ];

  return (
    <div data-route="pil-rentabilite" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Rentabilité par classe</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Recettes, coûts et marge de chaque classe (coûts partagés répartis par élève).</p>
      </section>

      <KpiGrid>
        <KpiCard label="Recettes totales" value={<Money value={t?.total_revenue ?? 0} />} tone="teal" loading={loading} />
        <KpiCard label="Coûts totaux" value={<Money value={t?.total_cost ?? 0} />} tone="rose" loading={loading} />
        <KpiCard label="Résultat net" value={<Money value={t?.total_profit ?? 0} />} sub={t ? `marge ${t.margin_pct}%` : ''} tone={(t?.total_profit ?? 0) < 0 ? 'rose' : 'navy'} loading={loading} />
        <KpiCard label="Élèves / classes" value={`${t?.total_students ?? 0} / ${t?.classroom_count ?? 0}`} tone="role" loading={loading} />
      </KpiGrid>

      <GridTable loading={loading} data={rows} rowKey={(r) => r.classroom_id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={1040} emptyMessage={error ?? 'Aucune donnée de rentabilité.'} />
    </div>
  );
}
