import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  History,
  MessageSquare,
  Pin,
  PinOff,
  Reply,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  SupportChatMessage,
  SupportChatRoomMeta,
  SupportChatSenderRole,
} from '../types';

export interface SupportChatReplyRef {
  replyToId: string;
  replyToSnippet: string;
  replyToSender: string;
}

interface SupportChatPanelProps {
  currentUser: User;
  viewerRole: SupportChatSenderRole;
  isPrimaryAdmin: boolean;
  customerName: string;
  customerEmail: string;
  messages: SupportChatMessage[];
  onSendMessage: (text: string, reply?: SupportChatReplyRef) => Promise<void>;
  initialDraft?: string | null;
  proPlanMonthlyMmk?: number;
  proPlanName?: string;
  roomMeta?: SupportChatRoomMeta;
  showArchivedHistory?: boolean;
  searchQuery?: string;
  onPinMessage?: (messageId: string) => Promise<void>;
  onUnpinMessage?: () => Promise<void>;
  onDeleteMessage?: (messageId: string) => Promise<void>;
  onRestoreMessage?: (messageId: string) => Promise<void>;
}

const ADMIN_BADGE_COLORS = [
  'bg-emerald-600 text-white',
  'bg-indigo-600 text-white',
  'bg-amber-600 text-white',
  'bg-sky-600 text-white',
  'bg-rose-600 text-white',
];

function getAdminAvatarClass(uid: string): string {
  let sum = 0;
  for (let i = 0; i < uid.length; i += 1) {
    sum += uid.charCodeAt(i);
  }
  return ADMIN_BADGE_COLORS[sum % ADMIN_BADGE_COLORS.length];
}

function formatMessageTime(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatMessageDay(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const today = new Date();
  if (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  ) {
    return 'Today';
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function SupportChatPanel({
  currentUser,
  viewerRole,
  isPrimaryAdmin,
  customerName,
  messages,
  onSendMessage,
  initialDraft,
  proPlanMonthlyMmk,
  proPlanName = 'Pro Plan',
  roomMeta,
  showArchivedHistory = false,
  searchQuery = '',
  onPinMessage,
  onUnpinMessage,
  onDeleteMessage,
  onRestoreMessage,
}: SupportChatPanelProps) {
  const [draft, setDraft] = useState(initialDraft || '');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<SupportChatReplyRef | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [mutatingMsgId, setMutatingMsgId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messageElRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialDraft) {
      setDraft(initialDraft);
    }
  }, [initialDraft]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const displayedMessages = useMemo(() => {
    const clearedBeforeMs = roomMeta?.clearedBeforeMs || 0;
    const deletedMap = roomMeta?.deletedMessages || {};

    return messages.filter((m) => {
      const isCleared = clearedBeforeMs > 0 && m.createdAtMs <= clearedBeforeMs;
      const isDeleted = Boolean(deletedMap[m.id]);

      if (!showArchivedHistory && (isCleared || isDeleted)) {
        return false;
      }
      if (normalizedSearch) {
        const hay = `${m.text} ${m.senderName} ${m.senderEmail}`.toLowerCase();
        return hay.includes(normalizedSearch);
      }
      return true;
    });
  }, [messages, roomMeta, showArchivedHistory, normalizedSearch]);

  useEffect(() => {
    if (!normalizedSearch) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [displayedMessages.length, normalizedSearch]);

  const adminParticipants = useMemo(() => {
    const map = new Map<
      string,
      { uid: string; name: string; email: string; isPrimaryAdmin: boolean }
    >();
    for (const m of messages) {
      if (m.senderRole === 'admin' && m.senderUid) {
        map.set(m.senderUid, {
          uid: m.senderUid,
          name: m.senderName,
          email: m.senderEmail,
          isPrimaryAdmin: m.isPrimaryAdmin,
        });
      }
    }
    return Array.from(map.values());
  }, [messages]);

  const pinnedMessage = useMemo(() => {
    if (!roomMeta?.pinnedMessageId) return null;
    return messages.find((m) => m.id === roomMeta.pinnedMessageId) || null;
  }, [messages, roomMeta?.pinnedMessageId]);

  const quickPrompts =
    viewerRole === 'owner'
      ? [
          `Hi! I want to upgrade to ${proPlanName}${
            proPlanMonthlyMmk ? ` (${proPlanMonthlyMmk.toLocaleString('en-US')} Ks/mo)` : ''
          }.`,
          'How do I pay for Pro Plan?',
          'I need help setting up my shop.',
        ]
      : [
          `Hi ${customerName || 'there'}! How can we help you today?`,
          `To upgrade to ${proPlanName}${
            proPlanMonthlyMmk ? ` (${proPlanMonthlyMmk.toLocaleString('en-US')} Ks/mo)` : ''
          }, please transfer via KPay/WavePay and share your transaction screenshot/reference ID here.`,
          `Your ${proPlanName} is now active! Please refresh your dashboard to unlock all Pro limits.`,
          'Everything looks good! Feel free to message us anytime you need support.',
        ];

  async function submitText(rawText: string) {
    const clean = rawText.trim();
    if (!clean || sending) return;
    setSending(true);
    setSendError(null);
    try {
      await onSendMessage(clean, replyTarget || undefined);
      setDraft('');
      setReplyTarget(null);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Could not send message');
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitText(draft);
  }

  function scrollToMessage(msgId: string) {
    const el = messageElRefs.current[msgId];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  async function handleCopyMessage(m: SupportChatMessage) {
    try {
      await navigator.clipboard.writeText(m.text);
      setCopiedId(m.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === m.id ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard error
    }
  }

  async function handleMutateMessage(msgId: string, action: () => Promise<void>) {
    if (mutatingMsgId) return;
    setMutatingMsgId(msgId);
    try {
      await action();
    } finally {
      setMutatingMsgId(null);
    }
  }

  const clearedBeforeMs = roomMeta?.clearedBeforeMs || 0;
  const deletedMap = roomMeta?.deletedMessages || {};

  return (
    <div className="flex flex-col flex-1 h-full min-h-0">
      {/* Multi-Admin Transparency Strip */}
      <div className="px-4 py-2 bg-[#F5F4F0] dark:bg-[#1B1F29]/80 border-b border-[#EFECE6] dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          {adminParticipants.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2 min-w-0 text-[11px]">
              <span className="font-semibold text-[#646873] dark:text-[#9499A6]">
                Participating Admins:
              </span>
              {adminParticipants.map((admin, idx) => (
                <span
                  key={admin.uid}
                  className="inline-flex items-center gap-1.5 font-bold text-[#141720] dark:text-[#F5F3EE]"
                >
                  {idx > 0 && <span className="text-[#7C808B] font-normal">·</span>}
                  <span
                    className={`w-2 h-2 rounded-full ${
                      admin.isPrimaryAdmin ? 'bg-emerald-500' : 'bg-indigo-500'
                    }`}
                  />
                  <span>{admin.name}</span>
                  <span className="font-mono text-[10px] font-medium text-[#646873] dark:text-[#9499A6]">
                    {admin.isPrimaryAdmin ? 'Primary' : 'Admin'}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6]">
              {viewerRole === 'owner'
                ? 'All platform admins can view & reply to your messages here.'
                : 'Shared multi-admin conversation — all authorized admins see and reply live.'}
            </span>
          )}
        </div>

        {viewerRole === 'owner' && proPlanMonthlyMmk ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-700 dark:text-amber-300 shrink-0">
            <Crown className="w-3.5 h-3.5" />
            <span>
              {proPlanName} · {proPlanMonthlyMmk.toLocaleString('en-US')} Ks/mo
            </span>
          </span>
        ) : null}
      </div>

      {/* Pinned Message Banner */}
      {pinnedMessage && (
        <div className="px-4 py-2 bg-amber-500/10 border-b border-amber-500/25 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => scrollToMessage(pinnedMessage.id)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer group flex-1"
          >
            <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-800 dark:text-amber-200 truncate">
                Pinned · {pinnedMessage.senderName}
              </p>
              <p className="text-xs text-[#141720] dark:text-[#F5F3EE] truncate group-hover:underline">
                {pinnedMessage.text}
              </p>
            </div>
          </button>
          {viewerRole === 'admin' && onUnpinMessage && (
            <button
              type="button"
              onClick={() => void onUnpinMessage()}
              aria-label="Unpin message"
              className="p-1.5 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer shrink-0"
            >
              <PinOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 bg-[#FAF9F6] dark:bg-[#0B0D11]/60">
        {displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <MessageSquare className="w-6 h-6" />
            </div>
            <div className="max-w-sm space-y-1">
              <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                {normalizedSearch
                  ? `No messages matching "${searchQuery}"`
                  : viewerRole === 'owner'
                    ? `Chat directly with ${isPrimaryAdmin ? 'Admin' : 'our Admin Team'}`
                    : messages.length > 0 && clearedBeforeMs > 0
                      ? 'Active chat cleared'
                      : `No messages with ${customerName || 'this user'} yet`}
              </p>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                {normalizedSearch
                  ? 'Try another keyword or clear your message filter.'
                  : messages.length > 0 && clearedBeforeMs > 0 && !showArchivedHistory
                    ? 'Previous messages are stored in Chat History. Enable "Archived History" in the toolbar to inspect or export them.'
                    : viewerRole === 'owner'
                      ? 'Ask questions anytime or message here to upgrade to Pro Plan. Every reply clearly shows which Admin is assisting you.'
                      : 'Send a welcome message or Pro Plan upgrade details to start assisting this user.'}
              </p>
            </div>
          </div>
        ) : (
          displayedMessages.map((m, idx) => {
            const isOwnMessage =
              m.senderUid === currentUser.uid && m.senderRole === viewerRole;
            const alignRight =
              viewerRole === 'owner' ? m.senderRole === 'owner' : m.senderRole === 'admin';
            const prev = idx > 0 ? displayedMessages[idx - 1] : null;
            const showDayDivider =
              !prev || formatMessageDay(prev.createdAtMs) !== formatMessageDay(m.createdAtMs);

            const isClearedArchive = clearedBeforeMs > 0 && m.createdAtMs <= clearedBeforeMs;
            const deletedInfo = deletedMap[m.id];
            const prevWasCleared =
              prev && clearedBeforeMs > 0 && prev.createdAtMs <= clearedBeforeMs;
            const showResetBoundaryDivider =
              showArchivedHistory &&
              clearedBeforeMs > 0 &&
              !isClearedArchive &&
              (idx === 0 || prevWasCleared);

            const isPinned = roomMeta?.pinnedMessageId === m.id;
            const senderInitial = (m.senderName || 'U').trim().charAt(0).toUpperCase();

            return (
              <div
                key={m.id}
                ref={(el) => {
                  messageElRefs.current[m.id] = el;
                }}
                className="space-y-2 group"
              >
                {showDayDivider && (
                  <div className="flex items-center gap-3 py-1">
                    <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.06]" />
                    <span className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                      {formatMessageDay(m.createdAtMs)}
                    </span>
                    <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.06]" />
                  </div>
                )}

                {showResetBoundaryDivider && (
                  <div className="flex items-center gap-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <div className="flex-1 h-px bg-amber-500/30" />
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>History cleared below · New session</span>
                    <div className="flex-1 h-px bg-amber-500/30" />
                  </div>
                )}

                <div
                  className={`flex items-end gap-2 ${
                    alignRight ? 'justify-end' : 'justify-start'
                  } ${deletedInfo || isClearedArchive ? 'opacity-65' : ''}`}
                >
                  {!alignRight && (
                    <div
                      className={`w-7 h-7 rounded-full text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                        m.senderRole === 'admin'
                          ? getAdminAvatarClass(m.senderUid || m.senderName)
                          : 'bg-[#141720] dark:bg-[#1B1F29] text-[#F5F3EE]'
                      }`}
                    >
                      {m.senderRole === 'admin' ? senderInitial : <UserIcon className="w-3.5 h-3.5" />}
                    </div>
                  )}

                  <div
                    className={`max-w-[85%] sm:max-w-[74%] space-y-1 ${
                      alignRight ? 'items-end flex flex-col' : 'items-start flex flex-col'
                    }`}
                  >
                    {/* Explicit Sender Identification */}
                    <div className="flex flex-wrap items-center gap-1.5 px-1 text-[11px]">
                      <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                        {isOwnMessage ? `You (${m.senderName})` : m.senderName}
                      </span>
                      <span className="text-[#7C808B]" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase ${
                          m.senderRole === 'admin'
                            ? m.isPrimaryAdmin
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-indigo-700 dark:text-indigo-300'
                            : 'text-[#646873] dark:text-[#9499A6]'
                        }`}
                      >
                        {m.senderRole === 'admin'
                          ? m.isPrimaryAdmin
                            ? 'Primary Admin'
                            : 'Admin'
                          : 'Shop Owner'}
                      </span>
                      {m.senderRole === 'admin' && m.senderEmail && (
                        <>
                          <span className="text-[#7C808B] hidden sm:inline" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-[10px] text-[#7C808B] dark:text-[#7A808E] hidden sm:inline">
                            {m.senderEmail}
                          </span>
                        </>
                      )}
                      {isClearedArchive && (
                        <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
                          · Archived
                        </span>
                      )}
                      {deletedInfo && (
                        <span className="text-[10px] font-mono text-rose-600 dark:text-rose-400">
                          · Deleted by {deletedInfo.deletedByName}
                        </span>
                      )}
                    </div>

                    {/* Message Bubble + Hover Action Strip */}
                    <div
                      className={`flex items-center gap-1.5 ${
                        alignRight ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                          deletedInfo
                            ? 'bg-rose-500/5 border border-rose-500/25 text-[#646873] dark:text-[#9499A6] line-through'
                            : alignRight
                              ? isOwnMessage
                                ? 'bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] rounded-br-sm'
                                : 'bg-emerald-600 text-white rounded-br-sm'
                              : m.senderRole === 'admin'
                                ? 'bg-white dark:bg-[#13161D] border border-emerald-500/30 text-[#141720] dark:text-[#F5F3EE] rounded-bl-sm'
                                : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] rounded-bl-sm'
                        } ${isPinned ? 'ring-2 ring-amber-500/50' : ''}`}
                      >
                        {m.replyToSnippet && (
                          <button
                            type="button"
                            onClick={() => m.replyToId && scrollToMessage(m.replyToId)}
                            className={`mb-2 w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer block ${
                              alignRight && isOwnMessage
                                ? 'bg-white/12 dark:bg-black/15 text-white/90 dark:text-[#0B0D11]'
                                : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6]'
                            }`}
                          >
                            <span className="font-bold block truncate">
                              {m.replyToSender || 'Reply'}
                            </span>
                            <span className="block truncate opacity-85">{m.replyToSnippet}</span>
                          </button>
                        )}
                        {m.text}
                      </div>

                      {/* Quick Action Buttons */}
                      <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setReplyTarget({
                              replyToId: m.id,
                              replyToSnippet: m.text.slice(0, 120),
                              replyToSender: m.senderName,
                            })
                          }
                          aria-label="Reply to message"
                          title="Quote & Reply"
                          className="w-7 h-7 rounded-lg text-[#646873] hover:text-[#141720] dark:text-[#9499A6] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer"
                        >
                          <Reply className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleCopyMessage(m)}
                          aria-label="Copy message"
                          title="Copy text"
                          className="w-7 h-7 rounded-lg text-[#646873] hover:text-[#141720] dark:text-[#9499A6] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer"
                        >
                          {copiedId === m.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {viewerRole === 'admin' && !deletedInfo && onPinMessage && onUnpinMessage && (
                          <button
                            type="button"
                            disabled={mutatingMsgId === m.id}
                            onClick={() =>
                              void handleMutateMessage(m.id, () =>
                                isPinned ? onUnpinMessage() : onPinMessage(m.id)
                              )
                            }
                            aria-label={isPinned ? 'Unpin message' : 'Pin message'}
                            title={isPinned ? 'Unpin' : 'Pin to top'}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                              isPinned
                                ? 'text-amber-600 bg-amber-500/15'
                                : 'text-[#646873] hover:text-[#141720] dark:text-[#9499A6] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29]'
                            }`}
                          >
                            {isPinned ? (
                              <PinOff className="w-3.5 h-3.5" />
                            ) : (
                              <Pin className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}

                        {viewerRole === 'admin' && !deletedInfo && onDeleteMessage && (
                          <button
                            type="button"
                            disabled={mutatingMsgId === m.id}
                            onClick={() =>
                              void handleMutateMessage(m.id, () => onDeleteMessage(m.id))
                            }
                            aria-label="Delete message from active chat"
                            title="Delete message"
                            className="w-7 h-7 rounded-lg text-[#646873] hover:text-rose-600 dark:text-[#9499A6] dark:hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {viewerRole === 'admin' && deletedInfo && onRestoreMessage && (
                          <button
                            type="button"
                            disabled={mutatingMsgId === m.id}
                            onClick={() =>
                              void handleMutateMessage(m.id, () => onRestoreMessage(m.id))
                            }
                            aria-label="Restore message"
                            title="Restore deleted message"
                            className="h-7 px-2 rounded-lg text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 px-1 text-[10px] text-[#7C808B] dark:text-[#7A808E]">
                      <span>{formatMessageTime(m.createdAtMs)}</span>
                      {isPinned && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            Pinned
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Chips + Quote Preview + Input Composer */}
      <div className="p-3 sm:p-4 border-t border-[#EFECE6] dark:border-white/[0.06] bg-white dark:bg-[#13161D] space-y-2.5 shrink-0 pb-safe">
        {replyTarget && (
          <div className="px-3 py-2 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300 truncate">
                Replying to {replyTarget.replyToSender}
              </p>
              <p className="text-xs text-[#4A4E59] dark:text-[#C8CCD6] truncate">
                {replyTarget.replyToSnippet}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              aria-label="Cancel reply"
              className="w-7 h-7 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => setDraft(prompt)}
              className="px-2.5 py-1 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 text-[11px] font-medium text-[#4A4E59] dark:text-[#C8CCD6] whitespace-nowrap cursor-pointer transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {sendError && (
          <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-lg px-2.5 py-1.5">
            {sendError}
          </p>
        )}

        <form onSubmit={handleFormSubmit} className="flex items-end gap-2">
          <textarea
            rows={1}
            maxLength={1000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void submitText(draft);
              }
            }}
            placeholder={
              viewerRole === 'owner'
                ? 'Type your message or ask about Pro Plan...'
                : 'Reply as Admin (Enter to send, Shift+Enter for new line)...'
            }
            className="flex-1 min-h-[44px] max-h-28 px-3.5 py-2.5 text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 resize-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="h-[44px] px-4 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-45 rounded-xl transition-all cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
