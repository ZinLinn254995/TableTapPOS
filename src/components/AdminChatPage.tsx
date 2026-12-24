import { useEffect, useMemo, useRef, useState } from 'react';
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
  Image as ImageIcon,
  MessageSquare,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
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
import {
  createEmptySupportChatMeta,
  deleteSupportChatThreadPermanently,
  filterActiveSupportMessages,
  getSupportChatRoomId,
  sendSupportChatHistoryEvent,
  sendSupportChatMessage,
} from '../services/firestoreService';
import { CustomSelect } from './CustomSelect';
import { formatPaymentDetailsMessage } from './PaymentChannelBadges';
import { SupportChatPanel } from './SupportChatPanel';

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
  onClearRoomSeen?: (roomId: string) => void;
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
  themeMode: _themeMode,
  onChangeTheme: _onChangeTheme,
  onBackToAdminDashboard,
  onSwitchToOwnerView: _onSwitchToOwnerView,
  onSignOut: _onSignOut,
  users,
  savedPlans,
  chatRooms,
  chatMessagesByRoom,
  selectedCustomerUid,
  onSelectCustomerUid,
  chatLastSeenByRoom,
  onMarkRoomSeen,
  onClearRoomSeen,
  onManageUser,
  onRefreshUsers: _onRefreshUsers,
}: AdminChatPageProps) {
  const [inboxSearch, setInboxSearch] = useState('');
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('all');
  const [inboxSort, setInboxSort] = useState<InboxSort>('newest');
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatSearchQuery, setInChatSearchQuery] = useState('');
  const [chatToolsOpen, setChatToolsOpen] = useState(false);
  const [showArchivedHistory, setShowArchivedHistory] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeleteChatOpen, setConfirmDeleteChatOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [inboxNotice, setInboxNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const workspaceScrollRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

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
      if (room.customerUid === user.uid) continue;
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
  }, [chatRooms, chatLastSeenByRoom, user.uid]);

  const filteredRooms = useMemo(() => {
    const q = inboxSearch.trim().toLowerCase();

    const list = chatRooms.filter((room) => {
      if (room.customerUid === user.uid) return false;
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
      return msgs.some(
        (m) =>
          m.text.toLowerCase().includes(q) ||
          (Boolean(m.imageDataUrl) && 'photo image screenshot receipt'.includes(q))
      );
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
  }, [chatRooms, chatLastSeenByRoom, inboxFilter, inboxSearch, inboxSort, userByUid, chatMessagesByRoom, user.uid]);

  const safeSelectedCustomerUid =
    selectedCustomerUid && selectedCustomerUid !== user.uid ? selectedCustomerUid : null;

  const activeRoomId = safeSelectedCustomerUid
    ? getSupportChatRoomId(safeSelectedCustomerUid)
    : null;
  const selectedRoom = safeSelectedCustomerUid
    ? chatRooms.find((r) => r.customerUid === safeSelectedCustomerUid) || null
    : null;
  const selectedUser = safeSelectedCustomerUid
    ? userByUid.get(safeSelectedCustomerUid) || null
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
    setConfirmDeleteChatOpen(false);
    setInChatSearchQuery('');
    setInChatSearchOpen(false);
    setChatToolsOpen(false);
    setActionError(null);
    setActionNotice(null);
  }, [safeSelectedCustomerUid]);

  useEffect(() => {
    if (!safeSelectedCustomerUid || !activeRoomId) return;
    const msgs = chatMessagesByRoom[activeRoomId] || [];
    const latestMs = msgs[msgs.length - 1]?.createdAtMs || 0;
    if (latestMs) {
      onMarkRoomSeen(activeRoomId, latestMs);
    }
  }, [safeSelectedCustomerUid, activeRoomId, chatMessagesByRoom, onMarkRoomSeen]);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const vv = window.visualViewport;
    let rafId = 0;
    const timers: number[] = [];

    const syncViewport = () => {
      if (shell.offsetParent === null) return;
      if (window.scrollY !== 0 || document.documentElement.scrollTop !== 0) {
        window.scrollTo(0, 0);
      }
      if (shell.scrollTop !== 0) {
        shell.scrollTop = 0;
      }
      if (mainRef.current && mainRef.current.scrollTop !== 0) {
        mainRef.current.scrollTop = 0;
      }
      if (!vv || Math.abs(vv.scale - 1) >= 0.05) {
        document.documentElement.style.removeProperty('--vvh');
        document.documentElement.style.removeProperty('--vv-offset');
        shell.removeAttribute('data-vv-shifted');
        return;
      }
      const isKeyboardResized = vv.height < window.innerHeight - 40;
      const offsetTop = Math.max(0, Math.round(vv.offsetTop));
      if (isKeyboardResized || offsetTop > 1) {
        document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
        if (offsetTop > 1) {
          document.documentElement.style.setProperty('--vv-offset', `${offsetTop}px`);
          shell.setAttribute('data-vv-shifted', 'true');
        } else {
          document.documentElement.style.removeProperty('--vv-offset');
          shell.removeAttribute('data-vv-shifted');
        }
      } else {
        document.documentElement.style.removeProperty('--vvh');
        document.documentElement.style.removeProperty('--vv-offset');
        shell.removeAttribute('data-vv-shifted');
      }
    };

    const scheduleSync = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(syncViewport);
    };

    const onFocusIn = () => {
      scheduleSync();
      timers.push(window.setTimeout(syncViewport, 120));
      timers.push(window.setTimeout(syncViewport, 300));
    };

    syncViewport();
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('scroll', scheduleSync, { passive: true });
    window.addEventListener('focusin', onFocusIn);
    return () => {
      cancelAnimationFrame(rafId);
      timers.forEach((id) => window.clearTimeout(id));
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('scroll', scheduleSync);
      window.removeEventListener('focusin', onFocusIn);
      document.documentElement.style.removeProperty('--vvh');
      document.documentElement.style.removeProperty('--vv-offset');
      shell.removeAttribute('data-vv-shifted');
    };
  }, []);

  useEffect(() => {
    const scroller = workspaceScrollRef.current;
    const header = headerRef.current;
    if (!scroller) return;
    if (scroller.scrollTop !== 0) {
      scroller.scrollTop = 0;
    }
    if (header) {
      header.style.transform = '';
    }
  }, [safeSelectedCustomerUid]);

  useEffect(() => {
    const scroller = workspaceScrollRef.current;
    const header = headerRef.current;
    if (!scroller || !header) return;

    const updateHeaderPush = () => {
      if (safeSelectedCustomerUid) {
        header.style.transform = '';
        return;
      }
      const filterBar = scroller.querySelector<HTMLElement>('[data-sticky-inbox-controls="true"]');
      if (!filterBar) {
        header.style.transform = '';
        return;
      }
      const headerHeight = header.offsetHeight;
      if (headerHeight <= 0) {
        header.style.transform = '';
        return;
      }
      const scrollerTop = scroller.getBoundingClientRect().top;
      const filterTop = filterBar.getBoundingClientRect().top;
      const overlap = scrollerTop + headerHeight - filterTop;
      const push = Math.min(headerHeight, Math.max(0, Math.round(overlap)));
      header.style.transform = push > 0 ? `translate3d(0, -${push}px, 0)` : '';
    };

    updateHeaderPush();
    scroller.addEventListener('scroll', updateHeaderPush, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHeaderPush) : null;
    ro?.observe(scroller);
    if (scroller.lastElementChild) {
      ro?.observe(scroller.lastElementChild);
    }
    window.addEventListener('resize', updateHeaderPush);

    return () => {
      scroller.removeEventListener('scroll', updateHeaderPush);
      ro?.disconnect();
      window.removeEventListener('resize', updateHeaderPush);
      header.style.transform = '';
    };
  }, [safeSelectedCustomerUid]);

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
    if (!safeSelectedCustomerUid || actionBusy) return;
    setActionBusy(busyKey);
    setActionError(null);
    try {
      await sendSupportChatHistoryEvent({
        customerUid: safeSelectedCustomerUid,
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

  async function handlePermanentDeleteChat() {
    if (!safeSelectedCustomerUid || actionBusy) return;
    const targetName = activeCustomerName;
    const targetRoomId = activeRoomId;
    setActionBusy('delete_chat');
    setActionError(null);
    try {
      await deleteSupportChatThreadPermanently(safeSelectedCustomerUid);
      if (targetRoomId) {
        onClearRoomSeen?.(targetRoomId);
      }
      setConfirmDeleteChatOpen(false);
      setConfirmClearOpen(false);
      setChatToolsOpen(false);
      setShowArchivedHistory(false);
      onSelectCustomerUid(null);
      setInboxNotice(`Permanently deleted chat and all stored data for ${targetName}.`);
      window.setTimeout(() => setInboxNotice(null), 3500);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to permanently delete chat.');
    } finally {
      setActionBusy(null);
    }
  }

  function handleExportTranscript() {
    if (!safeSelectedCustomerUid) return;
    const lines: string[] = [
      `SARPWE ADMIN SUPPORT CHAT TRANSCRIPT`,
      `====================================`,
      `Customer Name : ${activeCustomerName}`,
      `Customer Email: ${activeCustomerEmail || 'N/A'}`,
      `Customer UID  : ${safeSelectedCustomerUid}`,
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
        if (m.imageDataUrl) {
          lines.push(`  [Image / Payment Screenshot Attached]`);
        }
        if (m.text) {
          lines.push(`  ${m.text}`);
        }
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

  return (
    <div
      ref={shellRef}
      className="app-shell-viewport overflow-clip bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col"
    >
      {/* Scroll Container on mobile/tablet inbox; clipped 2-pane split on desktop or active chat */}
      <div
        ref={workspaceScrollRef}
        className={`flex-1 min-h-0 flex flex-col ${
          safeSelectedCustomerUid
            ? 'overflow-clip'
            : 'max-lg:overflow-y-auto max-lg:overscroll-contain lg:overflow-clip'
        }`}
      >
        {/* Dedicated Top Header (hidden on mobile when a conversation is open to maximize chat space) */}
        <header
          ref={headerRef}
          className={`sticky top-0 z-10 shrink-0 bg-white dark:bg-[#13161D] border-b border-[#E5E3DC] dark:border-white/[0.08] px-3.5 sm:px-5 pt-safe will-change-transform ${
            safeSelectedCustomerUid ? 'hidden lg:block' : 'block'
          }`}
        >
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
                <h1 className="font-display text-sm sm:text-base font-extrabold tracking-tight truncate">
                  Support Chat
                </h1>
                <p className="hidden md:flex items-center gap-2 text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                  <span>{queueCounts.activeTotal} active threads</span>
                  <span aria-hidden="true">·</span>
                  <span>{queueCounts.unread} awaiting reply</span>
                  <span aria-hidden="true">·</span>
                  <span>{queueCounts.upgrades} Pro upgrades</span>
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Dedicated 2-Pane Workspace */}
        <div
          className={`grid grid-cols-1 lg:flex-1 lg:min-h-0 lg:overflow-clip lg:grid-rows-[minmax(0,1fr)] lg:grid-cols-[330px_minmax(0,1fr)] ${
            safeSelectedCustomerUid ? 'flex-1 min-h-0 overflow-clip grid-rows-[minmax(0,1fr)]' : ''
          }`}
        >
          {/* Left Pane: Shared Inbox + Queue Filters + New Chat */}
          <aside
            className={`bg-white dark:bg-[#13161D] border-r border-[#E5E3DC] dark:border-white/[0.08] flex flex-col lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain ${
              safeSelectedCustomerUid ? 'hidden lg:flex' : 'flex'
            }`}
          >
            <div
              data-sticky-inbox-controls="true"
              className="sticky top-0 z-20 shrink-0 bg-white/95 dark:bg-[#13161D]/95 backdrop-blur-xl p-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] space-y-2.5"
            >
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={inboxSearch}
                  onChange={(e) => setInboxSearch(e.target.value)}
                  placeholder="Search customer, Gmail, or chat history..."
                  aria-label="Search customer, Gmail, or chat history"
                  className="w-full h-9 pl-9 pr-8 text-xs bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
                />
                {inboxSearch && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setInboxSearch('')}
                    className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#232836] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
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

            <div className="flex-1 max-lg:min-h-[calc(var(--vvh,100dvh)-9rem)] divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
            {inboxNotice && (
              <div className="px-3.5 py-2.5 bg-emerald-500/10 border-b border-emerald-500/20 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {inboxNotice}
              </div>
            )}
            {filteredRooms.length === 0 ? (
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
                  const isSelected = safeSelectedCustomerUid === room.customerUid;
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
                        {room.lastMessageHasImage && (
                          <ImageIcon className="w-3 h-3 text-amber-600 dark:text-amber-400 inline-block mr-1 -mt-0.5 shrink-0" />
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
              </>
            )}
          </div>
        </aside>

        {/* Center Pane: Full-Height Multi-Admin Conversation & History Toolbar */}
        <main
          ref={mainRef}
          className={`flex flex-col flex-1 min-h-0 overflow-clip bg-white dark:bg-[#13161D] ${
            safeSelectedCustomerUid ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {safeSelectedCustomerUid ? (
            <>
              {/* Clean Single-Row Conversation Header */}
              <div className="h-14 px-3 sm:px-5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between gap-2.5 shrink-0 pt-safe">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onSelectCustomerUid(null)}
                    className="lg:hidden w-9 h-9 rounded-full hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    aria-label="Back to inbox"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h2 className="text-sm sm:text-base font-extrabold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {activeCustomerName}
                      </h2>
                      {selectedUser && (
                        <span
                          className={`font-mono text-[10px] font-bold uppercase shrink-0 ${
                            selectedUser.effectivePlan === 'pro'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-[#7C808B] dark:text-[#9499A6]'
                          }`}
                        >
                          · {selectedUser.effectivePlan === 'pro'
                            ? savedPlans.pro.badgeText
                            : savedPlans.free.badgeText}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                      {STATUS_META[selectedMeta.status].label}
                      {selectedMeta.priority !== 'normal'
                        ? ` · ${selectedMeta.priority.toUpperCase()}`
                        : ''}
                      {activeCustomerEmail ? ` · ${activeCustomerEmail}` : ''}
                    </p>
                  </div>
                </div>

                {/* Compact Single-Line Action Icons */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setInChatSearchOpen((v) => !v);
                      if (inChatSearchOpen) setInChatSearchQuery('');
                    }}
                    aria-label="Search in chat"
                    title="Search in chat"
                    className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      inChatSearchOpen
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                        : 'text-[#4A4E59] dark:text-[#C8CCD6] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                    }`}
                  >
                    <Search className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setChatToolsOpen((v) => !v)}
                    aria-label="Ticket & history controls"
                    title="Ticket & history controls"
                    className={`relative w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                      chatToolsOpen
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                        : 'text-[#4A4E59] dark:text-[#C8CCD6] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                    {(showArchivedHistory || selectedMeta.status !== 'open') && !chatToolsOpen && (
                      <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-500" />
                    )}
                  </button>
                </div>
              </div>

              {/* On-Demand Ticket & History Controls Drawer (collapsed by default) */}
              {chatToolsOpen && (
                <div className="px-3 sm:px-5 py-1.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#FAF9F6] dark:bg-[#0B0D11]/40 space-y-1.5 shrink-0">
                  {/* Row 1: Compact Ticket Status Bar + Priority + Manage Plan */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <div className="grid grid-cols-4 sm:inline-grid p-0.5 rounded-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] gap-0.5">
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
                            className={`h-7 px-1.5 sm:px-2.5 rounded-md text-[11px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                                : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                            }`}
                          >
                            <Icon className="w-3 h-3 shrink-0" />
                            <span>{st.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <CustomSelect
                        ariaLabel="Ticket priority"
                        size="compact"
                        value={selectedMeta.priority}
                        disabled={Boolean(actionBusy)}
                        surface="card"
                        wrapperClassName="flex-1 sm:flex-initial"
                        triggerClassName="w-full sm:w-auto"
                        leading={
                          <Flag
                            className={`w-3 h-3 shrink-0 ${
                              selectedMeta.priority === 'urgent'
                                ? 'text-rose-500'
                                : selectedMeta.priority === 'high'
                                  ? 'text-amber-500'
                                  : 'text-[#646873] dark:text-[#9499A6]'
                            }`}
                          />
                        }
                        onChange={(nextPriority) =>
                          void runHistoryEvent('priority', {
                            eventType: 'priority_change',
                            priority: nextPriority as SupportChatPriority,
                          })
                        }
                        options={[
                          { value: 'normal', label: 'Normal', sublabel: 'Standard queue' },
                          { value: 'high', label: 'High', sublabel: 'Follow up soon' },
                          { value: 'urgent', label: 'Urgent', sublabel: 'Immediate action' },
                        ]}
                      />

                      {selectedUser && (
                        <button
                          type="button"
                          onClick={() => onManageUser(selectedUser)}
                          className="h-8 px-2.5 sm:px-3 text-[11px] sm:text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 flex-1 sm:flex-initial"
                        >
                          <Crown className="w-3.5 h-3.5 shrink-0" />
                          <span>Manage Plan</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Row 2: Single-line Utility Row (no awkward multi-line wrap on mobile) */}
                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-[#E5E3DC]/60 dark:border-white/[0.06]">
                    {confirmClearOpen ? (
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] truncate">
                          Archive &amp; hide old messages?
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmClearOpen(false)}
                            className="h-7 px-2 rounded-lg text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(actionBusy)}
                            onClick={() => {
                              setConfirmClearOpen(false);
                              setChatToolsOpen(false);
                              void runHistoryEvent(
                                'clear',
                                {
                                  eventType: 'clear_history',
                                  clearedBeforeMs: Date.now(),
                                },
                                'Active chat cleared. Past messages remain safely archived for Admins.'
                              );
                            }}
                            className="h-7 px-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            Confirm Hide
                          </button>
                        </div>
                      </div>
                    ) : confirmDeleteChatOpen ? (
                      <div className="flex items-center justify-between gap-2 w-full px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30">
                        <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-200 truncate">
                          Erase chat &amp; screenshots forever?
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={actionBusy === 'delete_chat'}
                            onClick={() => setConfirmDeleteChatOpen(false)}
                            className="h-7 px-2 rounded-md text-[11px] font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] cursor-pointer whitespace-nowrap"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(actionBusy)}
                            onClick={() => void handlePermanentDeleteChat()}
                            className="h-7 px-2.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                          >
                            {actionBusy === 'delete_chat' ? 'Deleting...' : 'Delete Forever'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1 min-w-0">
                          <button
                            type="button"
                            onClick={() => setShowArchivedHistory((v) => !v)}
                            className={`h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 border cursor-pointer transition-colors whitespace-nowrap ${
                              showArchivedHistory
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/40'
                                : 'bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45'
                            }`}
                          >
                            <History className="w-3 h-3 shrink-0" />
                            <span className="tabular-nums">
                              {showArchivedHistory
                                ? `Full (${activeThreadStats.totalCount})`
                                : `Archived (${activeThreadStats.archivedCount})`}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={handleExportTranscript}
                            disabled={selectedMessages.length === 0}
                            className="h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 disabled:opacity-45 cursor-pointer transition-colors whitespace-nowrap"
                          >
                            <Download className="w-3 h-3 shrink-0" />
                            <span>Export</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={activeThreadStats.activeCount === 0 || Boolean(actionBusy)}
                            onClick={() => {
                              setConfirmDeleteChatOpen(false);
                              setConfirmClearOpen(true);
                            }}
                            title="Hide old messages into archive"
                            className="h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 bg-white dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 disabled:opacity-45 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                          >
                            <Eraser className="w-3 h-3 shrink-0" />
                            <span className="hidden sm:inline">Hide Old</span>
                            <span className="sm:hidden">Hide</span>
                          </button>

                          <button
                            type="button"
                            disabled={Boolean(actionBusy)}
                            onClick={() => {
                              setConfirmClearOpen(false);
                              setConfirmDeleteChatOpen(true);
                            }}
                            title="Permanently delete entire chat"
                            className="h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 bg-white dark:bg-[#13161D] text-rose-700 dark:text-rose-300 border border-rose-500/35 hover:bg-rose-500/10 disabled:opacity-45 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3 h-3 shrink-0" />
                            <span className="hidden sm:inline">Delete Chat</span>
                            <span className="sm:hidden">Delete</span>
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {showArchivedHistory && !chatToolsOpen && (
                <div className="px-3.5 sm:px-5 py-1.5 border-b border-amber-500/20 bg-amber-500/10 flex items-center justify-between gap-2 text-[11px] shrink-0">
                  <span className="font-semibold text-amber-800 dark:text-amber-200">
                    Showing archived messages ({activeThreadStats.archivedCount})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowArchivedHistory(false)}
                    className="font-bold text-amber-800 dark:text-amber-200 hover:underline cursor-pointer"
                  >
                    Hide
                  </button>
                </div>
              )}

              {inChatSearchOpen && (
                <div className="px-3.5 sm:px-5 py-2 border-b border-[#EFECE6] dark:border-white/[0.06] bg-white dark:bg-[#13161D] flex items-center gap-2 shrink-0">
                  <Search className="w-3.5 h-3.5 text-[#7C808B] shrink-0" />
                  <input
                    type="text"
                    autoFocus
                    value={inChatSearchQuery}
                    onChange={(e) => setInChatSearchQuery(e.target.value)}
                    placeholder="Filter messages in this thread by keyword or Admin name..."
                    aria-label="Filter messages in this thread"
                    className="flex-1 text-xs bg-transparent text-[#141720] dark:text-[#F5F3EE] focus:outline-none"
                  />
                  {inChatSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setInChatSearchQuery('')}
                      aria-label="Clear search"
                      className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer transition-colors"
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

              {/* Admin 1-Tap Payment Quick Replies */}
              <div className="px-3.5 sm:px-5 py-1.5 border-b border-[#EFECE6] dark:border-white/[0.06] bg-[#FAF9F6] dark:bg-[#0F1218] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C808B] shrink-0 mr-1">
                  Quick Reply:
                </span>
                {[
                  {
                    id: 'send_payment_info',
                    label: 'Send Payment Info',
                    buildText: () => formatPaymentDetailsMessage(savedPlans),
                    successNotice: 'Sent KBZPay / Wave Money payment instructions.',
                  },
                  {
                    id: 'payment_verified',
                    label: 'Payment Verified — Pro Active',
                    buildText: () =>
                      `Thank you! We verified your payment and activated ${savedPlans.pro.name} on your account. Please refresh your dashboard if needed, and let us know anytime if you need help.`,
                    successNotice: 'Sent Pro activation confirmation.',
                  },
                  {
                    id: 'request_clearer_slip',
                    label: 'Request Clearer Slip',
                    buildText: () =>
                      'Could you please re-send a clearer payment screenshot showing: (1) Amount, (2) Date & Time, and (3) Transaction ID? We will verify and upgrade your Pro Plan right away.',
                    successNotice: 'Sent clearer slip request.',
                  },
                ].map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    disabled={
                      Boolean(actionBusy) ||
                      !safeSelectedCustomerUid ||
                      safeSelectedCustomerUid === user.uid
                    }
                    onClick={async () => {
                      if (!safeSelectedCustomerUid || safeSelectedCustomerUid === user.uid) return;
                      setActionBusy(tpl.id);
                      setActionError(null);
                      setActionNotice(null);
                      try {
                        await sendSupportChatMessage({
                          customerUid: safeSelectedCustomerUid,
                          customerName: activeCustomerName,
                          customerEmail: activeCustomerEmail,
                          senderUser: user,
                          senderRole: 'admin',
                          isPrimaryAdmin: isPrimaryViewer,
                          text: tpl.buildText(),
                        });
                        setActionNotice(tpl.successNotice);
                        window.setTimeout(() => setActionNotice(null), 3000);
                      } catch (err) {
                        setActionError(
                          err instanceof Error ? err.message : 'Could not send quick reply'
                        );
                      } finally {
                        setActionBusy(null);
                      }
                    }}
                    className="h-7 px-2.5 rounded-lg border border-[#E5E3DC] dark:border-white/[0.1] bg-white dark:bg-[#161A22] hover:border-amber-500/55 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 cursor-pointer transition-colors"
                  >
                    <Send className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{actionBusy === tpl.id ? 'Sending...' : tpl.label}</span>
                  </button>
                ))}
              </div>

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
                onSendMessage={async (text, reply, image) => {
                  if (!safeSelectedCustomerUid || safeSelectedCustomerUid === user.uid) {
                    throw new Error('You cannot send support messages to your own account.');
                  }
                  await sendSupportChatMessage({
                    customerUid: safeSelectedCustomerUid,
                    customerName: activeCustomerName,
                    customerEmail: activeCustomerEmail,
                    senderUser: user,
                    senderRole: 'admin',
                    isPrimaryAdmin: isPrimaryViewer,
                    text,
                    image,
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
        </div>
      </div>
    </div>
  );
}
