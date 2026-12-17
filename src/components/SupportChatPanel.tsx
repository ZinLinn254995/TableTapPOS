import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  History,
  MessageSquare,
  Pin,
  PinOff,
  Reply,
  RotateCcw,
  Send,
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
  const [activeActionMsgId, setActiveActionMsgId] = useState<string | null>(null);
  const feedRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const messageElRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialDraft) {
      setDraft(initialDraft);
    }
  }, [initialDraft]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    const minHeight = 44;
    const maxHeight = 148;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, minHeight), maxHeight);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeight ? 'auto' : 'hidden';
  }, [draft]);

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
    const feed = feedRef.current;
    if (!feed || normalizedSearch) return;
    feed.scrollTo({ top: feed.scrollHeight, behavior: 'smooth' });
  }, [displayedMessages.length, normalizedSearch]);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed || typeof ResizeObserver === 'undefined') return;
    let prevHeight = feed.clientHeight;
    const observer = new ResizeObserver(() => {
      const nextHeight = feed.clientHeight;
      const delta = prevHeight - nextHeight;
      if (delta > 1) {
        feed.scrollTop += delta;
      }
      prevHeight = nextHeight;
    });
    observer.observe(feed);
    return () => observer.disconnect();
  }, []);

  const pinnedMessage = useMemo(() => {
    if (!roomMeta?.pinnedMessageId) return null;
    return messages.find((m) => m.id === roomMeta.pinnedMessageId) || null;
  }, [messages, roomMeta?.pinnedMessageId]);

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
    const feed = feedRef.current;
    const el = messageElRefs.current[msgId];
    if (feed && el) {
      const targetTop = el.offsetTop - feed.clientHeight / 2 + el.clientHeight / 2;
      feed.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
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
      setActiveActionMsgId(null);
    } finally {
      setMutatingMsgId(null);
    }
  }

  const clearedBeforeMs = roomMeta?.clearedBeforeMs || 0;
  const deletedMap = roomMeta?.deletedMessages || {};

  return (
    <div className="relative flex flex-col flex-1 min-h-0 bg-[#FAF9F6] dark:bg-[#0B0D11]/60">
      {/* Compact Pinned Message Banner (only when a message is pinned) */}
      {pinnedMessage && (
        <div className="px-3.5 py-2 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => scrollToMessage(pinnedMessage.id)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer group flex-1"
          >
            <Pin className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <p className="text-xs text-[#141720] dark:text-[#F5F3EE] truncate group-hover:underline">
              <span className="font-bold text-amber-800 dark:text-amber-200 mr-1.5">
                {pinnedMessage.senderName}:
              </span>
              {pinnedMessage.text}
            </p>
          </button>
          {viewerRole === 'admin' && onUnpinMessage && (
            <button
              type="button"
              onClick={() => void onUnpinMessage()}
              aria-label="Unpin message"
              className="p-1 rounded-lg text-amber-700 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer shrink-0"
            >
              <PinOff className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Clean Spacious Messages Feed */}
      <div
        ref={feedRef}
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 pt-3 pb-4 sm:px-5 sm:pt-4 space-y-2"
        onClick={() => setActiveActionMsgId(null)}
      >
        {displayedMessages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center pt-8 pb-24 px-4 space-y-2.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/12 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div className="max-w-xs space-y-1">
              <p className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                {normalizedSearch
                  ? `No messages matching "${searchQuery}"`
                  : viewerRole === 'owner'
                    ? `Message ${isPrimaryAdmin ? 'Admin' : 'Support'}`
                    : messages.length > 0 && clearedBeforeMs > 0
                      ? 'Active chat cleared'
                      : `No messages with ${customerName || 'this user'} yet`}
              </p>
              <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                {normalizedSearch
                  ? 'Try another keyword or clear your search.'
                  : messages.length > 0 && clearedBeforeMs > 0 && !showArchivedHistory
                    ? 'Previous messages are safely archived in History.'
                    : viewerRole === 'owner'
                      ? 'Ask questions or request a Pro Plan upgrade below.'
                      : 'Send a message below to start assisting this user.'}
              </p>
            </div>
          </div>
        ) : (
          displayedMessages.map((m, idx) => {
            const isOwnMessage =
              m.senderUid === currentUser.uid && m.senderRole === viewerRole;
            const alignRight = isOwnMessage;
            const prev = idx > 0 ? displayedMessages[idx - 1] : null;
            const next =
              idx < displayedMessages.length - 1 ? displayedMessages[idx + 1] : null;

            const showDayDivider =
              !prev || formatMessageDay(prev.createdAtMs) !== formatMessageDay(m.createdAtMs);

            const isFirstInGroup =
              showDayDivider ||
              !prev ||
              prev.senderUid !== m.senderUid ||
              prev.senderRole !== m.senderRole;

            const isLastInGroup =
              !next ||
              formatMessageDay(next.createdAtMs) !== formatMessageDay(m.createdAtMs) ||
              next.senderUid !== m.senderUid ||
              next.senderRole !== m.senderRole;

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
            const actionsVisible = activeActionMsgId === m.id;

            return (
              <div
                key={m.id}
                ref={(el) => {
                  messageElRefs.current[m.id] = el;
                }}
                className={`group ${isFirstInGroup && idx > 0 ? 'pt-2' : ''}`}
              >
                {showDayDivider && (
                  <div className="flex items-center gap-3 py-2">
                    <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.06]" />
                    <span className="text-[11px] font-semibold text-[#7C808B] dark:text-[#9499A6]">
                      {formatMessageDay(m.createdAtMs)}
                    </span>
                    <div className="flex-1 h-px bg-[#E5E3DC] dark:bg-white/[0.06]" />
                  </div>
                )}

                {showResetBoundaryDivider && (
                  <div className="flex items-center gap-2 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                    <div className="flex-1 h-px bg-amber-500/30" />
                    <History className="w-3.5 h-3.5 shrink-0" />
                    <span>New session</span>
                    <div className="flex-1 h-px bg-amber-500/30" />
                  </div>
                )}

                <div
                  className={`flex items-end gap-2 ${
                    alignRight ? 'justify-end' : 'justify-start'
                  } ${deletedInfo || isClearedArchive ? 'opacity-65' : ''}`}
                >
                  {!alignRight && (
                    <div className="w-7 shrink-0">
                      {isLastInGroup ? (
                        <div
                          className={`w-7 h-7 rounded-full text-[11px] font-extrabold flex items-center justify-center ${
                            m.senderRole === 'admin'
                              ? getAdminAvatarClass(m.senderUid || m.senderName)
                              : 'bg-[#141720] dark:bg-[#1B1F29] text-[#F5F3EE]'
                          }`}
                        >
                          {m.senderRole === 'admin' ? (
                            senderInitial
                          ) : (
                            <UserIcon className="w-3.5 h-3.5" />
                          )}
                        </div>
                      ) : null}
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] sm:max-w-[70%] flex flex-col ${
                      alignRight ? 'items-end' : 'items-start'
                    }`}
                  >
                    {/* Minimal Sender Label only at start of group (and only if other party or multi-admin) */}
                    {isFirstInGroup && !isOwnMessage && (
                      <div className="flex items-center gap-1.5 px-1 mb-1 text-[11px] text-[#646873] dark:text-[#9499A6]">
                        <span className="font-bold text-[#141720] dark:text-[#F5F3EE]">
                          {m.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {m.senderRole === 'admin'
                            ? m.isPrimaryAdmin
                              ? 'Primary Admin'
                              : 'Admin'
                            : 'Owner'}
                        </span>
                      </div>
                    )}

                    {/* Message Bubble */}
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveActionMsgId((prevId) => (prevId === m.id ? null : m.id));
                      }}
                      className={`px-3.5 py-2 rounded-2xl text-[13px] sm:text-sm leading-relaxed whitespace-pre-wrap break-words cursor-pointer transition-shadow ${
                        deletedInfo
                          ? 'bg-rose-500/5 border border-rose-500/25 text-[#646873] dark:text-[#9499A6] line-through'
                          : alignRight
                            ? 'bg-[#141720] dark:bg-amber-500 text-[#F5F3EE] dark:text-[#0B0D11] rounded-br-sm'
                            : m.senderRole === 'admin'
                              ? 'bg-white dark:bg-[#13161D] border border-emerald-500/25 text-[#141720] dark:text-[#F5F3EE] rounded-bl-sm'
                              : 'bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[#141720] dark:text-[#F5F3EE] rounded-bl-sm'
                      } ${isPinned ? 'ring-2 ring-amber-500/50' : ''}`}
                    >
                      {m.replyToSnippet && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (m.replyToId) scrollToMessage(m.replyToId);
                          }}
                          className={`mb-1.5 w-full text-left px-2.5 py-1 rounded-lg text-[11px] cursor-pointer block ${
                            alignRight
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

                    {/* Clean Timestamp & Archive/Delete Status */}
                    {(isLastInGroup || actionsVisible || isPinned || isClearedArchive || deletedInfo) && (
                      <div className="flex flex-wrap items-center gap-1.5 px-1 mt-0.5 text-[10px] text-[#7C808B] dark:text-[#7A808E]">
                        <span>{formatMessageTime(m.createdAtMs)}</span>
                        {isOwnMessage && isFirstInGroup && viewerRole === 'admin' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{m.senderName}</span>
                          </>
                        )}
                        {isPinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              Pinned
                            </span>
                          </>
                        )}
                        {isClearedArchive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-300">Archived</span>
                          </>
                        )}
                        {deletedInfo && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-rose-600 dark:text-rose-400">
                              Deleted by {deletedInfo.deletedByName}
                            </span>
                          </>
                        )}
                      </div>
                    )}

                    {/* Clean On-Tap / Hover Action Strip */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`${
                        actionsVisible ? 'flex' : 'hidden sm:group-hover:flex'
                      } items-center gap-1 mt-1 px-1 py-0.5 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] shadow-xs`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setReplyTarget({
                            replyToId: m.id,
                            replyToSnippet: m.text.slice(0, 120),
                            replyToSender: m.senderName,
                          });
                          setActiveActionMsgId(null);
                        }}
                        aria-label="Reply to message"
                        title="Reply"
                        className="h-7 px-2 rounded-lg text-[11px] font-semibold text-[#4A4E59] hover:text-[#141720] dark:text-[#C8CCD6] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Reply className="w-3 h-3" />
                        <span>Reply</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyMessage(m)}
                        aria-label="Copy message"
                        title="Copy"
                        className="w-7 h-7 rounded-lg text-[#646873] hover:text-[#141720] dark:text-[#9499A6] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29] flex items-center justify-center cursor-pointer"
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
                          title={isPinned ? 'Unpin' : 'Pin'}
                          className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                            isPinned
                              ? 'text-amber-600 bg-amber-500/15'
                              : 'text-[#646873] hover:text-[#141720] dark:text-[#9499A6] dark:hover:text-[#F5F3EE] hover:bg-[#F5F4F0] dark:hover:bg-[#1B1F29]'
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
                          title="Delete"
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
                          title="Restore"
                          className="h-7 px-2 rounded-lg text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 hover:bg-emerald-500/20 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Restore</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div
          className={displayedMessages.length === 0 ? 'h-0' : 'h-24 shrink-0'}
        />
      </div>

      {/* Sticky Floating Composer (no background bar) */}
      <div className="absolute inset-x-0 bottom-0 z-10 pointer-events-none px-3 sm:px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
        {replyTarget && (
          <div className="pointer-events-auto px-3.5 py-2 rounded-2xl bg-white/95 dark:bg-[#181C24]/95 backdrop-blur-md border border-[#E5E3DC] dark:border-white/[0.1] shadow-[0_8px_24px_rgba(20,23,32,0.10)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.45)] flex items-center justify-between gap-2">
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
              className="w-7 h-7 rounded-full hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {sendError && (
          <p className="pointer-events-auto text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/95 dark:bg-rose-950/90 backdrop-blur-md border border-rose-500/30 rounded-xl px-3 py-1.5 shadow-sm">
            {sendError}
          </p>
        )}

        <form onSubmit={handleFormSubmit} className="pointer-events-auto flex items-end gap-2">
          <textarea
            ref={textareaRef}
            rows={1}
            maxLength={1000}
            enterKeyHint="enter"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={viewerRole === 'owner' ? 'Write a message...' : 'Write a reply...'}
            className="flex-1 min-h-[44px] max-h-[148px] px-4 py-2 text-sm bg-white/95 dark:bg-[#181C24]/95 backdrop-blur-md text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.12] rounded-[22px] shadow-[0_8px_24px_rgba(20,23,32,0.10)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 resize-none transition-[border-color] duration-150"
          />

          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="h-[44px] w-[44px] sm:w-auto sm:px-4 inline-flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.97] disabled:opacity-45 rounded-full shadow-[0_8px_20px_rgba(245,158,11,0.3)] transition-all cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
