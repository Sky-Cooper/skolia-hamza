import { useEffect, useState } from 'react';
import { Loader2, GraduationCap, AlertTriangle } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, FormSelect, Panel,
  type Column,
} from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { Money, num } from './shared';
import {
  fetchClassroomProfitability, fetchAcademicYearOptions,
  type ProfitabilityResponse, type ProfitabilityClassroom, type Option,
} from './api';

export function FinanceAnalyticsPage() {
  const { user } = useAuth();
  const schoolId = user?.school?.id ?? null;
  const [years, setYears] = useState<Option[]>([]);
  const [year, setYear] = useState<string>('');
  const [data, setData] = useState<ProfitabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { fetchAcademicYearOptions().then(setYears).catch(() => {}); }, []);
  useEffect(() => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée à votre compte.'); return; }
    let active = true;
    setLoading(true); setError(null);
    fetchClassroomProfitability(schoolId, year ? Number(year) : undefined)
      .then((r) => { if (active) setData(r); })
      .catch((e) => { if (active) setError(e instanceof ApiError ? e.firstMessage : 'Impossible de charger l’analyse.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [schoolId, year]);

  const t = data?.school_totals;
  const profitTone = (t?.total_profit ?? 0) >= 0 ? 'var(--teal)' : 'var(--rose)';

  const columns: Column<ProfitabilityClassroom>[] = [
    { key: 'class', header: 'Classe', width: '1.3fr', render: (r) => <span className="t-text text-[13px] font-medium">{r.classroom_name}</span> },
    { key: 'niveau', header: 'Niveau', width: '1.1fr', render: (r) => <span className="t-text-2 text-[12px]">{r.grade_level}</span> },
    { key: 'students', header: 'Élèves', width: '0.9fr', render: (r) => <span className="num t-text-2 text-[12px]">{r.student_count} / {r.capacity}</span> },
    { key: 'fill', header: 'Remplissage', width: '0.9fr', render: (r) => <Pill tone={r.fill_rate_pct >= 80 ? 'teal' : r.fill_rate_pct >= 50 ? 'gold' : 'rose'}>{Math.round(r.fill_rate_pct)}%</Pill> },
    { key: 'rev', header: 'Revenu', width: '1.1fr', align: 'right', render: (r) => <Money value={r.total_revenue} /> },
    { key: 'cost', header: 'Coût', width: '1.1fr', align: 'right', render: (r) => <Money value={r.total_cost} tone="var(--text-secondary)" /> },
    { key: 'profit', header: 'Résultat', width: '1.1fr', align: 'right', render: (r) => <Money value={r.profit} strong tone={r.profit >= 0 ? 'var(--teal)' : 'var(--rose)'} /> },
    { key: 'margin', header: 'Marge', width: '0.9fr', align: 'right', render: (r) => <span className="num text-[12px] font-medium" style={{ color: r.margin_pct >= 0 ? 'var(--teal)' : 'var(--rose)' }}>{num(r.margin_pct)}%</span> },
    { key: 'collect', header: 'Recouvrement', width: '1fr', align: 'right', render: (r) => <span className="num t-text-2 text-[12px]">{Math.round(r.collection_rate_pct)}%{r.overdue_invoice_count > 0 && <span className="ml-1" style={{ color: 'var(--rose)' }}>· {r.overdue_invoice_count} impayée{r.overdue_invoice_count > 1 ? 's' : ''}</span>}</span> },
  ];

  return (
    <div data-route="finance-analytics" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Analytique financière</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Rentabilité par classe — revenus, coûts et marge.</p>
        </div>
        <div className="w-56">
          <FormSelect label="Année scolaire" placeholder="Année en cours" value={year} onChange={setYear} options={[{ value: '', label: 'Année en cours' }, ...years.map((o) => ({ value: String(o.value), label: o.label }))]} />
        </div>
      </section>

      {loading ? (
        <Panel className="flex items-center justify-center py-20"><Loader2 size={22} className="t-text-3 animate-spin" /></Panel>
      ) : error ? (
        <Panel className="flex flex-col items-center gap-2 py-16"><AlertTriangle size={22} className="t-text-3" /><p className="t-text-2 text-[13px]">{error}</p></Panel>
      ) : !data || data.classrooms.length === 0 ? (
        <Panel className="flex flex-col items-center gap-2 py-16"><GraduationCap size={22} className="t-text-3" /><p className="t-text-2 text-[13px]">Aucune donnée de rentabilité pour cette année.</p><p className="t-text-3 text-[12px]">Ajoutez des classes, des factures et des coûts pour alimenter l’analyse.</p></Panel>
      ) : (
        <>
          <KpiGrid>
            <KpiCard label="Élèves" value={t!.total_students} tone="navy" />
            <KpiCard label="Revenu total" value={num(t!.total_revenue)} sub="MAD" tone="teal" />
            <KpiCard label="Coût total" value={num(t!.total_cost)} sub="MAD" tone="gold" />
            <KpiCard label="Résultat net" value={num(t!.total_profit)} sub="MAD" tone={t!.total_profit >= 0 ? 'role' : 'rose'} />
          </KpiGrid>

          <div className="mb-3 flex flex-wrap items-center gap-3">
            <h2 className="t-text text-[16px] font-semibold">Rentabilité par classe <span className="t-text-3 ml-1 text-[13px] font-normal">{data.classrooms.length}</span></h2>
            <Pill tone={t!.margin_pct >= 0 ? 'teal' : 'rose'}>Marge globale {num(t!.margin_pct)}%</Pill>
            <span className="t-text-3 text-[12px]">Charges partagées réparties : <span className="num t-text-2" style={{ color: profitTone }}>{num(t!.shared_costs)} MAD</span></span>
          </div>
          <GridTable loading={false} data={data.classrooms} rowKey={(r) => r.classroom_id} columns={columns} minWidth={1100} emptyMessage="Aucune classe." />
        </>
      )}
    </div>
  );
}
