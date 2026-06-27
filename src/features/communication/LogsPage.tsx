import { useEffect, useState } from 'react';
import {
  GridTable, Pill, KpiCard, KpiGrid, Pagination,
  type Column, type FilterValues, type PillTone,
} from '../../components/ui';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { fetchCount } from '../../lib/api';
import { fmtDate } from '../finance/shared';
import {
  fetchLogs, DELIVERY_CHANNEL, DELIVERY_STATUS,
  type CommLog, type FilterParams,
} from './api';

const STATUS_TONE: Record<string, PillTone> = { PENDING: 'gold', SENT: 'navy', DELIVERED: 'teal', READ: 'teal', FAILED: 'rose' };
const CHAN_TONE: Record<string, PillTone> = { WHATSAPP: 'teal', EMAIL: 'navy', SMS: 'gold', PUSH: 'role', VOICE: 'slate' };
const L = (arr: { value: string; label: string }[]) => Object.fromEntries(arr.map((o) => [o.value, o.label]));
const CL = L(DELIVERY_CHANNEL), SL = L(DELIVERY_STATUS);
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export function LogsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [kpis, setKpis] = useState({ sent: 0, delivered: 0, failed: 0, pending: 0 });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<CommLog>(
    (p) => fetchLogs(p, params), [JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => {
    const p = '/communication-logs/';
    Promise.all([fetchCount(p, { status: 'SENT' }), fetchCount(p, { status: 'DELIVERED' }), fetchCount(p, { status: 'READ' }), fetchCount(p, { status: 'FAILED' }), fetchCount(p, { status: 'PENDING' })])
      .then(([sent, deliv, read, failed, pending]) => { const delivered = deliv + read; setKpis({ sent: sent + delivered, delivered, failed, pending }); }).catch(() => {});
  }, []);

  const columns: Column<CommLog>[] = [
    { key: 'recipient', header: 'Destinataire', width: '1.6fr', filter: { type: 'search', key: 'search', placeholder: 'Destinataire, objet…' }, render: (l) => (
      <span className="min-w-0">
        <span className="t-text block truncate text-[13px] font-medium">{l.recipient_user_full_name || l.recipient_phone || l.recipient_email || '—'}</span>
        {(l.recipient_phone || l.recipient_email) && <span className="t-text-3 block truncate text-[11px]">{l.recipient_phone || l.recipient_email}</span>}
      </span>
    ) },
    { key: 'channel', header: 'Canal', width: '0.9fr', filter: { type: 'select', key: 'channel', options: DELIVERY_CHANNEL }, render: (l) => <Pill tone={CHAN_TONE[l.channel] ?? 'slate'} dot>{CL[l.channel] ?? l.channel}</Pill> },
    { key: 'purpose', header: 'Objet', width: '1.4fr', render: (l) => <span className="t-text-2 truncate text-[12px]">{l.purpose || l.template_name || '—'}</span> },
    { key: 'related', header: 'Lié à', width: '1.3fr', render: (l) => <span className="t-text-3 truncate text-[12px]">{l.related_invoice_number ? `Facture ${l.related_invoice_number}` : l.related_ticket_title || '—'}</span> },
    { key: 'status', header: 'Statut', width: '0.9fr', sort: 'status', filter: { type: 'select', key: 'status', options: DELIVERY_STATUS }, render: (l) => <Pill tone={STATUS_TONE[l.status] ?? 'slate'} dot>{SL[l.status] ?? l.status}</Pill> },
    { key: 'sent', header: 'Envoyé le', width: '1.1fr', sort: 'sent_at', filter: { type: 'dateRange', keyFrom: 'sent_at_after', keyTo: 'sent_at_before', datetime: true }, render: (l) => <span className="num t-text-2 text-[12px]">{dtm(l.sent_at)}</span> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', render: (l) => <span className="num t-text-3 text-[12px]">{fmtDate(l.created_at)}</span> },
  ];

  return (
    <div data-route="comm-journal" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="pt-6 pb-6">
        <h1 className="t-text text-[24px] font-semibold">Journal d’envois</h1>
        <p className="t-text-2 mt-0.5 text-[13px]">L’historique des communications sortantes (WhatsApp, email, SMS, push).</p>
      </section>

      <KpiGrid>
        <KpiCard label="Envoyés" value={kpis.sent} tone="navy" />
        <KpiCard label="Délivrés / lus" value={kpis.delivered} tone="teal" />
        <KpiCard label="Échecs" value={kpis.failed} tone={kpis.failed > 0 ? 'rose' : 'role'} />
        <KpiCard label="En attente" value={kpis.pending} tone="gold" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} filters={filters} onFiltersChange={setFilters} minWidth={1120} emptyMessage={error ?? 'Aucun envoi enregistré.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />
    </div>
  );
}
