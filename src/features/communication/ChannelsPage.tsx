import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Eye, Pencil, Trash2, Send, Users, Hash, Megaphone, Lock, Globe, UserPlus, Shield, ChevronDown } from 'lucide-react';
import {
  GridTable, Pill, KpiCard, KpiGrid, AddButton, ConfirmDialog, Pagination, EntityForm, FormSelect, Toast,
  type Column, type FilterValues, type ToastType, type EntityRow, type PillTone,
} from '../../components/ui';
import { Avatar } from '../../components/icons';
import { usePaginatedList } from '../../lib/usePaginatedList';
import { ApiError, fetchCount } from '../../lib/api';
import { fmtDate, FormShell, IconBtn } from '../finance/shared';
import {
  fetchChannels, createChannel, updateChannel, deleteChannel,
  fetchMemberships, createMembership, deleteMembership, fetchChannelMessages, createChannelMessage, fetchUserOptions,
  CHANNEL_TYPE, CHANNEL_AUDIENCE, MEMBER_ROLE,
  type Channel, type Membership, type CommunityMessage, type Option, type FilterParams,
} from './api';

const TYPE_TONE: Record<string, PillTone> = { DIRECT: 'navy', GROUP: 'teal', ANNOUNCEMENT: 'gold' };
const L = (arr: { value: string; label: string }[]) => Object.fromEntries(arr.map((o) => [o.value, o.label]));
const TYL = L(CHANNEL_TYPE), AUL = L(CHANNEL_AUDIENCE), MRL = L(MEMBER_ROLE);
const dtm = (s?: string | null) => (s ? new Date(s).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');

export function ChannelsPage() {
  const [filters, setFilters] = useState<FilterValues>({});
  const [bump, setBump] = useState(0);
  const refresh = () => setBump((k) => k + 1);
  const [users, setUsers] = useState<(Option & { role: string })[]>([]);
  const [kpis, setKpis] = useState({ total: 0, announce: 0, privateC: 0, active: 0 });
  const [mode, setMode] = useState<'list' | 'create' | { edit: Channel }>('list');
  const [detail, setDetail] = useState<Channel | null>(null);
  const [confirm, setConfirm] = useState<Channel | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ type: ToastType; msg: string; key: number } | null>(null);
  const fire = (t: ToastType, m: string) => setToast({ type: t, msg: m, key: Date.now() });

  const params = filters as FilterParams;
  const { data, count, page, setPage, loading, error } = usePaginatedList<Channel>(
    (p) => fetchChannels(p, params), [bump, JSON.stringify(params)], { forbiddenMessage: 'Accès réservé à la direction.' });

  useEffect(() => { fetchUserOptions().then(setUsers).catch(() => {}); }, []);
  useEffect(() => {
    const p = '/community-channels/';
    Promise.all([fetchCount(p, {}), fetchCount(p, { channel_type: 'ANNOUNCEMENT' }), fetchCount(p, { is_private: 'true' }), fetchCount(p, { is_active: 'true' })])
      .then(([total, announce, privateC, active]) => setKpis({ total, announce, privateC, active })).catch(() => {});
  }, [bump]);

  const del = async () => {
    if (!confirm) return; setBusy(true);
    try { await deleteChannel(confirm.id); fire('success', 'Canal supprimé.'); setConfirm(null); setDetail(null); refresh(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Suppression impossible.'); }
    finally { setBusy(false); }
  };

  if (mode !== 'list') {
    const editing = typeof mode === 'object' ? mode.edit : null;
    const rows: EntityRow[] = [
      { kind: 'text', name: 'name', label: 'Nom du canal', placeholder: 'Annonces générales…', icon: Hash, required: true },
      [
        { kind: 'select', name: 'channel_type', label: 'Type', options: CHANNEL_TYPE, required: true },
        { kind: 'select', name: 'audience', label: 'Audience', options: CHANNEL_AUDIENCE, required: true },
      ],
      [
        { kind: 'select', name: 'is_private', label: 'Visibilité', options: [{ value: 'true', label: 'Privé' }, { value: 'false', label: 'Public' }] },
        { kind: 'select', name: 'allow_only_admin_posts', label: 'Publication', options: [{ value: 'false', label: 'Tous les membres' }, { value: 'true', label: 'Admins uniquement' }] },
      ],
      { kind: 'textarea', name: 'description', label: 'Description', placeholder: 'À quoi sert ce canal…', rows: 2 },
    ];
    return (
      <FormShell title={editing ? 'Modifier le canal' : 'Nouveau canal'} subtitle="Créer un espace de discussion ou d’annonces." onBack={() => setMode('list')} wide>
        <EntityForm
          rows={rows}
          initial={editing
            ? { name: editing.name, channel_type: editing.channel_type, audience: editing.audience, is_private: String(editing.is_private), allow_only_admin_posts: String(editing.allow_only_admin_posts), description: editing.description }
            : { channel_type: 'GROUP', audience: 'MIXED', is_private: 'true', allow_only_admin_posts: 'false' }}
          submitLabel={editing ? 'Enregistrer' : 'Créer le canal'} successMessage={editing ? 'Canal mis à jour.' : 'Canal créé.'}
          validate={(v) => { if (!v.name) return 'Saisissez un nom.'; return null; }}
          onCancel={() => setMode('list')} onSuccess={() => { setMode('list'); refresh(); }}
          onSubmit={async (v) => {
            const body = { name: String(v.name), channel_type: String(v.channel_type), audience: String(v.audience), description: String(v.description || ''), is_private: v.is_private === 'true', allow_only_admin_posts: v.allow_only_admin_posts === 'true' };
            if (editing) await updateChannel(editing.id, body); else await createChannel(body);
          }}
        />
      </FormShell>
    );
  }

  if (detail) return <ChannelRoom channel={detail} users={users} onBack={() => setDetail(null)} onEdit={(c) => setMode({ edit: c })} onDelete={(c) => setConfirm(c)} fire={fire}
    confirmSlot={<ConfirmDialog open={!!confirm} title="Supprimer le canal" message={`Supprimer « ${confirm?.name} » et tous ses messages ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />}
    toastSlot={toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>} />;

  const columns: Column<Channel>[] = [
    { key: 'name', header: 'Canal', width: '2fr', sort: 'name', filter: { type: 'search', key: 'search', placeholder: 'Nom du canal…' }, render: (c) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{ background: 'var(--panel)' }}>{c.channel_type === 'ANNOUNCEMENT' ? <Megaphone size={14} /> : <Hash size={14} />}</span>
        <span className="min-w-0">
          <span className="t-text block truncate text-[13px] font-medium">{c.name}</span>
          <span className="t-text-3 block truncate text-[11px]">{c.description || AUL[c.audience]}</span>
        </span>
      </span>
    ) },
    { key: 'type', header: 'Type', width: '1fr', filter: { type: 'select', key: 'channel_type', options: CHANNEL_TYPE }, render: (c) => <Pill tone={TYPE_TONE[c.channel_type] ?? 'slate'} dot>{TYL[c.channel_type] ?? c.channel_type}</Pill> },
    { key: 'aud', header: 'Audience', width: '1fr', filter: { type: 'select', key: 'audience', options: CHANNEL_AUDIENCE }, render: (c) => <span className="t-text-2 text-[12px]">{AUL[c.audience] ?? c.audience}</span> },
    { key: 'vis', header: 'Visibilité', width: '0.9fr', filter: { type: 'select', key: 'is_private', options: [{ value: 'true', label: 'Privé' }, { value: 'false', label: 'Public' }] }, render: (c) => <span className="t-text-2 inline-flex items-center gap-1 text-[12px]">{c.is_private ? <><Lock size={12} /> Privé</> : <><Globe size={12} /> Public</>}</span> },
    { key: 'state', header: 'État', width: '0.8fr', filter: { type: 'select', key: 'is_active', options: [{ value: 'true', label: 'Actif' }, { value: 'false', label: 'Archivé' }] }, render: (c) => <Pill tone={c.is_active ? 'teal' : 'slate'} dot>{c.is_active ? 'Actif' : 'Archivé'}</Pill> },
    { key: 'created', header: 'Créé le', width: '1fr', sort: 'created_at', filter: { type: 'dateRange', keyFrom: 'created_at_after', keyTo: 'created_at_before', datetime: true }, render: (c) => <span className="num t-text-3 text-[12px]">{fmtDate(c.created_at)}</span> },
    { key: 'actions', header: '', width: '116px', align: 'right', render: (c) => (
      <div className="flex items-center justify-end gap-1">
        <IconBtn title="Ouvrir" onClick={() => setDetail(c)}><Eye size={15} /></IconBtn>
        <IconBtn title="Modifier" onClick={() => setMode({ edit: c })}><Pencil size={14} /></IconBtn>
        <IconBtn title="Supprimer" tone="var(--rose)" onClick={() => setConfirm(c)}><Trash2 size={14} /></IconBtn>
      </div>
    ) },
  ];

  return (
    <div data-route="comm-channels" className="px-6 pb-16 lg:px-10" style={{ fontFamily: 'var(--font-sans)' }}>
      <section className="flex flex-wrap items-start justify-between gap-4 pt-6 pb-6">
        <div>
          <h1 className="t-text text-[24px] font-semibold">Canaux</h1>
          <p className="t-text-2 mt-0.5 text-[13px]">Les groupes de discussion et canaux d’annonces de l’établissement.</p>
        </div>
        <AddButton label="Nouveau canal" onClick={() => setMode('create')} />
      </section>

      <KpiGrid>
        <KpiCard label="Canaux" value={kpis.total} tone="navy" />
        <KpiCard label="Canaux d’annonces" value={kpis.announce} tone="gold" />
        <KpiCard label="Privés" value={kpis.privateC} tone="teal" />
        <KpiCard label="Actifs" value={kpis.active} tone="role" />
      </KpiGrid>

      <GridTable loading={loading} data={data} rowKey={(r) => r.id} columns={columns} onRowClick={(c) => setDetail(c)} filters={filters} onFiltersChange={setFilters} minWidth={1120} emptyMessage={error ?? 'Aucun canal.'} />
      <Pagination page={page} count={count} pageSize={15} onChange={setPage} />

      <ConfirmDialog open={!!confirm} title="Supprimer le canal" message={`Supprimer « ${confirm?.name} » ?`} tone="danger" confirmLabel="Supprimer" loading={busy} onConfirm={del} onCancel={() => setConfirm(null)} />
      {toast && <div className="fixed top-4 right-4 z-[200]"><Toast key={toast.key} type={toast.type} message={toast.msg} onClose={() => setToast(null)} /></div>}
    </div>
  );
}

/* ------------------------------ Channel room ------------------------------ */
function ChannelRoom({ channel, users, onBack, onEdit, onDelete, fire, confirmSlot, toastSlot }: {
  channel: Channel; users: (Option & { role: string })[]; onBack: () => void; onEdit: (c: Channel) => void; onDelete: (c: Channel) => void;
  fire: (t: ToastType, m: string) => void; confirmSlot: ReactNode; toastSlot: ReactNode;
}) {
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [members, setMembers] = useState<Membership[]>([]);
  const [loadingMsg, setLoadingMsg] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [addUser, setAddUser] = useState('');
  const [addRole, setAddRole] = useState('MEMBER');
  const [showMembers, setShowMembers] = useState(false);
  const [removeM, setRemoveM] = useState<Membership | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const loadMsg = () => { setLoadingMsg(true); fetchChannelMessages(channel.id).then((r) => setMessages(r.results)).catch(() => setMessages([])).finally(() => setLoadingMsg(false)); };
  const loadMem = () => { fetchMemberships(channel.id).then((r) => setMembers(r.results)).catch(() => setMembers([])); };
  useEffect(() => { loadMsg(); loadMem(); setShowMembers(false); }, [channel.id]);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const memberIds = new Set(members.map((m) => m.user));
  const send = async () => {
    const t = text.trim(); if (!t) return; setSending(true);
    try { await createChannelMessage(channel.id, t); setText(''); loadMsg(); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Envoi impossible (êtes-vous membre du canal ?).'); }
    finally { setSending(false); }
  };
  const add = async () => {
    if (!addUser) return;
    try { await createMembership(channel.id, Number(addUser), addRole); setAddUser(''); setAddRole('MEMBER'); loadMem(); fire('success', 'Membre ajouté.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Ajout impossible.'); }
  };
  const remove = async () => {
    if (!removeM) return;
    try { await deleteMembership(removeM.id); setRemoveM(null); loadMem(); fire('success', 'Membre retiré.'); }
    catch (e) { fire('error', e instanceof ApiError ? e.firstMessage : 'Retrait impossible.'); }
  };

  return (
    <FormShell title={channel.name} subtitle={`${TYL[channel.channel_type]} · ${AUL[channel.audience]} · ${channel.is_private ? 'Privé' : 'Public'}`} onBack={onBack} wide>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <Pill tone={TYPE_TONE[channel.channel_type] ?? 'slate'} dot>{TYL[channel.channel_type]}</Pill>
        <Pill tone="slate">{AUL[channel.audience]}</Pill>
        {channel.allow_only_admin_posts && <Pill tone="gold"><Shield size={11} /> Admins seuls</Pill>}
        <div className="flex-1" />
        <button type="button" onClick={() => setShowMembers((v) => !v)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={showMembers ? { color: 'var(--role)', borderColor: 'var(--role-accent)' } : undefined}><Users size={13} /> Membres ({members.length}) <ChevronDown size={14} className={`transition-transform ${showMembers ? 'rotate-180' : ''}`} /></button>
        <button type="button" onClick={() => onEdit(channel)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--role)' }}><Pencil size={13} /> Modifier</button>
        <button type="button" onClick={() => onDelete(channel)} className="t-hover ring-focus flex items-center gap-1.5 rounded-xl border t-border px-3 py-1.5 text-[12px] font-medium transition" style={{ color: 'var(--rose)' }}><Trash2 size={13} /> Supprimer</button>
      </div>

      {/* Members — collapsible card above the conversation */}
      {showMembers && (
        <div className="t-surface mb-4 rounded-2xl border t-border p-4">
          <div className="mb-3 flex flex-wrap items-end gap-2">
            <div className="t-text-2 flex items-center gap-1.5 text-[12.5px] font-medium"><Users size={14} /> Membres <span className="t-text-3">({members.length})</span></div>
            <div className="flex-1" />
            <div className="min-w-[200px]"><FormSelect size="sm" value={addUser} onChange={setAddUser} searchable placeholder="Ajouter un membre…"
              options={users.filter((u) => !memberIds.has(u.value)).map((u) => ({ value: String(u.value), label: u.label, note: u.role }))} /></div>
            <div className="min-w-[140px]"><FormSelect size="sm" value={addRole} onChange={setAddRole} options={MEMBER_ROLE} /></div>
            <button type="button" onClick={add} disabled={!addUser} className="ring-focus flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12px] font-medium text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}><UserPlus size={14} /> Ajouter</button>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {members.length === 0 ? <div className="t-text-3 py-3 text-[12px]">Aucun membre.</div>
              : members.map((m) => (
                <div key={m.id} className="t-hover flex items-center gap-2.5 rounded-xl border t-border px-2.5 py-1.5">
                  <Avatar name={m.user_full_name || 'Utilisateur'} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="t-text truncate text-[12.5px] font-medium">{m.user_full_name || `Utilisateur #${m.user}`}</div>
                    <div className="t-text-3 text-[11px]">{MRL[m.role] ?? m.role}{m.muted ? ' · muet' : ''}</div>
                  </div>
                  <IconBtn title="Retirer" tone="var(--rose)" onClick={() => setRemoveM(m)}><Trash2 size={13} /></IconBtn>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Conversation — full width */}
      <div className="t-surface flex min-h-[480px] flex-col rounded-2xl border t-border p-4">
        <div className="t-text-3 mb-3 text-[12px] font-medium">Messages</div>
        <div className="flex flex-1 flex-col gap-3.5">
          {loadingMsg ? <div className="t-text-3 py-6 text-center text-[12px]">Chargement…</div>
            : messages.length === 0 ? <div className="t-text-3 py-6 text-center text-[12px]">Aucun message. Lancez la discussion.</div>
              : messages.map((m) => (
                <div key={m.id} className="flex gap-2.5">
                  <Avatar name={m.sender_full_name || 'Utilisateur'} size={30} />
                  <div className="min-w-0">
                    <div className="t-text-3 mb-1 text-[11px]"><span className="t-text-2 font-medium">{m.sender_full_name || 'Utilisateur'}</span> · {dtm(m.created_at)}</div>
                    <div className="t-text-2 whitespace-pre-wrap text-[13px]">{m.message}</div>
                  </div>
                </div>
              ))}
          <div ref={endRef} />
        </div>
        <div className="mt-3 flex items-end gap-2 border-t t-border pt-3">
          <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }}
            rows={2} placeholder="Votre message… (Ctrl+Entrée)" className="t-surface ring-focus min-h-[44px] flex-1 resize-y rounded-xl border t-border px-3 py-2 text-[13px] t-text outline-none" />
          <button type="button" onClick={send} disabled={sending || !text.trim()} className="ring-focus flex h-[44px] items-center gap-1.5 rounded-xl px-4 text-[13px] font-medium text-white transition disabled:opacity-50" style={{ background: 'var(--role)' }}><Send size={15} /> {sending ? '…' : 'Envoyer'}</button>
        </div>
      </div>

      <ConfirmDialog open={!!removeM} title="Retirer le membre" message={`Retirer ${removeM?.user_full_name} du canal ?`} tone="danger" confirmLabel="Retirer" onConfirm={remove} onCancel={() => setRemoveM(null)} />
      {confirmSlot}
      {toastSlot}
    </FormShell>
  );
}
