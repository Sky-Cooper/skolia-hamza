import { useEffect, useState } from 'react';
import { Loader2, Percent, Shield, HeartPulse, Landmark, Wallet, AlertTriangle, Info } from 'lucide-react';
import { Panel, EntityForm, type EntityRow } from '../../components/ui';
import { useAuth } from '../../store/uiStore';
import { ApiError } from '../../lib/api';
import { fetchTaxConfig, saveTaxConfig, type TaxConfig } from './api';

export function TaxConfigPage() {
  const { user } = useAuth();
  const schoolId = user?.school?.id ?? null;
  const [config, setConfig] = useState<TaxConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!schoolId) { setLoading(false); setError('Aucune école associée à votre compte.'); return; }
    let active = true;
    setLoading(true);
    fetchTaxConfig(schoolId)
      .then((c) => { if (active) setConfig(c); })
      .catch((e) => { if (active) setError(e instanceof ApiError ? e.firstMessage : 'Impossible de charger la configuration.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [schoolId]);

  const rows: EntityRow[] = [
    { kind: 'info', name: '_tva', render: () => <SectionTitle icon={<Percent size={14} />} title="TVA & taxes" /> },
    [
      { kind: 'number', name: 'tva_rate', label: 'Taux de TVA (%)', placeholder: '20', icon: Percent },
      { kind: 'select', name: 'is_tva_exempt', label: 'Exonéré de TVA', options: [{ value: 'false', label: 'Non' }, { value: 'true', label: 'Oui' }] },
    ],
    { kind: 'number', name: 'professional_tax_annual', label: 'Taxe professionnelle annuelle (MAD)', placeholder: '0', icon: Landmark },
    { kind: 'info', name: '_cnss', render: () => <SectionTitle icon={<Shield size={14} />} title="CNSS" /> },
    [
      { kind: 'number', name: 'cnss_employee_rate', label: 'Taux salarié (%)', placeholder: '4.48', icon: Shield },
      { kind: 'number', name: 'cnss_employer_rate', label: 'Taux employeur (%)', placeholder: '20.48', icon: Shield },
    ],
    { kind: 'number', name: 'cnss_salary_ceiling', label: 'Plafond CNSS (MAD)', placeholder: '6000', icon: Wallet },
    { kind: 'info', name: '_amo', render: () => <SectionTitle icon={<HeartPulse size={14} />} title="AMO" /> },
    [
      { kind: 'number', name: 'amo_employee_rate', label: 'Taux salarié (%)', placeholder: '2.26', icon: HeartPulse },
      { kind: 'number', name: 'amo_employer_rate', label: 'Taux employeur (%)', placeholder: '2.26', icon: HeartPulse },
    ],
  ];

  return (
    <div data-route="finance-tax-config" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Configuration fiscale</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">Les taux CNSS, AMO et TVA de votre établissement — utilisés pour la paie et les dépenses.</p>
      </section>

      {loading ? (
        <Panel className="mx-auto flex max-w-2xl items-center justify-center py-20"><Loader2 size={22} className="t-text-3 animate-spin" /></Panel>
      ) : error ? (
        <Panel className="mx-auto flex max-w-2xl flex-col items-center gap-2 py-16"><AlertTriangle size={22} className="t-text-3" /><p className="t-text-2 text-[13px]">{error}</p></Panel>
      ) : config ? (
        <Panel className="mx-auto max-w-2xl">
          <div className="mb-4 flex items-start gap-2 rounded-xl border t-border px-3.5 py-2.5" style={{ background: 'var(--panel)' }}>
            <Info size={15} className="mt-0.5 shrink-0" style={{ color: 'var(--role)' }} />
            <p className="t-text-2 text-[12px]">Ces taux pré-remplissent automatiquement la TVA des dépenses et les cotisations de la paie.</p>
          </div>
          <EntityForm
            rows={rows}
            initial={{
              tva_rate: config.tva_rate, is_tva_exempt: String(config.is_tva_exempt), professional_tax_annual: config.professional_tax_annual,
              cnss_employee_rate: config.cnss_employee_rate, cnss_employer_rate: config.cnss_employer_rate, cnss_salary_ceiling: config.cnss_salary_ceiling,
              amo_employee_rate: config.amo_employee_rate, amo_employer_rate: config.amo_employer_rate,
            }}
            submitLabel="Enregistrer la configuration"
            successMessage="Configuration fiscale enregistrée."
            onCancel={() => { /* settings page — no navigation away */ }}
            onSubmit={async (v) => {
              if (!schoolId) return;
              const saved = await saveTaxConfig(schoolId, {
                tva_rate: String(v.tva_rate || '0'), is_tva_exempt: v.is_tva_exempt === 'true', professional_tax_annual: String(v.professional_tax_annual || '0'),
                cnss_employee_rate: String(v.cnss_employee_rate || '0'), cnss_employer_rate: String(v.cnss_employer_rate || '0'), cnss_salary_ceiling: String(v.cnss_salary_ceiling || '0'),
                amo_employee_rate: String(v.amo_employee_rate || '0'), amo_employer_rate: String(v.amo_employer_rate || '0'),
              });
              setConfig(saved);
            }}
          />
        </Panel>
      ) : null}
    </div>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ color: 'var(--role)', background: 'color-mix(in srgb, var(--role) 12%, transparent)' }}>{icon}</span>
      <span className="t-text-3 text-[10.5px] font-semibold uppercase tracking-[0.13em]">{title}</span>
    </div>
  );
}
