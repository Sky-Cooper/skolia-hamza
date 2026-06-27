import { useEffect, useState, type ReactNode } from 'react';
import {
  AlertTriangle, MessageSquare, UserCheck, Sparkles, FileSignature,
  CalendarClock, LogOut, TrendingUp, ArrowRight, Send,
} from 'lucide-react';
import { useAuth } from '../../store/uiStore';
import { fetchDirectorDashboard, DASHBOARD_PERIODS, REC_CATEGORY, REC_STATUS, type DirectorDashboard } from './api';

const HOUR = new Date().getHours();
const GREETING = HOUR < 5 ? 'Bonsoir' : HOUR < 12 ? 'Bonjour' : HOUR < 18 ? 'Bon après-midi' : 'Bonsoir';
const num = (v: number | string | undefined | null) => (v == null ? 0 : typeof v === 'string' ? parseFloat(v) || 0 : v);
const fmt = (v: number) => Math.round(v).toLocaleString('fr-FR');
const fmtCur = (v: number) => `${fmt(v)} MAD`;
const compact = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : String(Math.round(v)));
const compactCur = (v: number) => (v >= 1000 ? `${compact(v)} MAD` : `${fmt(v)} MAD`);
const CARD = 't-surface rounded-2xl border t-border p-5';
const REV = '#34d399', EXP = '#f87171';
const PALETTE = ['#0A1F3F', '#D4A843', '#1A7A6D', '#94a3b8', '#6366F1', '#D1D5DB'];
const CAT_COLOR: Record<string, string> = { REVENUE: '#1A7A6D', COST: '#f87171', RETENTION: '#D4A843', GROWTH: '#0A1F3F', OPERATIONAL: '#94a3b8' };
const REC_CAT_L = Object.fromEntries(REC_CATEGORY.map((c) => [c.value, c.label]));
const REC_ST_L = Object.fromEntries(REC_STATUS.map((s) => [s.value, s.label]));

/* --------------------------------- primitives --------------------------------- */
function Spark({ data, color }: { data: number[]; color: string }) {
  if (data.length < 2) return null;
  const w = 96, h = 28, max = Math.max(...data), min = Math.min(...data), span = max - min || 1;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / span) * h}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="overflow-visible">
      <polyline points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Bar({ value, color, height = 7 }: { value: number; color: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="w-full overflow-hidden rounded-full" style={{ height, background: 'var(--panel)' }}>
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

function SectionCard({ title, sub, right, children, className = '' }: { title: ReactNode; sub?: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`${CARD} ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="t-text text-[15px] font-black leading-tight">{title}</h3>
          {sub && <p className="t-text-3 mt-0.5 text-[11px]">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </div>
  );
}

function GroupedBars({ data }: { data: { label: string; revenue: number; expense: number }[] }) {
  const max = Math.max(...data.map((d) => Math.max(d.revenue, d.expense)), 0);
  if (!data.length || max === 0)
    return <div className="t-text-3 grid h-[220px] place-items-center text-center text-[12px]">Aucune donnée financière sur la période.<br />Le récapitulatif quotidien est calculé chaque nuit.</div>;
  const every = Math.max(1, Math.ceil(data.length / 8));
  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[196px]">
        {[0, 0.33, 0.66, 1].map((g) => <div key={g} className="absolute inset-x-0 border-t t-border" style={{ top: `${g * 100}%`, opacity: 0.55 }} />)}
      </div>
      <div className="relative flex h-[196px] items-end gap-[3px]">
        {data.map((d, i) => (
          <div key={i} className="group/bar flex h-full flex-1 items-end justify-center gap-[2px]" title={`${d.label} · Recettes ${fmtCur(d.revenue)} · Dépenses ${fmtCur(d.expense)}`}>
            <div className="w-1/2 max-w-[8px] rounded-t-[2px] transition-opacity group-hover/bar:opacity-80" style={{ height: `${(d.revenue / max) * 100}%`, background: REV, minHeight: d.revenue > 0 ? 2 : 0 }} />
            <div className="w-1/2 max-w-[8px] rounded-t-[2px] transition-opacity group-hover/bar:opacity-80" style={{ height: `${(d.expense / max) * 100}%`, background: EXP, minHeight: d.expense > 0 ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">
        {data.map((d, i) => <div key={i} className="t-text-3 flex-1 truncate text-center text-[9px]">{i % every === 0 ? d.label : ''}</div>)}
      </div>
    </div>
  );
}

function Donut({ items }: { items: { name: string; value: number; color: string }[] }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  const r = 52, c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: 150, height: 150 }}>
        <svg width={150} height={150} viewBox="0 0 150 150" className="-rotate-90">
          <circle cx={75} cy={75} r={r} fill="none" stroke="var(--panel)" strokeWidth={16} />
          {total > 0 && items.map((it, i) => {
            const len = (it.value / total) * c;
            const el = <circle key={i} cx={75} cy={75} r={r} fill="none" stroke={it.color} strokeWidth={16} strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-offset} strokeLinecap="butt" />;
            offset += len; return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="num t-text text-[18px] font-black leading-none">{total >= 1000 ? compact(total) : fmt(total)}</span>
          <span className="t-text-3 text-[9px] font-bold uppercase tracking-wide">Total</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5">
        {items.map((it) => (
          <div key={it.name} className="flex items-center gap-1.5 text-[11px]">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: it.color }} />
            <span className="t-text-2 min-w-0 flex-1 truncate">{it.name}</span>
            <span className="num t-text-3">{total ? Math.round((it.value / total) * 100) : 0}%</span>
          </div>
        ))}
        {total === 0 && <div className="t-text-3 col-span-2 text-center text-[11px]">Aucune donnée.</div>}
      </div>
    </div>
  );
}

function KpiCard({ label, value, sub, spark, sparkColor }: { label: string; value: ReactNode; sub?: string; spark?: number[]; sparkColor: string }) {
  return (
    <div className={`${CARD} flex flex-col justify-between`} style={{ minHeight: 158, boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}>
      <div className="flex items-start justify-between">
        <span className="t-text-3 text-[10px] font-bold uppercase tracking-[0.14em]">{label}</span>
        {spark && spark.length > 1 && <Spark data={spark} color={sparkColor} />}
      </div>
      <div>
        <p className="num t-text text-[24px] font-black leading-none">{value}</p>
        {sub && <p className="t-text-3 mt-1 text-[11px] font-medium">{sub}</p>}
      </div>
    </div>
  );
}

/** Compact gauge card: a metric with a progress bar (0–100 %). */
function GaugeCard({ label, pct, caption, color }: { label: string; pct: number; caption?: string; color: string }) {
  return (
    <div className={CARD} style={{ minHeight: 110 }}>
      <div className="flex items-baseline justify-between">
        <span className="t-text-3 text-[10px] font-bold uppercase tracking-[0.12em]">{label}</span>
        <span className="num t-text text-[18px] font-black leading-none">{Math.round(pct)}%</span>
      </div>
      <div className="mt-3"><Bar value={pct} color={color} /></div>
      {caption && <p className="t-text-3 mt-2 text-[10.5px]">{caption}</p>}
    </div>
  );
}

/** Horizontal stage bars (admissions funnel). */
function StageBars({ stages }: { stages: { label: string; value: number; color: string }[] }) {
  const max = Math.max(...stages.map((s) => s.value), 1);
  return (
    <div className="space-y-2.5">
      {stages.map((s) => (
        <div key={s.label} className="flex items-center gap-2.5">
          <span className="t-text-2 w-20 shrink-0 text-[11.5px]">{s.label}</span>
          <div className="h-5 flex-1 overflow-hidden rounded-md" style={{ background: 'var(--panel)' }}>
            <div className="flex h-full items-center justify-end rounded-md px-1.5 transition-all" style={{ width: `${Math.max((s.value / max) * 100, s.value > 0 ? 9 : 0)}%`, background: s.color }}>
              {s.value > 0 && <span className="num text-[10px] font-bold text-white">{s.value}</span>}
            </div>
          </div>
          {s.value === 0 && <span className="num t-text-3 w-5 text-[11px]">0</span>}
        </div>
      ))}
    </div>
  );
}

function MiniStat({ label, value, tone = 'default' }: { label: string; value: ReactNode; tone?: 'default' | 'warn' | 'good' }) {
  const color = tone === 'warn' ? 'var(--rose)' : tone === 'good' ? 'var(--teal)' : 'var(--text)';
  return (
    <div className="flex items-center justify-between rounded-xl border t-border px-3 py-2">
      <span className="t-text-2 text-[12px]">{label}</span>
      <span className="num text-[13px] font-black" style={{ color }}>{value}</span>
    </div>
  );
}

/* ----------------------------------- page ----------------------------------- */
export function DirectorDashboardPage() {
  const userName = useAuth().user?.full_name?.split(' ')[0];
  const [period, setPeriod] = useState('30d');
  const [d, setD] = useState<DirectorDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setD(null); setError(null); fetchDirectorDashboard(period).then(setD).catch(() => setError('Tableau de bord indisponible.')); }, [period]);

  const periodSel = (
    <div className="flex items-center gap-1 rounded-xl border t-border p-1" style={{ background: 'var(--surface)' }}>
      {DASHBOARD_PERIODS.map((p) => (
        <button key={p.value} type="button" onClick={() => setPeriod(p.value)}
          className="ring-focus rounded-lg px-2.5 py-1 text-[12px] font-medium transition"
          style={period === p.value ? { background: 'var(--role)', color: '#fff' } : { color: 'var(--text-2)' }}>{p.label}</button>
      ))}
    </div>
  );
  const header = (
    <section className="flex flex-wrap items-end justify-between gap-3 pt-6">
      <div>
        <h1 className="t-text text-[22px] font-black tracking-tight">{GREETING}{userName ? ', ' : ''}{userName && <span style={{ color: 'var(--role)' }}>{userName}</span>}.</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Pilotage de {String(d?.school?.name ?? 'l’établissement')} — vue d’ensemble.</p>
      </div>
      {periodSel}
    </section>
  );

  if (error) return <div className="space-y-5 px-6 pb-16 lg:px-10">{header}<p className="t-text-2 text-[13px]">{error}</p></div>;
  if (!d) return <div className="space-y-5 px-6 pb-16 lg:px-10">{header}<div className="animate-pulse t-text-3 text-[13px]">Chargement du tableau de bord…</div></div>;

  const k = d.kpis;
  const revP = num(k.revenue_period ?? k.revenue_mtd);
  const expP = num(k.expense_period ?? k.expense_mtd);
  const netP = k.net_period != null ? num(k.net_period) : revP - expP;
  const outstandingP = num(k.outstanding_period ?? k.outstanding_balance);
  const overdueCountP = k.overdue_period_count ?? k.overdue_invoices_count;
  const trend = d.finance.trend ?? [];
  const barData = trend.map((x) => ({ label: new Date(x.date).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }), revenue: x.revenue ?? 0, expense: x.expense ?? 0 }));

  const fin = d.finance, staff = d.staff;
  const billed = num(fin.current_year_billed), collected = num(fin.current_year_collected), ytdOut = num(fin.current_year_outstanding);
  const collectRateYtd = billed ? Math.round((collected / billed) * 100) : 0;
  const collectRateP = k.collection_rate_period_pct ?? k.collection_rate_pct ?? 0;
  const presenceP = k.attendance_presence_rate_period_pct ?? k.attendance_presence_rate_today_pct ?? 0;

  const EXP_L: Record<string, string> = { staff: 'Personnel', transport: 'Transport', canteen: 'Cantine', facility: 'Locaux', marketing: 'Marketing', other: 'Autres' };
  const PAY_L: Record<string, string> = { cash: 'Espèces', card: 'Carte', bank_transfer: 'Virement', fatourati: 'Fatourati', cmi: 'CMI', tashilat: 'Tashilat' };
  const STAFF_L: Record<string, string> = { directors: 'Directeurs', administrators: 'Admins', teachers: 'Enseignants', parents: 'Parents', students: 'Élèves', drivers: 'Chauffeurs' };
  const toItems = (obj: Record<string, number | string>, labels: Record<string, string>) =>
    Object.entries(obj).filter(([key]) => key !== 'staff_total').map(([key, v], i) => ({ name: labels[key] ?? key, value: num(v), color: PALETTE[i] ?? PALETTE[5] })).filter((x) => x.value > 0);

  const donuts = [
    { title: 'Dépenses par catégorie', sub: 'Répartition ce mois', items: toItems(fin.expenses_by_category_mtd, EXP_L) },
    { title: 'Recettes par moyen', sub: 'Encaissements ce mois', items: toItems(fin.payments_by_method_mtd, PAY_L) },
    { title: 'L’équipe', sub: 'Membres de l’établissement', items: toItems(staff as Record<string, number>, STAFF_L) },
  ];

  // Admissions funnel.
  const f = d.growth.lead_funnel ?? {};
  const funnel = [
    { label: 'Nouveaux', value: num(f.new), color: '#6366F1' },
    { label: 'Contactés', value: num(f.contacted), color: '#0A1F3F' },
    { label: 'Qualifiés', value: num(f.qualified), color: '#D4A843' },
    { label: 'Inscrits', value: num(f.registered), color: '#1A7A6D' },
    { label: 'Perdus', value: num(f.lost), color: '#f87171' },
  ];
  const calls = d.growth.voice_agent_calls ?? {};
  const leadTotal = num(f.total), registered = num(f.registered);
  const convRate = leadTotal ? Math.round((registered / leadTotal) * 100) : 0;

  // Communications.
  const tickets = d.communications.tickets ?? {}, delivery = d.communications.delivery ?? {};
  const delivTotal = num(delivery.total);
  const delivOk = num(delivery.delivered) + num(delivery.read);
  const delivRate = delivTotal ? Math.round((delivOk / delivTotal) * 100) : 0;

  // Transport.
  const exec = d.transport.executions_today ?? {};

  // Classroom occupancy.
  const load = d.operations.classroom_load ?? [];
  const avgFill = load.length ? Math.round(load.reduce((s, c) => s + (c.utilization_pct ?? 0), 0) / load.length) : 0;

  // Le Conseiller.
  const rec = d.recommendations.summary ?? {};
  const recImpact = num(rec.open_estimated_impact_mad ?? k.open_recommendation_impact_mad);
  const latestRecs = d.recommendations.latest ?? [];

  // Action items (À traiter).
  const actions = [
    { label: 'Factures en retard', value: overdueCountP ?? 0, Icon: AlertTriangle, color: EXP },
    { label: 'Contrats à signer', value: d.operations.unsigned_contracts, Icon: FileSignature, color: 'var(--gold)' },
    { label: 'Événements (7 j)', value: d.operations.events_upcoming_7_days, Icon: CalendarClock, color: 'var(--accent)' },
    { label: 'File de sortie', value: k.waiting_exit_requests ?? 0, Icon: LogOut, color: 'var(--teal)' },
    { label: 'Absences staff (auj.)', value: k.staff_absences_today ?? 0, Icon: UserCheck, color: 'var(--rose)' },
    { label: 'Tickets ouverts', value: num(tickets.open) + num(tickets.in_progress), Icon: MessageSquare, color: 'var(--gold)' },
  ];

  return (
    <div data-route="dashboard" className="space-y-5 px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      {header}

      {/* Row 1 — headline KPIs + navy bilan */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Recettes (période)" value={fmtCur(revP)} sub="encaissées" spark={trend.map((x) => x.revenue)} sparkColor={REV} />
        <KpiCard label="Dépenses (période)" value={fmtCur(expP)} sub="engagées" spark={trend.map((x) => x.expense)} sparkColor={EXP} />
        <KpiCard label="Élèves actifs" value={fmt(k.students_active)} sub={`${fmt(k.classrooms_active)} classes · ${k.new_enrollments_period != null ? `+${k.new_enrollments_period} sur la période` : `${fmt(k.enrollments_active)} inscriptions`}`} sparkColor="var(--accent)" />

        <div className="relative flex flex-col justify-between overflow-hidden rounded-2xl p-5" style={{ background: '#0A1F3F', border: '1px solid rgba(255,255,255,0.10)', boxShadow: '0 8px 28px rgba(10,31,63,0.40)', minHeight: 158 }}>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: 'rgba(255,255,255,0.45)' }}>Résultat net (période)</p>
          <div>
            <p className="num text-[22px] font-black leading-tight" style={{ color: netP >= 0 ? '#4ade80' : '#f87171' }}>{fmtCur(netP)}</p>
            <p className="mt-0.5 text-[11px] font-medium" style={{ color: 'rgba(255,255,255,0.45)' }}>{String(d.school?.name ?? 'Établissement')}</p>
          </div>
          <div className="mt-3 flex gap-2">
            {[
              { label: fmt(overdueCountP ?? 0), sub: 'factures en retard', warn: (overdueCountP ?? 0) > 0 },
              { label: fmt(k.tickets_opened_period ?? k.open_tickets ?? 0), sub: 'tickets (période)', warn: (k.tickets_opened_period ?? k.open_tickets ?? 0) > 0 },
              { label: fmt(k.staff_absences_today ?? 0), sub: 'absences staff', warn: (k.staff_absences_today ?? 0) > 0 },
            ].map((c) => (
              <div key={c.sub} className="flex-1 rounded-lg px-2 py-1.5 text-center" style={{ background: c.warn ? 'rgba(251,191,36,0.15)' : 'rgba(255,255,255,0.08)', border: `1px solid ${c.warn ? 'rgba(251,191,36,0.30)' : 'rgba(255,255,255,0.10)'}` }}>
                <p className="num text-[14px] font-black leading-none" style={{ color: c.warn ? '#fbbf24' : '#fff' }}>{c.label}</p>
                <p className="mt-0.5 text-[8px] font-medium" style={{ color: 'rgba(255,255,255,0.40)' }}>{c.sub}</p>
              </div>
            ))}
          </div>
          <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full" style={{ background: 'rgba(212,168,67,0.22)', filter: 'blur(24px)' }} />
        </div>
      </div>

      {/* Row 2 — indicator gauges */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <GaugeCard label="Recouvrement (période)" pct={collectRateP} color="var(--teal)" caption={`Reste ${compactCur(outstandingP)} à recouvrer`} />
        <GaugeCard label="Présence élèves" pct={presenceP} color="var(--accent)" caption="Taux de présence sur la période" />
        <GaugeCard label="Occupation des classes" pct={avgFill} color="var(--gold)" caption={`${load.length} classes · moyenne`} />
        <GaugeCard label="Conversion admissions" pct={convRate} color="var(--role)" caption={`${registered}/${leadTotal} prospects inscrits`} />
      </div>

      {/* Row 3 — finance trend + year-to-date */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SectionCard className="lg:col-span-8" title="Résumé financier" sub="Évolution recettes / dépenses sur la période"
          right={<div className="flex items-center gap-3 text-[11px]"><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: REV }} /><span className="t-text-3">Recettes</span></span><span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ background: EXP }} /><span className="t-text-3">Dépenses</span></span></div>}>
          <GroupedBars data={barData} />
        </SectionCard>

        <SectionCard className="lg:col-span-4" title="Année en cours" sub="Facturé · encaissé · impayé">
          <div className="space-y-3.5">
            <div>
              <div className="mb-1 flex items-baseline justify-between"><span className="t-text-2 text-[12px]">Facturé</span><span className="num t-text text-[14px] font-black">{compactCur(billed)}</span></div>
              <Bar value={100} color="var(--accent)" />
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between"><span className="t-text-2 text-[12px]">Encaissé</span><span className="num text-[14px] font-black" style={{ color: 'var(--teal)' }}>{compactCur(collected)}</span></div>
              <Bar value={collectRateYtd} color="var(--teal)" />
            </div>
            <div>
              <div className="mb-1 flex items-baseline justify-between"><span className="t-text-2 text-[12px]">Impayé</span><span className="num text-[14px] font-black" style={{ color: 'var(--rose)' }}>{compactCur(ytdOut)}</span></div>
              <Bar value={billed ? Math.round((ytdOut / billed) * 100) : 0} color="var(--rose)" />
            </div>
            <div className="flex items-center justify-between rounded-xl border t-border px-3 py-2.5">
              <span className="t-text-2 text-[12px]">Taux de recouvrement</span>
              <span className="num text-[15px] font-black" style={{ color: collectRateYtd >= 70 ? 'var(--teal)' : 'var(--gold)' }}>{collectRateYtd}%</span>
            </div>
          </div>
        </SectionCard>
      </div>

      {/* Row 4 — distributions (donuts) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {donuts.map((dn) => (
          <SectionCard key={dn.title} title={dn.title} sub={dn.sub}><Donut items={dn.items} /></SectionCard>
        ))}
      </div>

      {/* Row 5 — admissions, communications, transport */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <SectionCard title="Admissions" sub="Tunnel des prospects sur la période"
          right={<span className="rounded-lg px-2 py-1 text-[11px] font-bold" style={{ background: 'color-mix(in srgb, var(--role) 12%, transparent)', color: 'var(--role)' }}>{convRate}% conv.</span>}>
          <StageBars stages={funnel} />
          <div className="mt-4 grid grid-cols-2 gap-2 border-t t-border pt-3">
            <MiniStat label="Appels (agent)" value={fmt(num(calls.total))} />
            <MiniStat label="Leads captés" value={fmt(num(calls.lead_captured))} tone="good" />
          </div>
        </SectionCard>

        <SectionCard title="Communications" sub="Tickets et envois sur la période">
          <div className="grid grid-cols-2 gap-2">
            <MiniStat label="Ouverts" value={fmt(num(tickets.open))} tone={num(tickets.open) > 0 ? 'warn' : 'default'} />
            <MiniStat label="En cours" value={fmt(num(tickets.in_progress))} />
            <MiniStat label="Résolus" value={fmt(num(tickets.resolved))} tone="good" />
            <MiniStat label="Clôturés" value={fmt(num(tickets.closed))} />
          </div>
          <div className="mt-4 border-t t-border pt-3">
            <div className="mb-1.5 flex items-baseline justify-between"><span className="t-text-2 text-[12px]">Taux de livraison</span><span className="num t-text text-[13px] font-black">{delivRate}%</span></div>
            <Bar value={delivRate} color="var(--teal)" />
            <p className="t-text-3 mt-2 text-[10.5px]">{fmt(delivOk)} livrés / {fmt(delivTotal)} envoyés{num(delivery.failed) > 0 ? ` · ${fmt(num(delivery.failed))} échecs` : ''}</p>
          </div>
        </SectionCard>

        <SectionCard title="Transport" sub="Tournées du jour & affectations">
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: 'Programmées', v: num(exec.scheduled), color: 'var(--gold)' },
              { label: 'En cours', v: num(exec.in_progress), color: 'var(--accent)' },
              { label: 'Terminées', v: num(exec.completed), color: 'var(--teal)' },
            ].map((e) => (
              <div key={e.label} className="rounded-xl border t-border px-2 py-3 text-center">
                <p className="num text-[20px] font-black leading-none" style={{ color: e.color }}>{e.v}</p>
                <p className="t-text-3 mt-1 text-[10px] font-medium">{e.label}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 border-t t-border pt-3">
            <MiniStat label="Élèves transportés" value={fmt(k.transport_students_active ?? d.transport.active_assignments)} />
            <MiniStat label="Affectations actives" value={fmt(d.transport.active_assignments)} />
          </div>
        </SectionCard>
      </div>

      {/* Row 6 — classroom occupancy + action items */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <SectionCard className="lg:col-span-7" title="Occupation des classes" sub={`Remplissage des ${load.length} classes les plus chargées`}
          right={<span className="num t-text-3 text-[12px]">moy. {avgFill}%</span>}>
          {load.length === 0 ? <p className="t-text-3 py-6 text-center text-[12px]">Aucune classe active.</p> : (
            <div className="space-y-2.5">
              {load.map((c) => {
                const pct = c.utilization_pct ?? 0;
                const col = pct >= 95 ? 'var(--rose)' : pct >= 75 ? 'var(--gold)' : 'var(--teal)';
                return (
                  <div key={c.id} className="flex items-center gap-3">
                    <span className="t-text-2 w-28 shrink-0 truncate text-[12px] font-medium">{c.name}</span>
                    <div className="flex-1"><Bar value={pct} color={col} height={8} /></div>
                    <span className="num t-text-3 w-20 shrink-0 text-right text-[11px]">{c.student_count}/{c.capacity} · {pct}%</span>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>

        <SectionCard className="lg:col-span-5" title="À traiter" sub="Points qui demandent votre attention">
          <div className="space-y-2">
            {actions.map(({ label, value, Icon, color }) => (
              <div key={label} className="t-hover flex items-center justify-between rounded-xl border t-border px-3 py-2.5">
                <span className="flex items-center gap-2.5">
                  <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: `color-mix(in srgb, ${color} 14%, transparent)` }}><Icon size={13} style={{ color }} /></span>
                  <span className="t-text-2 text-[12px] font-semibold">{label}</span>
                </span>
                <span className="num text-[14px] font-black" style={{ color: num(value) > 0 ? 'var(--text)' : 'var(--text-3)' }}>{fmt(num(value))}</span>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      {/* Row 7 — Le Conseiller */}
      <SectionCard
        title={<span className="flex items-center gap-2"><Sparkles size={16} style={{ color: 'var(--role)' }} /> Le Conseiller</span>}
        sub="Recommandations stratégiques générées par l’IA"
        right={<span className="rounded-lg px-2.5 py-1 text-[11px] font-bold" style={{ background: 'color-mix(in srgb, var(--teal) 12%, transparent)', color: 'var(--teal)' }}>Impact ouvert · {compactCur(recImpact)}</span>}
      >
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { label: 'Nouvelles', v: num(rec.new), color: 'var(--accent)' },
            { label: 'Vues', v: num(rec.viewed), color: 'var(--text-3)' },
            { label: 'Acceptées', v: num(rec.accepted), color: 'var(--gold)' },
            { label: 'Réalisées', v: num(rec.completed), color: 'var(--teal)' },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border t-border px-3 py-2.5 text-center">
              <p className="num text-[18px] font-black leading-none" style={{ color: s.color }}>{s.v}</p>
              <p className="t-text-3 mt-1 text-[10px] font-medium">{s.label}</p>
            </div>
          ))}
        </div>
        {latestRecs.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Sparkles size={26} className="t-text-3" />
            <p className="t-text-2 text-[12.5px]">Aucune recommandation pour l’instant.</p>
            <p className="t-text-3 flex items-center gap-1.5 text-[11px]"><Send size={11} /> Générez-les depuis la page « Le Conseiller ».</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
            {latestRecs.map((r) => {
              const cc = CAT_COLOR[r.category] ?? '#94a3b8';
              const impact = num(r.estimated_impact_mad);
              return (
                <div key={r.id} className="flex items-center gap-3 py-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-black text-white" style={{ background: cc }}>P{r.priority}</span>
                  <div className="min-w-0 flex-1">
                    <p className="t-text truncate text-[12.5px] font-semibold">{r.title}</p>
                    <p className="t-text-3 mt-0.5 text-[10.5px]">{REC_CAT_L[r.category] ?? r.category} · {REC_ST_L[r.status] ?? r.status}</p>
                  </div>
                  {impact > 0 && (
                    <span className="num inline-flex items-center gap-1 text-[12px] font-bold" style={{ color: 'var(--teal)' }}>
                      <TrendingUp size={12} />{compactCur(impact)}
                    </span>
                  )}
                  <ArrowRight size={14} className="t-text-3 shrink-0" />
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
