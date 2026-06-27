import { useEffect, useState } from 'react';
import { Star, AlertTriangle, Scale, ListChecks } from 'lucide-react';
import { KpiCard, KpiGrid, FormSelect } from '../../components/ui';
import { ApiError } from '../../lib/api';
import { fetchBehaviorSummary, fetchStudentOptions, type BehaviorSummary, type Option } from './api';

export function ConduitePage() {
  const [students, setStudents] = useState<Option[]>([]);
  const [student, setStudent] = useState('');
  const [data, setData] = useState<BehaviorSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { fetchStudentOptions().then(setStudents).catch(() => {}); }, []);
  useEffect(() => {
    setLoading(true); setError(null);
    fetchBehaviorSummary(student ? Number(student) : undefined)
      .then(setData).catch((e) => setError(e instanceof ApiError ? e.firstMessage : 'Chargement impossible.')).finally(() => setLoading(false));
  }, [student]);

  const net = data ? data.positive + data.negative : 0;

  return (
    <div data-route="etab-conduite" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-end justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text flex items-center gap-2 text-[24px] font-semibold"><Scale size={22} className="t-text-3" /> Synthèse de conduite</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Le bilan des points (récompenses et incidents) de l’établissement ou d’un élève.</p>
        </div>
        <div className="w-[280px]">
          <FormSelect label="Élève" value={student} onChange={setStudent} searchable options={[{ value: '', label: 'Tout l’établissement' }, ...students.map((s) => ({ value: String(s.value), label: s.label }))]} placeholder="Tout l’établissement" />
        </div>
      </section>

      <KpiGrid>
        <KpiCard label="Points positifs" value={loading ? '—' : `+${data?.positive ?? 0}`} tone="teal" loading={loading} />
        <KpiCard label="Points négatifs" value={loading ? '—' : `${data?.negative ?? 0}`} tone="rose" loading={loading} />
        <KpiCard label="Solde net" value={loading ? '—' : (net > 0 ? `+${net}` : net)} tone={net < 0 ? 'rose' : 'navy'} loading={loading} />
        <KpiCard label="Évènements" value={loading ? '—' : (data?.count ?? 0)} tone="gold" loading={loading} />
      </KpiGrid>

      {error && <p className="t-text-3 mt-4 text-[13px]">{error}</p>}

      <div className="t-surface mt-5 flex items-start gap-3 rounded-2xl border t-border p-5">
        <ListChecks size={18} className="mt-0.5 shrink-0 t-text-3" />
        <div className="t-text-2 text-[12.5px] leading-relaxed">
          Cette synthèse agrège les <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--gold)' }}><Star size={12} /> points d’or</span> (récompenses)
          et les <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--rose)' }}><AlertTriangle size={12} /> incidents</span> de conduite.
          Le détail se gère dans la section <span className="font-medium">Activité → Points d’or / Incidents</span>.
        </div>
      </div>
    </div>
  );
}
