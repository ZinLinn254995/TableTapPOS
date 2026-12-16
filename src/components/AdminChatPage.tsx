import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Download,
  Eraser,
  Flag,
  History,
  Info,
  LogOut,
  Mail,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Tag,
  UserCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  SUPPORT_CHAT_TAG_OPTIONS,
  type AdminUserSummary,
  type PlatformPlansConfig,
  type SupportChatHistoryEvent,
  type SupportChatMessage,
  type SupportChatPriority,
  type SupportChatRoomMeta,
  type SupportChatRoomSummary,
  type SupportChatStatus,
  type ThemeMode,
} from '../types';
import { t } from '../i18n';
import {
  adminUpdateUserSubscription,
  createEmptySupportChatMeta,
  filterActiveSupportMessages,
  getSupportChatRoomId,
  sendSupportChatHistoryEvent,
  sendSupportChatMessage,
} from '../services/firestoreService';
import { BottomSheet } from './BottomSheet';
import { SupportChatPanel } from './SupportChatPanel';
import { ThemeSelector } from './ThemeSelector';

interface AdminChatPageProps {
  user: User;
  isPrimaryViewer: boolean;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onBackToAdminDashboard: () => void;
  onSwitchToOwnerView: () => void;
  onSignOut: () => void;
  users: AdminUserSummary[];
  savedPlans: PlatformPlansConfig;
  chatRooms: SupportChatRoomSummary[];
  chatMessagesByRoom: Record<string, SupportChatMessage[]>;
  selectedCustomerUid: string | null;
  onSelectCustomerUid: (uid: string | null) => void;
  chatLastSeenByRoom: Record<string, number>;
  onMarkRoomSeen: (roomId: string, latestMs: number) => void;
  onManageUser: (targetUser: AdminUserSummary) => void;
  onRefreshUsers: () => Promise<void>;
}

type InboxFilter = 'all' | 'unread' | 'upgrades' | 'resolved' | 'archived';
type InboxSort = 'newest' | 'unread_first' | 'priority';

const STATUS_META: Record<
  SupportChatStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  open: {
    label: 'Open',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-700 dark:text-emerald-300',
  },
  pending_upgrade: {
    label: 'Upgrade',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  resolved: {
    label: 'Resolved',
    dotClass: 'bg-sky-500',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  archived: {
    label: 'Archived',
    dotClass: 'bg-[#7C808B]',
    textClass: 'text-[#646873] dark:text-[#9499A6]',
  },
};

const PRIORITY_RANK: Record<SupportChatPriority, number> = {
  urgent: 3,
  high: 2,
  normal: 1,
};

function formatRelativeChatTime(ms: number): string {
  if (!ms) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatEventDescription(ev: SupportChatHistoryEvent): string {
  switch (ev.eventType) {
    case 'status_change':
      return `marked thread as ${STATUS_META[ev.status || 'open'].label}`;
    case 'priority_change':
      return `set priority to ${(ev.priority || 'normal').toUpperCase()}`;
    case 'tag_toggle':
      return `toggled tag "${ev.tag || ''}"`;
    case 'claim_ticket':
      return ev.assignedAdminName
        ? `assigned ticket to ${ev.assignedAdminName}`
        : 'unassigned ticket';
    case 'delete_message':
      return 'removed a message from active chat';
    case 'restore_message':
      return 'restored a removed message';
    case 'clear_history':
      return 'cleared active chat history (archived)';
    case 'pin_message':
      return 'pinned a message';
    case 'unpin_message':
      return 'unpinned message';
    default:
      return 'updated chat';
  }
}

export function AdminChatPage({
  user,
  isPrimaryViewer,
  themeMode,
  onChangeTheme,
  onBackToAdminDashboard,
  onSwitchToOwnerView,
  onSignOut,
  users,
  savedPlans,
  chatRooms,
  chatMessagesByRoom,
  selectedCustomerUid,
  onSelectCustomerUid,
  chatLastSeenByRoom,
  onMarkRoomSeen,
  onManageUser,
  onRefreshUsers,
}: AdminChatPageProps) {
  const [inboxSearch, setInboxSearch] = useState('');
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [inboxSort, setInboxSort] = useState<InboxSort>('newest');
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [showArchivedHistory, setShowArchivedHistory] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const userByUid = useMemo(() => {
    const map = new Map<string, AdminUserSummary>();
    for (const u of users) {
      map.set(u.uid, u);
    }
    return map;
  }, [users]);

  const queueCounts = useMemo(() => {
    let unread = 0;
    let upgrades = 0;
    let resolved = 0;
    let archived = 0;
    let activeTotal = 0;

    for (const room of chatRooms) {
      const seenMs = chatLastSeenByRoom[room.roomId] || 0;
      const isUnread = room.lastSenderRole === 'owner' && room.lastMessageAtMs > seenMs;
      if (isUnread) unread += 1;
      if (room.meta.status === 'archived') {
        archived += 1;
      } else {
        activeTotal += 1;
        if (room.meta.status === 'resolved') resolved += 1;
        if (
          room.meta.status === 'pending_upgrade' ||
          room.meta.tags.includes('Pro Upgrade')
        ) {
          upgrades += 1;
        }
      }
    }
    return { unread, upgrades, resolved, archived, activeTotal };
  }, [chatRooms, chatLastSeenByRoom]);

  const filteredRooms = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();

    const list = chatRooms.filter((room) => {
      const seenMs = chatLastSeenByRoom[room.roomId] || 0;
      const isUnread = room.lastSenderRole === 'owner' && room.lastMessageAtMs > seenMs;

      if (inboxFilter === 'all' && room.meta.status === 'archived' && !q) return false;
      if (inboxFilter === 'unread' && !isUnread) return false;
      if (
        inboxFilter === 'upgrades' &&
        room.meta.status !== 'pending_upgrade' &&
        !room.meta.tags.includes('Pro Upgrade')
      ) {
        return false;
      }
      if (inboxFilter === 'resolved' && room.meta.status !== 'resolved') return false;
      if (
        inboxFilter === 'archived' &&
        room.meta.status !== 'archived' &&
        room.archivedMessageCount === 0
      ) {
        return false;
      }

      if (!q) return true;
      const u = userByUid.get(room.customerUid);
      const msgs = chatMessagesByRoom[room.roomId] || [];
      const matchesMeta =
        room.customerName.toLowerCase().includes(q) ||
        room.customerEmail.toLowerCase().includes(q) ||
        (u?.displayName || '').toLowerCase().includes(q) ||
        (u?.email || '').toLowerCase().includes(q) ||
        (u?.shops || []).some((s) => s.name.toLowerCase().includes(q)) ||
        room.meta.tags.some((tag) => tag.toLowerCase().includes(q));
      if (matchesMeta) return true;
      return msgs.some((m) => m.text.toLowerCase().includes(q));
    });

    list.sort((a, b) => {
      if (inboxSort === 'unread_first') {
        const aUnread =
          a.lastSenderRole === 'owner' && a.lastMessageAtMs > (chatLastSeenByRoom[a.roomId] || 0);
        const bUnread =
          b.lastSenderRole === 'owner' && b.lastMessageAtMs > (chatLastSeenByRoom[b.roomId] || 0);
        if (aUnread !== bUnread) return aUnread ? -1 : 1;
      } else if (inboxSort === 'priority') {
        const diff = PRIORITY_RANK[b.meta.priority] - PRIORITY_RANK[a.meta.priority];
        if (diff !== 0) return diff;
      }
      return b.lastMessageAtMs - a.lastMessageAtMs;
    });

    return list;
  }, [chatRooms, chatLastSeenByRoom, inboxFilter, inboxSearch, inboxSort, userByUid, chatMessagesByRoom]);

  const roomCustomerUids = useMemo(
    () => new Set(chatRooms.map((r) => r.customerUid)),
    [chatRooms]
  );

  const usersWithoutChat = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roomCustomerUids.has(u.uid) || u.uid === user.uid) return false;
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.shops.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  }, [users, roomCustomerUids, user.uid, inboxSearch]);

  const activeRoomId = selectedCustomerUid
    ? getSupportChatRoomId(selectedCustomerUid)
    : null;
  const selectedRoom = selectedCustomerUid
    ? chatRooms.find((r) => r.customerUid === selectedCustomerUid) || null
    : null;
  const selectedUser = selectedCustomerUid
    ? userByUid.get(selectedCustomerUid) || null
    : null;
  const selectedMessages = activeRoomId ? chatMessagesByRoom[activeRoomId] || [] : [];
  const selectedMeta: SupportChatRoomMeta =
    selectedRoom?.meta || createEmptySupportChatMeta();

  const activeCustomerName =
    selectedUser?.displayName && selectedUser.displayName !== 'Pending Google Sign-In'
      ? selectedUser.displayName
      : selectedRoom?.customerName || 'Shop Owner';
  const activeCustomerEmail =
    selectedUser?.email || selectedRoom?.customerEmail || '';

  useEffect(() => {
    setConfirmClearOpen(false);
    setInChatSearchQuery('');
    setActionError(null);
    setActionNotice(null);
  }, [selectedCustomerUid]);

  useEffect(() => {
    if (!selectedCustomerUid || !activeRoomId) return;
    const msgs = chatMessagesByRoom[activeRoomId] || [];
    const latestMs = msgs[msgs.length - 1]?.createdAtMs || 0;
    if (latestMs) {
      onMarkRoomSeen(activeRoomId, latestMs);
    }
  }, [selectedCustomerUid, activeRoomId, chatMessagesByRoom, onMarkRoomSeen]);

  const activeThreadStats = useMemo(() => {
    const activeMsgs = filterActiveSupportMessages(selectedMessages, selectedMeta);
    const archivedCount = Math.max(0, selectedMessages.length - activeMsgs.length);
    const customerCount = selectedMessages.filter((m) => m.senderRole === 'owner').length;
    const adminCount = selectedMessages.filter((m) => m.senderRole === 'admin').length;
    return {
      totalCount: selectedMessages.length,
      activeCount: activeMsgs.length,
      archivedCount,
      customerCount,
      adminCount,
    };
  }, [selectedMessages, selectedMeta]);

  async function runHistoryEvent(
    busyKey: string,
    payload: Omit<
      Parameters<typeof sendSupportChatHistoryEvent>[0],
      'customerUid' | 'customerName' | 'customerEmail' | 'actorUser'
    >,
    successMsg?: string
  ) {
    if (!selectedCustomerUid || actionBusy) return;
    setActionBusy(busyKey);
    setActionError(null);
    try {
      await sendSupportChatHistoryEvent({
        customerUid: selectedCustomerUid,
        customerName: activeCustomerName,
        customerEmail: activeCustomerEmail,
        actorUser: user,
        ...payload,
      });
      if (successMsg) {
        setActionNotice(successMsg);
        window.setTimeout(() => setActionNotice(null), 2500);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionBusy(null);
    }
  }

  async function handleQuickProUpgrade(days: number) {
    if (!selectedUser || actionBusy) return;
    setActionBusy(`upgrade-${days}`);
    setActionError(null);
    try {
      const base =
        selectedUser.expiresAtMs && selectedUser.expiresAtMs > Date.now()
          ? selectedUser.expiresAtMs
          : Date.now();
      const nextExpiresMs = base + days * 24 * 60 * 60 * 1000;
      await adminUpdateUserSubscription(
        {
          uid: selectedUser.uid,
          email: selectedUser.email,
          displayName: selectedUser.displayName,
          plan: 'pro',
          status: selectedUser.status,
          expiresAtMs: nextExpiresMs,
          adminNote:
            selectedUser.adminNote || `Pro Plan activated via Support Chat (+${days}d)`,
          createdAtMs: selectedUser.createdAtMs,
        },
        user
      );
      await onRefreshUsers();
      setActionNotice(`Upgraded ${activeCustomerName} to ${savedPlans.pro.name} (+${days} days).`);
      window.setTimeout(() => setActionNotice(null), 3500);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update plan');
    } finally {
      setActionBusy(null);
    }
  }

  function handleExportTranscript() {
    if (!selectedCustomerUid) return;
    const lines: string[] = [
      `SARPWE ADMIN SUPPORT CHAT TRANSCRIPT`,
      `====================================`,
      `Customer Name : ${activeCustomerName}`,
      `Customer Email: ${activeCustomerEmail || 'N/A'}`,
      `Customer UID  : ${selectedCustomerUid}`,
      `Current Plan  : ${selectedUser?.effectivePlan === 'pro' ? savedPlans.pro.name : savedPlans.free.name}`,
      `Ticket Status : ${STATUS_META[selectedMeta.status].label}`,
      `Priority      : ${selectedMeta.priority.toUpperCase()}`,
      `Tags          : ${selectedMeta.tags.length > 0 ? selectedMeta.tags.join(', ') : 'None'}`,
      `Assigned Admin: ${selectedMeta.assignedAdminName || 'Unassigned'}`,
      `Exported At   : ${new Date().toLocaleString()}`,
      `Total Messages: ${selectedMessages.length} (Active: ${activeThreadStats.activeCount}, Archived/Deleted: ${activeThreadStats.archivedCount})`,
      ``,
      `--- CONVERSATION HISTORY ---`,
    ];

    if (selectedMessages.length === 0) {
      lines.push('(No messages recorded)');
    } else {
      for (const m of selectedMessages) {
        const ts = new Date(m.createdAtMs).toLocaleString();
        const roleTag =
          m.senderRole === 'admin'
            ? m.isPrimaryAdmin
              ? 'PRIMARY ADMIN'
              : 'ADMIN'
            : 'CUSTOMER';
        const isCleared =
          selectedMeta.clearedBeforeMs > 0 && m.createdAtMs <= selectedMeta.clearedBeforeMs;
        const deleted = selectedMeta.deletedMessages[m.id];
        const markers = [
          isCleared ? 'ARCHIVED' : '',
          deleted ? `DELETED by ${deleted.deletedByName}` : '',
          selectedMeta.pinnedMessageId === m.id ? 'PINNED' : '',
        ]
          .filter(Boolean)
          .join(', ');
        lines.push(
          `[${ts}] ${m.senderName} (${roleTag}${m.senderEmail ? ` · ${m.senderEmail}` : ''})${
            markers ? ` [${markers}]` : ''
          }:`
        );
        if (m.replyToSnippet) {
          lines.push(`  > Reply to ${m.replyToSender || 'message'}: "${m.replyToSnippet}"`);
        }
        lines.push(`  ${m.text}`);
        lines.push('');
      }
    }

    if (selectedMeta.eventLog.length > 0) {
      lines.push(`--- AUDIT & HISTORY LOG ---`);
      for (const ev of selectedMeta.eventLog) {
        lines.push(
          `[${new Date(ev.createdAtMs).toLocaleString()}] ${ev.actorName} ${formatEventDescription(ev)}`
        );
      }
    }

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (activeCustomerName || 'chat').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `support-chat-${safeName}-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderInspectorContent() {
    if (!selectedCustomerUid) return null;
    const isClaimedByMe = selectedMeta.assignedAdminUid === user.uid;

    return (
      <div className="p-4 space-y-5 overflow-y-auto overscroll-contain flex-1">
        {/* Customer & Plan Summary */}
        <section className="space-y-3">
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                Customer Profile
              </p>
              <h4 className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate mt-0.5">
                {activeCustomerName}
              </h4>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5 mt-0.5 truncate">
                <Mail className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="truncate">{activeCustomerEmail || selectedCustomerUid}</span>
              </p>
            </div>
            {selectedUser && (
              <span
                className={`px-2 py-0.5 rounded-md font-mono text-[10px] font-bold uppercase shrink-0 ${
                  selectedUser.effectivePlan === 'pro'
                    ? 'bg-amber-500 text-[#0B0D11]'
                    : 'bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6]'
                }`}
              >
                {selectedUser.effectivePlan === 'pro'
                  ? savedPlans.pro.badgeText
                  : savedPlans.free.badgeText}
              </span>
            )}
          </div>

          {selectedUser && (
            <div className="p-3 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#646873] dark:text-[#9499A6] font-medium">Status</span>
                <span
                  className={`font-bold ${
                    selectedUser.status === 'suspended'
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {selectedUser.status === 'suspended' ? 'Suspended' : 'Active'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#646873] dark:text-[#9499A6] font-medium">Pro Validity</span>
                <span className="font-mono font-semibold text-[#141720] dark:text-[#F5F3EE]">
                  {selectedUser.plan === 'pro'
                    ? selectedUser.expiresAtMs
                      ? new Date(selectedUser.expiresAtMs).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                        })
                      : 'Lifetime'
                    : 'Free Tier'}
                </span>
              </div>

              {/* Instant Pro Plan Quick Actions right inside Chat */}
              <div className="pt-2 border-t border-[#E5E3DC] dark:border-white/[0.08] space-y-1.5">
                <p className="text-[11px] font-bold text-[#4A4E59] dark:text-[#C8CCD6] flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>Quick Pro Activation</span>
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { days: 30, label: '+30d' },
                    { days: 90, label: '+90d' },
                    { days: 365, label: '+1yr' },
                  ].map((opt) => (
                    <button
                      key={opt.days}
                      type="button"
                      disabled={Boolean(actionBusy)}
                      onClick={() => void handleQuickProUpgrade(opt.days)}
                      className="h-8 text-[11px] font-bold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500 text-[#141720] dark:text-[#F5F3EE] rounded-lg cursor-pointer transition-colors disabled:opacity-50"
                    >
                      {actionBusy === `upgrade-${opt.days}` ? '...' : opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => onManageUser(selectedUser)}
                  className="w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl cursor-pointer transition-colors"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Full Plan & Note Editor</span>
                </button>
              </div>
            </div>
          )}

          {/* Owned Shops */}
          {selectedUser && selectedUser.shops.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                Owned Shops ({selectedUser.shops.length})
              </p>
              <div className="space-y-1.5">
                {selectedUser.shops.map((shop) => (
                  <div
                    key={shop.id}
                    className="px-3 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                          {shop.name}
                        </p>
                        <p className="text-[10px] text-[#646873] dark:text-[#9499A6] truncate">
                          {shop.cuisine}
                          {shop.city ? ` · ${shop.city}` : ''}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-bold shrink-0 ${
                        shop.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#7C808B]'
                      }`}
                    >
                      {shop.isActive ? 'Live' : 'Paused'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Admin Assignment & Tags */}
        <section className="pt-4 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
              Ticket Ownership & Tags
            </p>
            <button
              type="button"
              disabled={Boolean(actionBusy)}
              onClick={() =>
                void runHistoryEvent(
                  'claim',
                  {
                    eventType: 'claim_ticket',
                    assignedAdminUid: isClaimedByMe ? null : user.uid,
                    assignedAdminName: isClaimedByMe
                      ? null
                      : user.displayName || user.email || 'Admin',
                  },
                  isClaimedByMe ? 'Ticket unassigned' : 'Ticket assigned to you'
                )
              }
              className={`h-7 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                isClaimedByMe
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500'
              }`}
            >
              <UserCheck className="w-3 h-3" />
              <span>{isClaimedByMe ? 'Claimed by You' : 'Claim Ticket'}</span>
            </button>
          </div>

          {selectedMeta.assignedAdminName && !isClaimedByMe && (
            <p className="text-xs text-[#646873] dark:text-[#9499A6]">
              Currently handled by{' '}
              <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                {selectedMeta.assignedAdminName}
              </span>
            </p>
          )}

          <div className="flex flex-wrap gap-1.5">
            {SUPPORT_CHAT_TAG_OPTIONS.map((tagName) => {
              const active = selectedMeta.tags.includes(tagName);
              return (
                <button
                  key={tagName}
                  type="button"
                  disabled={Boolean(actionBusy)}
                  onClick={() =>
                    void runHistoryEvent(`tag-${tagName}`, {
                      eventType: 'tag_toggle',
                      tag: tagName,
                    })
                  }
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  <Tag className="w-3 h-3" />
                  <span>{tagName}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Chat History Statistics & Audit Log */}
        <section className="pt-4 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6] flex items-center gap-1.5">
              <History className="w-3.5 h-3.5" />
              <span>Chat History Manager</span>
            </p>
            <button
              type="button"
              onClick={handleExportTranscript}
              className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Export .txt</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                Active Messages
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {activeThreadStats.activeCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                Archived / Removed
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {activeThreadStats.archivedCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                Customer Sent
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {activeThreadStats.customerCount}
              </p>
            </div>
            <div className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29]">
              <p className="text-[10px] font-semibold text-[#646873] dark:text-[#9499A6]">
                Admin Replies
              </p>
              <p className="font-mono text-base font-extrabold tabular-nums mt-0.5">
                {activeThreadStats.adminCount}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
              History Timeline ({selectedMeta.eventLog.length})
            </p>
            {selectedMeta.eventLog.length === 0 ? (
              <p className="text-[11px] text-[#7C808B] dark:text-[#7A808E] py-1">
                No status changes, clears, or moderation actions recorded yet.
              </p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {selectedMeta.eventLog.slice(0, 20).map((ev) => (
                  <div
                    key={ev.id}
                    className="text-[11px] leading-snug text-[#4A4E59] dark:text-[#C8CCD6] border-b border-[#EFECE6] dark:border-white/[0.05] pb-1.5 last:border-b-0"
                  >
                    <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                      {ev.actorName}
                    </span>{' '}
                    <span>{formatEventDescription(ev)}</span>
                    <span className="block text-[10px] text-[#7C808B] dark:text-[#7A808E] mt-0.5">
                      {formatRelativeChatTime(ev.createdAtMs)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col overflow-hidden">
      {/* Dedicated Top Header */}
      <header className="shrink-0 bg-white dark:bg-[#13161D] border-b border-[#E5E3DC] dark:border-white/[0.08] px-3.5 sm:px-5 pt-safe">
        <div className="h-14 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToAdminDashboard}
              className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-bold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span className="hidden sm:inline">Admin Console</span>
              <span className="sm:hidden">Back</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Support Chat &amp; History Desk
                </h1>
              </div>
              <p className="hidden md:flex items-center gap-2 text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                <span>{queueCounts.activeTotal} active threads</span>
                <span aria-hidden="true">·</span>
                <span>{queueCounts.unread} awaiting reply</span>
                <span aria-hidden="true">·</span>
                <span>{queueCounts.upgrades} Pro upgrades</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {selectedCustomerUid && (
              <>
                <button
                  type="button"
                  onClick={() => setInspectorOpen((v) => !v)}
                  className="hidden xl:inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl cursor-pointer transition-colors"
                >
                  {inspectorOpen ? (
                    <PanelRightClose className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  ) : (
                    <PanelRightOpen className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  )}
                  <span>{inspectorOpen ? 'Hide Inspector' : 'History & Info'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileInspectorOpen(true)}
                  className="xl:hidden h-9 inline-flex items-center gap-1.5 px-2.5 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl cursor-pointer"
                >
                  <Info className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="hidden sm:inline">Info &amp; History</span>
                </button>
              </>
            )}

            <ThemeSelector
              themeMode={themeMode}
              onChangeTheme={onChangeTheme}
              variant="compact"
            />
            <button
              type="button"
              onClick={onSwitchToOwnerView}
              className="hidden sm:inline-flex h-9 items-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer"
            >
              <Store className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Owner View</span>
            </button>
            <button
              type="button"
              aria-label={t.signOut}
              onClick={onSignOut}
              className="w-9 h-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-[#646873] dark:text-[#9499A6] hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center cursor-pointer transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Dedicated 3-Pane Workspace */}
      <div
        className={`flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[330px_minmax(0,1fr)] ${
          selectedCustomerUid && inspectorOpen
            ? 'xl:grid-cols-[330px_minmax(0,1fr)_330px]'
            : 'xl:grid-cols-[330px_minmax(0,1fr)]'
        }`}
      >
        {/* Left Pane: Shared Inbox + Queue Filters + New Chat */}
        <aside
          className={`bg-white dark:bg-[#13161D] border-r border-[#E5E3DC] dark:border-white/[0.08] flex flex-col min-h-0 ${
            selectedCustomerUid ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] space-y-2.5 shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={inboxSearch}
                onChange={(e) => setInboxSearch(e.target.value)}
                placeholder="Search customer, Gmail, or chat history..."
                className="w-full h-10 pl-9 pr-3 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500"
              />
            </div>

            {/* Interactive Queue Filter Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {(
                [
                  { id: 'all', label: `Active (${queueCounts.activeTotal})` },
                  { id: 'unread', label: `Unread (${queueCounts.unread})` },
                  { id: 'upgrades', label: `Upgrades (${queueCounts.upgrades})` },
                  { id: 'resolved', label: `Resolved (${queueCounts.resolved})` },
                  { id: 'archived', label: `Archived (${queueCounts.archived})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setInboxFilter(tab.id)}
                  className={`h-8 px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    inboxFilter === tab.id
                      ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-[#646873] dark:text-[#9499A6]">
                Sort conversations
              </span>
              <select
                value={inboxSort}
                onChange={(e) => setInboxSort(e.target.value as InboxSort)}
                aria-label="Sort conversations"
                className="h-7 px-2 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] focus:outline-none focus:border-amber-500"
              >
                <option value="newest">Newest activity</option>
                <option value="unread_first">Unread first</option>
                <option value="priority">Highest priority</option>
              </select>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
            {filteredRooms.length === 0 && usersWithoutChat.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#646873] dark:text-[#9499A6] space-y-1">
                <p className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                  No conversations match this filter
                </p>
                <p>
                  Try switching queue tabs or clearing your search query.
                </p>
              </div>
            ) : (
              <>
                {filteredRooms.map((room) => {
                  const linkedUser = userByUid.get(room.customerUid);
                  const displayName =
                    linkedUser?.displayName &&
                    linkedUser.displayName !== 'Pending Google Sign-In'
                      ? linkedUser.displayName
                      : room.customerName;
                  const displayEmail = linkedUser?.email || room.customerEmail;
                  const isSelected = selectedCustomerUid === room.customerUid;
                  const seenMs = chatLastSeenByRoom[room.roomId] || 0;
                  const hasUnread =
                    room.lastSenderRole === 'owner' && room.lastMessageAtMs > seenMs;
                  const isPro = linkedUser?.effectivePlan === 'pro';
                  const statusCfg = STATUS_META[room.meta.status];

                  return (
                    <button
                      key={room.roomId}
                      type="button"
                      onClick={() => onSelectCustomerUid(room.customerUid)}
                      className={`w-full p-3.5 text-left transition-colors cursor-pointer space-y-1.5 ${
                        isSelected
                          ? 'bg-amber-500/12'
                          : 'hover:bg-[#F5F4F0]/80 dark:hover:bg-[#1B1F29]/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {hasUnread && (
                            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          )}
                          <p className="text-xs font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate">
                            {displayName}
                          </p>
                        </div>
                        <span className="text-[10px] font-medium text-[#7C808B] dark:text-[#7A808E] shrink-0">
                          {formatRelativeChatTime(room.lastMessageAtMs)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                        <span className={`font-bold ${statusCfg.textClass}`}>
                          {statusCfg.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-mono font-bold ${
                            isPro
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#646873] dark:text-[#9499A6]'
                          }`}
                        >
                          {isPro ? savedPlans.pro.badgeText : savedPlans.free.badgeText}
                        </span>
                        {displayEmail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{displayEmail}</span>
                          </>
                        )}
                      </div>

                      <p className="text-xs text-[#4A4E59] dark:text-[#C8CCD6] truncate">
                        {room.lastSenderRole === 'admin' && (
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300 mr-1">
                            {room.lastSenderName}:
                          </span>
                        )}
                        {room.lastMessageText ||
                          (room.archivedMessageCount > 0
                            ? `${room.archivedMessageCount} archived message(s)`
                            : 'No messages yet')}
                      </p>

                      <div className="flex items-center justify-between gap-2 text-[10px] text-[#7C808B] dark:text-[#7A808E]">
                        <span className="truncate">
                          {room.meta.assignedAdminName
                            ? `Owner: ${room.meta.assignedAdminName}`
                            : room.adminParticipants.length > 0
                              ? `Admins: ${room.adminParticipants.map((a) => a.name).join(', ')}`
                              : 'Unassigned'}
                        </span>
                        <span className="font-mono shrink-0">
                          {room.totalMessageCount} msgs
                        </span>
                      </div>
                    </button>
                  );
                })}

                {usersWithoutChat.length > 0 && inboxFilter === 'all' && (
                  <div className="p-3.5 bg-[#F5F4F0]/60 dark:bg-[#1B1F29]/40 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                      Start New Conversation ({usersWithoutChat.length})
                    </p>
                    <div className="space-y-1.5">
                      {usersWithoutChat.slice(0, 10).map((u) => (
                        <button
                          key={u.uid}
                          type="button"
                          onClick={() => onSelectCustomerUid(u.uid)}
                          className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                              {u.displayName}
                            </p>
                            <p className="text-[10px] text-[#646873] dark:text-[#9499A6] truncate">
                              {u.email || 'Gmail pending'}
                            </p>
                          </div>
                          <MessageSquare className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </aside>

        {/* Center Pane: Full-Height Multi-Admin Conversation & History Toolbar */}
        <main
          className={`flex flex-col min-h-0 bg-white dark:bg-[#13161D] ${
            selectedCustomerUid ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {selectedCustomerUid ? (
            <>
              {/* Active Thread Header & Ticket Lifecycle Controls */}
              <div className="px-3.5 sm:px-5 py-3 border-b border-[#EFECE6] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectCustomerUid(null)}
                    className="lg:hidden w-9 h-9 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Back to inbox"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {activeCustomerName}
                      </h2>
                      {selectedUser && (
                        <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400 shrink-0">
                          {selectedUser.effectivePlan === 'pro'
                            ? savedPlans.pro.badgeText
                            : savedPlans.free.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                      {activeCustomerEmail || `UID: ${selectedCustomerUid}`}
                      {selectedUser && selectedUser.shops.length > 0
                        ? ` · ${selectedUser.shops.map((s) => s.name).join(', ')}`
                        : ''}
                    </p>
                  </div>
                </div>

                {/* Status, Priority, & Plan Shortcut */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="flex items-center p-0.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]">
                    {(
                      [
                        { id: 'open', label: 'Open', icon: Clock },
                        { id: 'pending_upgrade', label: 'Upgrade', icon: Crown },
                        { id: 'resolved', label: 'Resolved', icon: CheckCircle2 },
                        { id: 'archived', label: 'Archive', icon: Archive },
                      ] as const
                    ).map((st) => {
                      const active = selectedMeta.status === st.id;
                      const Icon = st.icon;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          disabled={Boolean(actionBusy)}
                          onClick={() =>
                            void runHistoryEvent('status', {
                              eventType: 'status_change',
                              status: st.id,
                            })
                          }
                          className={`h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                              : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                          }`}
                        >
                          <Icon className="w-3 h-3 shrink-0" />
                          <span className="hidden sm:inline">{st.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08]">
                    <Flag
                      className={`w-3.5 h-3.5 shrink-0 ${
                        selectedMeta.priority === 'urgent'
                          ? 'text-rose-500'
                          : selectedMeta.priority === 'high'
                            ? 'text-amber-500'
                            : 'text-[#646873]'
                      }`}
                    />
                    <select
                      value={selectedMeta.priority}
                      disabled={Boolean(actionBusy)}
                      onChange={(e) =>
                        void runHistoryEvent('priority', {
                          eventType: 'priority_change',
                          priority: e.target.value as SupportChatPriority,
                        })
                      }
                      aria-label="Ticket priority"
                      className="text-xs font-bold bg-transparent text-[#141720] dark:text-[#F5F3EE] focus:outline-none cursor-pointer"
                    >
                      <option value="normal" className="bg-white dark:bg-[#13161D]">
                        Normal
                      </option>
                      <option value="high" className="bg-white dark:bg-[#13161D]">
                        High
                      </option>
                      <option value="urgent" className="bg-white dark:bg-[#13161D]">
                        Urgent
                      </option>
                    </select>
                  </div>

                  {selectedUser && (
                    <button
                      type="button"
                      onClick={() => onManageUser(selectedUser)}
                      className="h-9 px-3 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 rounded-xl cursor-pointer whitespace-nowrap"
                    >
                      Manage Plan
                    </button>
                  )}
                </div>
              </div>

              {/* Chat History Management Toolbar */}
              <div className="px-3.5 sm:px-5 py-2 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#FAF9F6] dark:bg-[#0B0D11]/40 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchOpen((v) => !v);
                      if (inChatSearchOpen) setInChatSearchQuery('');
                    }}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                      inChatSearchOpen
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] border-transparent'
                        : 'bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45'
                    }`}
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Find in History</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowArchivedHistory((v) => !v)}
                    className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                      showArchivedHistory
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40'
                        : 'bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>
                      {showArchivedHistory
                        ? `Showing Full History (${activeThreadStats.totalCount})`
                        : `Archived History (${activeThreadStats.archivedCount})`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportTranscript}
                    disabled={selectedMessages.length === 0}
                    className="h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Export Transcript</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {confirmClearOpen ? (
                    <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/30 rounded-lg px-2 py-1">
                      <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                        Clear active chat?
                      </span>
                      <button
                        type="button"
                        disabled={Boolean(actionBusy)}
                        onClick={() => {
                          setConfirmClearOpen(false);
                          void runHistoryEvent(
                            'clear',
                            {
                              eventType: 'clear_history',
                              clearedBeforeMs: Date.now(),
                            },
                            'Active chat cleared. Past messages remain safely archived for Admins.'
                          );
                        }}
                        className="px-2 py-0.5 rounded bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearOpen(false)}
                        className="px-1.5 py-0.5 text-[11px] font-semibold text-[#646873] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={activeThreadStats.activeCount === 0 || Boolean(actionBusy)}
                      onClick={() => setConfirmClearOpen(true)}
                      className="h-8 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 bg-white dark:bg-[#13161D] text-rose-700 dark:text-rose-300 border border-[#E5E3DC] dark:border-white/[0.08] hover:border-rose-500/45 disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>
              </div>

              {inChatSearchOpen && (
                <div className="px-3.5 sm:px-5 py-2 border-b border-[#EFECE6] dark:border-white/[0.06] bg-white dark:bg-[#13161D] flex items-center gap-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#7C808B] shrink-0" />
                  <input
                    type="search"
                    autoFocus
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    placeholder="Filter messages in this thread by keyword or Admin name..."
                    className="flex-1 text-xs bg-transparent text-[#141720] dark:text-[#F5F3EE] focus:outline-none"
                  />
                  {inChatSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setInChatSearchQuery('')}
                      aria-label="Clear search"
                      className="p-1 text-[#7C808B] hover:text-[#141720] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {(actionNotice || actionError) && (
                <div
                  className={`px-4 py-2 text-xs font-semibold border-b shrink-0 ${
                    actionError
                      ? 'bg-rose-500/10 border-rose-500/25 text-rose-700 dark:text-rose-300'
                      : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {actionError || actionNotice}
                </div>
              )}

              <SupportChatPanel
                currentUser={user}
                viewerRole="admin"
                isPrimaryAdmin={isPrimaryViewer}
                customerName={activeCustomerName}
                customerEmail={activeCustomerEmail}
                messages={selectedMessages}
                roomMeta={selectedMeta}
                showArchivedHistory={showArchivedHistory}
                searchQuery={inChatSearchQuery}
                proPlanName={savedPlans.pro.name}
                proPlanMonthlyMmk={savedPlans.pro.monthlyPriceMmk}
                onSendMessage={async (text, reply) => {
                  await sendSupportChatMessage({
                    customerUid: selectedCustomerUid,
                    customerName: activeCustomerName,
                    customerEmail: activeCustomerEmail,
                    senderUser: user,
                    senderRole: 'admin',
                    isPrimaryAdmin: isPrimaryViewer,
                    text,
                    ...(reply || {}),
                  });
                }}
                onPinMessage={(messageId) =>
                  runHistoryEvent(`pin-${messageId}`, {
                    eventType: 'pin_message',
                    targetMessageId: messageId,
                  })
                }
                onUnpinMessage={() =>
                  runHistoryEvent('unpin', {
                    eventType: 'unpin_message',
                  })
                }
                onDeleteMessage={(messageId) =>
                  runHistoryEvent(`del-${messageId}`, {
                    eventType: 'delete_message',
                    targetMessageId: messageId,
                  })
                }
                onRestoreMessage={(messageId) =>
                  runHistoryEvent(`res-${messageId}`, {
                    eventType: 'restore_message',
                    targetMessageId: messageId,
                  })
                }
              />
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <MessageSquare className="w-7 h-7" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h2 className="font-display text-lg font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                  Dedicated Multi-Admin Support &amp; History Desk
                </h2>
                <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] leading-relaxed">
                  Select a customer conversation on the left to chat, collaborate with other Admins, inspect archived chat history, export transcripts, or upgrade accounts to Pro Plan instantly.
                </p>
              </div>
            </div>
          )}
        </main>

        {/* Right Pane (xl Desktop): Customer Context, Quick Pro Upgrade & History Manager */}
        {selectedCustomerUid && inspectorOpen && (
          <aside className="hidden xl:flex flex-col min-h-0 bg-white dark:bg-[#13161D] border-l border-[#E5E3DC] dark:border-white/[0.08]">
            <div className="px-4 py-3 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Context &amp; History</span>
              </span>
            </div>
            {renderInspectorContent()}
          </aside>
        )}
      </div>

      {/* Mobile / Tablet Inspector Drawer Sheet */}
      <BottomSheet
        open={mobileInspectorOpen && Boolean(selectedCustomerUid)}
        onClose={() => setMobileInspectorOpen(false)}
        desktopVariant="drawer"
        maxWidthClass="sm:max-w-md"
        handleStyle="bar"
        ariaLabel="Customer Context & Chat History"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-4 py-3 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <span className="text-sm font-extrabold text-[#141720] dark:text-[#F5F3EE]">
            Customer Context &amp; History
          </span>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setMobileInspectorOpen(false)}
            className="w-8 h-8 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        {renderInspectorContent()}
      </BottomSheet>
    </div>
  );
}
