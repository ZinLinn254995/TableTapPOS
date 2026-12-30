import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  Check,
  Crown,
  Eye,
  Infinity as InfinityIcon,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  CURRENT_POLICY_VERSION,
  DEFAULT_PAYMENT_CHANNELS,
  DEFAULT_PLATFORM_PLANS,
  isAdminEmail,
  type ActivityBucket,
  type AdminGrantRecord,
  type AdminPlatformTotals,
  type AdminUserMetrics,
  type AdminUserSummary,
  type PaymentChannelConfig,
  type PaymentChannelMethod,
  type PlanConfig,
  type PlanFeatures,
  type PlanKey,
  type PlatformPaymentChannels,
  type PlatformPlansConfig,
  type SupportChatMessage,
  type SupportChatRoomSummary,
  type ThemeMode,
  type UserAccountStatus,
  type UserSetupStatus,
} from '../types';
import { t } from '../i18n';
import {
  adminDeleteUserAccountData,
  adminUpdateUserSubscription,
  ensurePlatformConfigShop,
  fetchAdminDashboardData,
  fetchAdminPlatformMetrics,
  getSupportChatRoomId,
  grantAdminAccess,
  revokeAdminAccess,
  sanitizePaymentChannels,
  savePlatformPlans,
  subscribeToAllSupportChatRooms,
} from '../services/firestoreService';
import { AdminChatPage } from './AdminChatPage';
import { AdminMenuViewerSheet } from './AdminMenuViewerSheet';
import {
  ActivityStatusBadge,
  AdminDeleteAccountSheet,
  AdminKpiGrid,
  AdminOverviewTab,
  AdminUserDetailSheet,
} from './AdminPlatformOverview';
import { BottomSheet } from './BottomSheet';
import { PaymentMethodBadge } from './PaymentChannelBadges';

interface AdminDashboardViewProps {
  user: User;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSwitchToOwnerView: () => void;
  onPlansSaved?: (plans: PlatformPlansConfig) => void;
  onSignOut: () => void;
}

type AdminTab = 'overview' | 'users' | 'plans';
type UserFilter = 'all' | 'pro' | 'free' | 'admins' | 'suspended';
type ComplianceFilter = 'all' | 'up_to_date' | 'needs_reconsent';
type ActivityFilter = 'all' | 'active_24h' | 'active_7d' | ActivityBucket;
type SetupFilter = 'all' | UserSetupStatus;

function formatShortDate(ms: number | null): string {
  if (!ms) return 'No expiry';
  return new Date(ms).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function toDateInputValue(ms: number | null): string {
  if (!ms) return '';
  const d = new Date(ms);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function clonePlansConfig(plans: PlatformPlansConfig): PlatformPlansConfig {
  return {
    free: { ...plans.free, features: { ...plans.free.features } },
    pro: { ...plans.pro, features: { ...plans.pro.features } },
    paymentChannels: sanitizePaymentChannels(plans.paymentChannels),
    updatedAtMs: plans.updatedAtMs,
    updatedBy: plans.updatedBy,
  };
}

const FEATURE_LABELS: Array<{
  key: keyof PlanFeatures;
  label: string;
  desc: string;
}> = [
  {
    key: 'allowCustomGalleryUpload',
    label: 'Custom Photo Uploads',
    desc: 'Owners can upload their own dish & cover photos to the gallery',
  },
  {
    key: 'allowLiveServiceCalls',
    label: 'Guest Service Calls ("Call Staff")',
    desc: 'Customers can ring waiters or ask for bill from the QR menu',
  },
  {
    key: 'allowQrPosterDownload',
    label: 'Printable QR Poster Download',
    desc: 'Owners can download print-ready high-res table QR tent cards',
  },
  {
    key: 'allowFullAnalytics',
    label: 'Multi-Day Analytics & CSV Export',
    desc: 'Unlock 7D, 30D, All-Time trends, daily rollup & CSV export (Free includes Today live)',
  },
  {
    key: 'hidePoweredByBadge',
    label: 'Remove Platform Branding',
    desc: 'Clean white-label customer menu footer without platform tag',
  },
];

const QUOTA_FIELDS: Array<{
  key: 'maxShops' | 'maxTablesPerShop' | 'maxMenuItemsPerShop' | 'maxGalleryPhotos' | 'maxOrderLinksPerShop';
  label: string;
  defaultIfFinite: number;
}> = [
  { key: 'maxShops', label: 'Max Restaurants per Owner', defaultIfFinite: 3 },
  { key: 'maxTablesPerShop', label: 'Max Tables per Shop', defaultIfFinite: 10 },
  { key: 'maxMenuItemsPerShop', label: 'Max Dishes per Shop', defaultIfFinite: 25 },
  { key: 'maxGalleryPhotos', label: 'Max Custom Gallery Photos', defaultIfFinite: 15 },
  { key: 'maxOrderLinksPerShop', label: 'Max Order Links per Shop', defaultIfFinite: 4 },
];

export function AdminDashboardView({
  user,
  themeMode,
  onChangeTheme,
  onSwitchToOwnerView,
  onPlansSaved,
  onSignOut,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [adminGrants, setAdminGrants] = useState<AdminGrantRecord[]>([]);
  const [metricsByUserId, setMetricsByUserId] = useState<Record<string, AdminUserMetrics>>({});
  const [platformTotals, setPlatformTotals] = useState<AdminPlatformTotals | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(false);
  const [detailUser, setDetailUser] = useState<AdminUserSummary | null>(null);
  const [menuViewerState, setMenuViewerState] = useState<{
    user: AdminUserSummary;
    shopId?: string | null;
  } | null>(null);
  const [selectedDeleteUids, setSelectedDeleteUids] = useState<Set<string>>(() => new Set());
  const [deleteTargets, setDeleteTargets] = useState<AdminUserSummary[]>([]);
  const [deletingAccounts, setDeletingAccounts] = useState(false);
  const [deleteProgressLabel, setDeleteProgressLabel] = useState<string | null>(null);
  const [deleteErrorMsg, setDeleteErrorMsg] = useState<string | null>(null);
  const [deleteResultNotice, setDeleteResultNotice] = useState<{
    text: string;
    warnings: string[];
  } | null>(null);
  const [savedPlans, setSavedPlans] = useState<PlatformPlansConfig>(() =>
    clonePlansConfig(DEFAULT_PLATFORM_PLANS)
  );
  const [draftPlans, setDraftPlans] = useState<PlatformPlansConfig>(() =>
    clonePlansConfig(DEFAULT_PLATFORM_PLANS)
  );
  const [savingPlans, setSavingPlans] = useState(false);
  const [plansNotice, setPlansNotice] = useState<string | null>(null);
  const [plansError, setPlansError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [complianceFilter, setComplianceFilter] = useState<ComplianceFilter>('all');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [setupFilter, setSetupFilter] = useState<SetupFilter>('all');

  // Dedicated Support Chat Page state (shared across ALL admins)
  const [chatPageOpen, setChatPageOpen] = useState(false);
  const [chatRooms, setChatRooms] = useState<SupportChatRoomSummary[]>([]);
  const chatRoomsRef = useRef<SupportChatRoomSummary[]>([]);
  chatRoomsRef.current = chatRooms;
  const [chatMessagesByRoom, setChatMessagesByRoom] = useState<
    Record<string, SupportChatMessage[]>
  >({});
  const [selectedChatCustomerUid, setSelectedChatCustomerUid] = useState<string | null>(null);
  const [chatLastSeenByRoom, setChatLastSeenByRoom] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem(`sarpwe_admin_chat_seen_${user.uid}`);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });

  // Admin Access manager modal state (Primary Admin only)
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [grantEmail, setGrantEmail] = useState('');
  const [grantName, setGrantName] = useState('');
  const [savingAdminAccess, setSavingAdminAccess] = useState(false);
  const [revokingKey, setRevokingKey] = useState<string | null>(null);
  const [adminAccessError, setAdminAccessError] = useState<string | null>(null);
  const [adminAccessNotice, setAdminAccessNotice] = useState<string | null>(null);

  // Manage user modal state
  const [editingUser, setEditingUser] = useState<AdminUserSummary | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editName, setEditName] = useState('');
  const [editPlan, setEditPlan] = useState<PlanKey>('free');
  const [editStatus, setEditStatus] = useState<UserAccountStatus>('active');
  const [editExpiresMs, setEditExpiresMs] = useState<number | null>(null);
  const [editNote, setEditNote] = useState('');
  const [savingUser, setSavingUser] = useState(false);
  const [togglingUserAdmin, setTogglingUserAdmin] = useState(false);
  const [userError, setUserError] = useState<string | null>(null);

  const isPrimaryViewer = isAdminEmail(user.email);

  const loadAll = useCallback(
    async (isManualRefresh: boolean = false) => {
      if (isManualRefresh) setRefreshing(true);
      else setLoading(true);
      setLoadError(null);
      try {
        await ensurePlatformConfigShop(user);
        const data = await fetchAdminDashboardData(user);
        setUsers(data.users);
        setAdminGrants(data.grants);
        setSavedPlans(clonePlansConfig(data.plans));
        setDraftPlans(clonePlansConfig(data.plans));
        setLoading(false);
        setRefreshing(false);
        setMetricsLoading(true);
        try {
          const metrics = await fetchAdminPlatformMetrics(data.users, chatRoomsRef.current);
          setMetricsByUserId(metrics.byUserId);
          setPlatformTotals(metrics.totals);
        } catch {
          // Non-blocking: core user management still works even if metrics query fails
        } finally {
          setMetricsLoading(false);
        }
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Could not load admin dashboard');
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user]
  );

  const isAccountDeletable = useCallback(
    (u: AdminUserSummary) =>
      u.uid !== user.uid &&
      !u.hasAdminAccess &&
      !u.isPrimaryAdmin &&
      u.effectivePlan === 'free' &&
      metricsByUserId[u.uid]?.activityBucket === 'inactive',
    [metricsByUserId, user.uid]
  );

  const toggleSelectDeleteUid = useCallback((uid: string) => {
    setSelectedDeleteUids((prev) => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }, []);

  const handleOpenDeleteTargets = useCallback(
    (targets: AdminUserSummary[]) => {
      const allowed = targets.filter(isAccountDeletable);
      if (allowed.length === 0) return;
      setDeleteErrorMsg(null);
      setDeleteProgressLabel(null);
      setDeleteTargets(allowed);
    },
    [isAccountDeletable]
  );

  const handleConfirmDeleteAccounts = useCallback(async () => {
    if (deleteTargets.length === 0 || deletingAccounts) return;
    setDeletingAccounts(true);
    setDeleteErrorMsg(null);
    const warnings: string[] = [];
    let removedUsers = 0;
    let totalShops = 0;
    let totalSubDocs = 0;
    let totalImages = 0;

    try {
      for (let i = 0; i < deleteTargets.length; i += 1) {
        const target = deleteTargets[i];
        setDeleteProgressLabel(
          `Deleting ${i + 1} / ${deleteTargets.length}: ${target.email || target.displayName || target.uid}...`
        );
        const result = await adminDeleteUserAccountData(
          {
            uid: target.uid,
            email: target.email,
            shopIds: target.shops.map((s) => s.id),
          },
          user
        );
        removedUsers += 1;
        totalShops += result.deletedShops;
        totalSubDocs += result.deletedSubDocs;
        totalImages += result.deletedGalleryImages;
        if (result.warnings.length > 0) {
          warnings.push(...result.warnings);
        }
      }

      setDeleteTargets([]);
      setSelectedDeleteUids(new Set());
      setDeleteProgressLabel(null);
      setDeleteResultNotice({
        text: `Removed ${removedUsers} account${removedUsers === 1 ? '' : 's'} (${totalShops} shop${totalShops === 1 ? '' : 's'}, ${totalSubDocs} sub-docs, ${totalImages} gallery images).`,
        warnings: Array.from(new Set(warnings)),
      });
      await loadAll(true);
    } catch (err) {
      setDeleteErrorMsg(
        err instanceof Error ? err.message : 'Failed to delete selected account(s).'
      );
      setDeleteProgressLabel(null);
    } finally {
      setDeletingAccounts(false);
    }
  }, [deleteTargets, deletingAccounts, loadAll, user]);

  useEffect(() => {
    void loadAll(false);
  }, [loadAll]);

  useEffect(() => {
    const unsub = subscribeToAllSupportChatRooms(({ rooms, messagesByRoom }) => {
      setChatRooms(rooms);
      setChatMessagesByRoom(messagesByRoom);
    });
    return unsub;
  }, []);

  const markRoomSeen = useCallback(
    (roomId: string, latestMs: number) => {
      if (!latestMs) return;
      setChatLastSeenByRoom((prev) => {
        if ((prev[roomId] || 0) >= latestMs) return prev;
        const next = { ...prev, [roomId]: latestMs };
        try {
          localStorage.setItem(`sarpwe_admin_chat_seen_${user.uid}`, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });
    },
    [user.uid]
  );

  const clearRoomSeen = useCallback(
    (roomId: string) => {
      setChatLastSeenByRoom((prev) => {
        if (!(roomId in prev)) return prev;
        const next = { ...prev };
        delete next[roomId];
        try {
          localStorage.setItem(`sarpwe_admin_chat_seen_${user.uid}`, JSON.stringify(next));
        } catch {
          // Ignore storage quota issues
        }
        return next;
      });
    },
    [user.uid]
  );

  useEffect(() => {
    if (!chatPageOpen || !selectedChatCustomerUid) return;
    const roomId = getSupportChatRoomId(selectedChatCustomerUid);
    const msgs = chatMessagesByRoom[roomId] || [];
    const latestMs = msgs[msgs.length - 1]?.createdAtMs || 0;
    if (latestMs) {
      markRoomSeen(roomId, latestMs);
    }
  }, [chatPageOpen, selectedChatCustomerUid, chatMessagesByRoom, markRoomSeen]);

  const visibleChatRooms = useMemo(
    () => chatRooms.filter((room) => room.customerUid !== user.uid),
    [chatRooms, user.uid]
  );

  const waitingChatCount = useMemo(() => {
    let count = 0;
    for (const room of visibleChatRooms) {
      const seenMs = chatLastSeenByRoom[room.roomId] || 0;
      if (room.lastSenderRole === 'owner' && room.lastMessageAtMs > seenMs) {
        count += 1;
      }
    }
    return count;
  }, [visibleChatRooms, chatLastSeenByRoom]);

  function openChatWithCustomer(customerUid: string) {
    if (customerUid === user.uid) return;
    setSelectedChatCustomerUid(customerUid);
    setChatPageOpen(true);
    const roomId = getSupportChatRoomId(customerUid);
    const msgs = chatMessagesByRoom[roomId] || [];
    const latestMs = msgs[msgs.length - 1]?.createdAtMs || 0;
    if (latestMs) markRoomSeen(roomId, latestMs);
  }

  const stats = useMemo(() => {
    const totalUsers = users.length;
    const proUsers = users.filter((u) => u.effectivePlan === 'pro' && u.status === 'active').length;
    const freeUsers = users.filter((u) => u.effectivePlan === 'free' && u.status === 'active').length;
    const suspendedUsers = users.filter((u) => u.status === 'suspended').length;
    const adminCount = Math.max(1, users.filter((u) => u.hasAdminAccess).length);
    const totalShops = users.reduce((sum, u) => sum + u.shops.length, 0);
    return { totalUsers, proUsers, freeUsers, suspendedUsers, adminCount, totalShops };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (userFilter === 'pro' && u.effectivePlan !== 'pro') return false;
      if (userFilter === 'free' && u.effectivePlan !== 'free') return false;
      if (userFilter === 'admins' && !u.hasAdminAccess) return false;
      if (userFilter === 'suspended' && u.status !== 'suspended') return false;
      const isPolicyUpToDate = Boolean(
        u.policyAcceptedAtMs && u.policyVersion === CURRENT_POLICY_VERSION
      );
      if (complianceFilter === 'up_to_date' && !isPolicyUpToDate) return false;
      if (complianceFilter === 'needs_reconsent' && isPolicyUpToDate) return false;
      const m = metricsByUserId[u.uid];
      if (activityFilter !== 'all') {
        if (!m) return false;
        if (activityFilter === 'active_24h') {
          if (m.activityBucket !== 'online' && m.activityBucket !== 'today') return false;
        } else if (activityFilter === 'active_7d') {
          if (
            m.activityBucket !== 'online' &&
            m.activityBucket !== 'today' &&
            m.activityBucket !== 'week'
          ) {
            return false;
          }
        } else if (m.activityBucket !== activityFilter) {
          return false;
        }
      }
      if (setupFilter !== 'all') {
        if (!m || m.setupStatus !== setupFilter) return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.adminNote.toLowerCase().includes(q) ||
        u.shops.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  }, [users, search, userFilter, complianceFilter, activityFilter, setupFilter, metricsByUserId]);

  const plansDirty = useMemo(() => {
    return (
      JSON.stringify({
        free: draftPlans.free,
        pro: draftPlans.pro,
        paymentChannels: sanitizePaymentChannels(draftPlans.paymentChannels),
      }) !==
      JSON.stringify({
        free: savedPlans.free,
        pro: savedPlans.pro,
        paymentChannels: sanitizePaymentChannels(savedPlans.paymentChannels),
      })
    );
  }, [draftPlans, savedPlans]);

  function openManageUser(u: AdminUserSummary) {
    setEditingUser(u);
    setEditEmail(u.email);
    setEditName(u.displayName === 'Pending Google Sign-In' ? '' : u.displayName);
    setEditPlan(u.plan);
    setEditStatus(u.status);
    setEditExpiresMs(u.expiresAtMs);
    setEditNote(u.adminNote);
    setUserError(null);
  }

  function addProDays(days: number) {
    const base = editExpiresMs && editExpiresMs > Date.now() ? editExpiresMs : Date.now();
    setEditPlan('pro');
    setEditExpiresMs(base + days * 24 * 60 * 60 * 1000);
  }

  async function handleSaveUser(e: React.FormEvent) {
    e.preventDefault();
    if (!editingUser || savingUser) return;
    setSavingUser(true);
    setUserError(null);
    try {
      await adminUpdateUserSubscription(
        {
          uid: editingUser.uid,
          email: editEmail,
          displayName: editName || 'Shop Owner',
          plan: editPlan,
          status: editStatus,
          expiresAtMs: editPlan === 'pro' ? editExpiresMs : null,
          adminNote: editNote,
          createdAtMs: editingUser.createdAtMs,
        },
        user
      );
      setEditingUser(null);
      await loadAll(true);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Could not update user subscription');
    } finally {
      setSavingUser(false);
    }
  }

  async function handleToggleEditingUserAdmin() {
    if (!editingUser || !isPrimaryViewer || editingUser.isPrimaryAdmin || togglingUserAdmin) {
      return;
    }
    setTogglingUserAdmin(true);
    setUserError(null);
    try {
      const targetEmail = (editEmail || editingUser.email || '').trim().toLowerCase();
      const targetName = (editName || editingUser.displayName || '').trim();
      if (editingUser.hasAdminAccess) {
        await revokeAdminAccess(user, {
          docId: editingUser.adminGrantDocId,
          uid: editingUser.uid,
          email: targetEmail,
        });
        setEditingUser((prev) =>
          prev
            ? { ...prev, hasAdminAccess: false, adminGrantDocId: undefined, adminGrantedBy: undefined }
            : null
        );
      } else {
        const created = await grantAdminAccess(user, {
          uid: editingUser.uid,
          email: targetEmail,
          displayName:
            targetName && targetName !== 'Pending Google Sign-In' ? targetName : undefined,
        });
        setEditingUser((prev) =>
          prev
            ? {
                ...prev,
                hasAdminAccess: true,
                adminGrantDocId: created.docId,
                adminGrantedBy: created.grantedBy,
              }
            : null
        );
      }
      await loadAll(true);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Could not update Admin Access');
    } finally {
      setTogglingUserAdmin(false);
    }
  }

  async function handleGrantAdminByForm(e: React.FormEvent) {
    e.preventDefault();
    if (!isPrimaryViewer || savingAdminAccess) return;
    const normalized = grantEmail.trim().toLowerCase();
    if (!normalized || !normalized.includes('@')) {
      setAdminAccessError('Please enter a valid Gmail address.');
      return;
    }

    setSavingAdminAccess(true);
    setAdminAccessError(null);
    setAdminAccessNotice(null);
    try {
      const matchedUser = users.find((u) => u.email.trim().toLowerCase() === normalized);
      await grantAdminAccess(user, {
        uid: matchedUser?.uid,
        email: normalized,
        displayName:
          grantName.trim() ||
          (matchedUser && matchedUser.displayName !== 'Pending Google Sign-In'
            ? matchedUser.displayName
            : undefined),
      });
      setGrantEmail('');
      setGrantName('');
      setAdminAccessNotice(`Admin Access granted to ${normalized}.`);
      await loadAll(true);
    } catch (err) {
      setAdminAccessError(err instanceof Error ? err.message : 'Could not grant Admin Access');
    } finally {
      setSavingAdminAccess(false);
    }
  }

  async function handleRevokeGrant(grant: AdminGrantRecord) {
    if (!isPrimaryViewer || revokingKey) return;
    setRevokingKey(grant.docId);
    setAdminAccessError(null);
    setAdminAccessNotice(null);
    try {
      await revokeAdminAccess(user, {
        docId: grant.docId,
        uid: grant.uid,
        email: grant.email,
      });
      setAdminAccessNotice(`Admin Access revoked for ${grant.email || grant.displayName}.`);
      await loadAll(true);
    } catch (err) {
      setAdminAccessError(err instanceof Error ? err.message : 'Could not revoke Admin Access');
    } finally {
      setRevokingKey(null);
    }
  }

  function updatePlanField<K extends keyof PlanConfig>(
    planKey: PlanKey,
    field: K,
    value: PlanConfig[K]
  ) {
    setDraftPlans((prev) => ({
      ...prev,
      [planKey]: {
        ...prev[planKey],
        [field]: value,
      },
    }));
    setPlansNotice(null);
  }

  function updatePlanFeature(planKey: PlanKey, featureKey: keyof PlanFeatures, enabled: boolean) {
    setDraftPlans((prev) => ({
      ...prev,
      [planKey]: {
        ...prev[planKey],
        features: {
          ...prev[planKey].features,
          [featureKey]: enabled,
        },
      },
    }));
    setPlansNotice(null);
  }

  async function handleSavePlans() {
    if (savingPlans) return;
    setSavingPlans(true);
    setPlansError(null);
    setPlansNotice(null);
    try {
      const saved = await savePlatformPlans(draftPlans, user);
      setSavedPlans(clonePlansConfig(saved));
      setDraftPlans(clonePlansConfig(saved));
      onPlansSaved?.(saved);
      setPlansNotice('Free Plan and Pro Plan settings updated live.');
      window.setTimeout(() => setPlansNotice(null), 3500);
    } catch (err) {
      setPlansError(err instanceof Error ? err.message : 'Could not save plan settings');
    } finally {
      setSavingPlans(false);
    }
  }

  function handleResetDefaultPlans() {
    setDraftPlans(clonePlansConfig(DEFAULT_PLATFORM_PLANS));
    setPlansNotice(null);
  }

  const inputClass =
    'w-full min-h-[44px] px-3 py-1.5 text-sm bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors';

  function renderPlanEditorCard(planKey: PlanKey) {
    const plan = draftPlans[planKey];
    const isPro = planKey === 'pro';

    return (
      <section
        key={planKey}
        className={`bg-white dark:bg-[#13161D] border rounded-2xl overflow-hidden flex flex-col ${
          isPro
            ? 'border-amber-500/45 dark:border-amber-400/35 shadow-[0_6px_24px_rgba(245,158,11,0.08)] dark:shadow-none'
            : 'border-[#E5E3DC] dark:border-white/[0.08]'
        }`}
      >
        <div
          className={`px-4 py-3.5 border-b flex items-center justify-between gap-3 ${
            isPro
              ? 'bg-[#141720] dark:bg-[#1B1F29] border-white/[0.08] text-[#F5F3EE]'
              : 'bg-[#F5F4F0] dark:bg-[#1B1F29]/60 border-[#EFECE6] dark:border-white/[0.06] text-[#141720] dark:text-[#F5F3EE]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                isPro
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08]'
              }`}
            >
              {isPro ? <Crown className="w-4 h-4" /> : <Store className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight truncate">
                {plan.name || (isPro ? 'Pro Plan' : 'Free Plan')}
              </p>
              <p
                className={`text-[11px] truncate ${
                  isPro ? 'text-[#C8CCD6]' : 'text-[#646873] dark:text-[#9499A6]'
                }`}
              >
                {isPro ? 'Paid tier settings' : 'Default starter tier settings'}
              </p>
            </div>
          </div>
          <span
            className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold tracking-wider uppercase shrink-0 ${
              isPro
                ? 'bg-amber-500 text-[#0B0D11]'
                : 'bg-[#ECEAE3] dark:bg-[#13161D] text-[#4A4E59] dark:text-[#C8CCD6]'
            }`}
          >
            {plan.badgeText || (isPro ? 'PRO' : 'FREE')}
          </span>
        </div>

        <div className="p-4 space-y-4">
          {/* Identity & Tagline */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                Plan Name
              </label>
              <input
                type="text"
                maxLength={40}
                value={plan.name}
                onChange={(e) => updatePlanField(planKey, 'name', e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                Badge Label
              </label>
              <input
                type="text"
                maxLength={16}
                value={plan.badgeText}
                onChange={(e) => updatePlanField(planKey, 'badgeText', e.target.value)}
                className={`${inputClass} font-mono uppercase`}
              />
            </div>
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                Short Description
              </label>
              <input
                type="text"
                maxLength={140}
                value={plan.tagline}
                onChange={(e) => updatePlanField(planKey, 'tagline', e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {/* Pricing */}
          <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06]">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] mb-2.5">
              Pricing (MMK)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Monthly (Ks)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000000}
                  step={500}
                  value={plan.monthlyPriceMmk}
                  onChange={(e) =>
                    updatePlanField(
                      planKey,
                      'monthlyPriceMmk',
                      Math.max(0, Math.round(Number(e.target.value) || 0))
                    )
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Yearly (Ks)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100000000}
                  step={1000}
                  value={plan.yearlyPriceMmk}
                  onChange={(e) =>
                    updatePlanField(
                      planKey,
                      'yearlyPriceMmk',
                      Math.max(0, Math.round(Number(e.target.value) || 0))
                    )
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Lifetime (Ks)
                </label>
                <input
                  type="number"
                  min={0}
                  max={500000000}
                  step={5000}
                  value={plan.lifetimePriceMmk}
                  onChange={(e) =>
                    updatePlanField(
                      planKey,
                      'lifetimePriceMmk',
                      Math.max(0, Math.round(Number(e.target.value) || 0))
                    )
                  }
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>
          </div>

          {/* Quotas & Limits */}
          <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2.5">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
              Usage Limits
            </p>
            <div className="space-y-2">
              {QUOTA_FIELDS.map((quota) => {
                const value = plan[quota.key];
                const isUnlimited = value < 0;
                return (
                  <div
                    key={quota.key}
                    className="p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {quota.label}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updatePlanField(
                            planKey,
                            quota.key,
                            isUnlimited ? quota.defaultIfFinite : -1
                          )
                        }
                        className={`h-8 inline-flex items-center gap-1 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                          isUnlimited
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        <InfinityIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>Unlimited</span>
                      </button>

                      {!isUnlimited && (
                        <input
                          type="number"
                          min={0}
                          max={10000}
                          value={value}
                          onChange={(e) =>
                            updatePlanField(
                              planKey,
                              quota.key,
                              Math.max(0, Math.round(Number(e.target.value) || 0))
                            )
                          }
                          aria-label={quota.label}
                          className="w-20 h-8 px-2 text-xs font-mono font-bold text-center tabular-nums bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] border border-[#E5E3DC] dark:border-white/[0.08] rounded-lg focus:outline-none focus:border-amber-500"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Feature Toggles */}
          <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2.5">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
              Feature Controls
            </p>
            <div className="space-y-2">
              {FEATURE_LABELS.map((feat) => {
                const enabled = plan.features[feat.key];
                return (
                  <button
                    key={feat.key}
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => updatePlanFeature(planKey, feat.key, !enabled)}
                    className="w-full p-2.5 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] flex items-center justify-between gap-3 text-left cursor-pointer hover:border-amber-500/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {feat.label}
                      </p>
                      <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate mt-0.5">
                        {feat.desc}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 ${
                        enabled ? 'bg-emerald-600 justify-end' : 'bg-[#D8D4CA] dark:bg-white/20 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs block" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    );
  }

  const manageUserBottomSheet = (
    <BottomSheet
      open={Boolean(editingUser)}
      onClose={() => setEditingUser(null)}
      maxWidthClass="sm:max-w-lg"
      handleStyle="bar"
      ariaLabel="Manage User Subscription"
    >
      {editingUser && (
        <>
          <div
            data-sheet-drag-handle="true"
            className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
          >
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                Manage Owner Plan
              </h3>
              <p className="text-[11px] font-mono text-[#646873] dark:text-[#9499A6] truncate">
                {editingUser.uid}
              </p>
            </div>
            <button
              type="button"
              aria-label={t.close}
              onClick={() => setEditingUser(null)}
              className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSaveUser} className="flex-1 flex flex-col overflow-hidden">
            <div className="p-5 overflow-y-auto overscroll-contain space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                    User Name (Google Name)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    placeholder="e.g. Kyaw Zin"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] mb-1">
                    Gmail Address
                  </label>
                  <input
                    type="email"
                    maxLength={160}
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="owner@gmail.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
                  Subscription Plan (Free or Pro)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {(['free', 'pro'] as const).map((pKey) => {
                    const plan = savedPlans[pKey];
                    const selected = editPlan === pKey;
                    return (
                      <button
                        key={pKey}
                        type="button"
                        onClick={() => setEditPlan(pKey)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selected
                            ? pKey === 'pro'
                              ? 'bg-amber-500/12 border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/20'
                              : 'bg-[#141720]/5 dark:bg-white/[0.06] border-[#141720] dark:border-amber-400'
                            : 'bg-[#F5F4F0] dark:bg-[#1B1F29] border-[#E5E3DC] dark:border-white/[0.08]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                            {plan.name}
                          </span>
                          {pKey === 'pro' && (
                            <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                          )}
                        </div>
                        <p className="font-mono text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mt-1">
                          {plan.monthlyPriceMmk === 0
                            ? 'Free'
                            : `${plan.monthlyPriceMmk.toLocaleString('en-US')} Ks/mo`}
                          {plan.lifetimePriceMmk > 0
                            ? ` · ${plan.lifetimePriceMmk.toLocaleString('en-US')} Ks lifetime`
                            : ''}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {editPlan === 'pro' && (
                <div className="p-3.5 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
                      <CalendarClock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      <span>Pro Plan Validity</span>
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      {editExpiresMs ? formatShortDate(editExpiresMs) : 'Lifetime (No Expiry)'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => addProDays(30)}
                      className="h-8 px-2.5 text-[11px] font-semibold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg cursor-pointer"
                    >
                      +30 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => addProDays(90)}
                      className="h-8 px-2.5 text-[11px] font-semibold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg cursor-pointer"
                    >
                      +90 Days
                    </button>
                    <button
                      type="button"
                      onClick={() => addProDays(365)}
                      className="h-8 px-2.5 text-[11px] font-semibold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg cursor-pointer"
                    >
                      +1 Year
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditExpiresMs(null)}
                      className="h-8 px-2.5 text-[11px] font-semibold bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg cursor-pointer"
                    >
                      Lifetime
                    </button>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                      Or pick exact expiry date
                    </label>
                    <input
                      type="date"
                      value={toDateInputValue(editExpiresMs)}
                      onChange={(e) => {
                        if (!e.target.value) {
                          setEditExpiresMs(null);
                          return;
                        }
                        const endOfDay = new Date(`${e.target.value}T23:59:59`).getTime();
                        setEditExpiresMs(Number.isFinite(endOfDay) ? endOfDay : null);
                      }}
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
                  Account Status
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditStatus('active')}
                    className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                      editStatus === 'active'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35'
                        : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Active</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditStatus('suspended')}
                    className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                      editStatus === 'suspended'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35'
                        : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#9499A6] border-[#E5E3DC] dark:border-white/[0.08]'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Suspended</span>
                  </button>
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6]">
                    Admin Note (Payment ref / Remark)
                  </label>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['KPay #', 'Wave #', 'Free Trial'] as const).map((prefix) => (
                      <button
                        key={prefix}
                        type="button"
                        onClick={() =>
                          setEditNote((prev) =>
                            prev.trim().startsWith(prefix) ? prev : `${prefix}${prev.trim() ? ` ${prev.trim()}` : ''}`
                          )
                        }
                        className="px-2 py-0.5 rounded-md border border-[#E5E3DC] dark:border-white/[0.1] bg-[#F5F4F0] dark:bg-[#1B1F29] hover:border-amber-500/50 text-[10px] font-bold text-[#4A4E59] dark:text-[#C8CCD6] transition-colors cursor-pointer"
                      >
                        + {prefix}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  maxLength={240}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="e.g. KPay #48291 verified for 3 months Pro"
                  className={inputClass}
                />
              </div>

              {isPrimaryViewer && !editingUser.isPrimaryAdmin && (
                <div className="p-3.5 rounded-2xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] flex items-center gap-1.5">
                      <ShieldCheck
                        className={`w-4 h-4 shrink-0 ${
                          editingUser.hasAdminAccess
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-[#646873] dark:text-[#9499A6]'
                        }`}
                      />
                      <span>
                        {editingUser.hasAdminAccess
                          ? 'Admin Console Access Enabled'
                          : 'Admin Console Access'}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#646873] dark:text-[#9499A6] mt-0.5">
                      {editingUser.hasAdminAccess
                        ? 'This user can open Admin Console to manage user plans & Free/Pro settings.'
                        : 'Grant Admin Access so this user can manage plans & users.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={togglingUserAdmin}
                    onClick={() => void handleToggleEditingUserAdmin()}
                    className={`h-9 px-3 text-xs font-bold rounded-xl inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                      editingUser.hasAdminAccess
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 hover:bg-rose-500/25'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {editingUser.hasAdminAccess ? (
                      <>
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>{togglingUserAdmin ? 'Revoking...' : 'Revoke Admin'}</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{togglingUserAdmin ? 'Granting...' : 'Grant Admin Access'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {editingUser.shops.length > 0 && (
                <div className="p-3 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                    Owned Shops ({editingUser.shops.length})
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {editingUser.shops.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-xs font-semibold text-[#141720] dark:text-[#F5F3EE]"
                      >
                        <Store className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>{s.name}</span>
                        {(s.city || s.cuisine) && (
                          <span className="text-[11px] font-normal text-[#646873] dark:text-[#9499A6]">
                            ({s.city || s.cuisine})
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {userError && (
                <p className="text-xs text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl p-3">
                  {userError}
                </p>
              )}
            </div>

            <div className="px-5 py-4 pb-safe border-t border-[#EFECE6] dark:border-white/[0.06] bg-[#F5F4F0] dark:bg-[#0B0D11] flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:bg-[#ECEAE3] rounded-xl cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                disabled={savingUser}
                className="flex-1 min-h-[46px] px-4 py-2.5 text-sm font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
              >
                {savingUser ? t.saving : t.saveChanges}
              </button>
            </div>
          </form>
        </>
      )}
    </BottomSheet>
  );

  if (chatPageOpen) {
    return (
      <>
        <AdminChatPage
          user={user}
          isPrimaryViewer={isPrimaryViewer}
          themeMode={themeMode}
          onChangeTheme={onChangeTheme}
          onBackToAdminDashboard={() => setChatPageOpen(false)}
          onSwitchToOwnerView={onSwitchToOwnerView}
          onSignOut={onSignOut}
          users={users}
          savedPlans={savedPlans}
          chatRooms={visibleChatRooms}
          chatMessagesByRoom={chatMessagesByRoom}
          selectedCustomerUid={
            selectedChatCustomerUid === user.uid ? null : selectedChatCustomerUid
          }
          onSelectCustomerUid={(uid) =>
            setSelectedChatCustomerUid(uid && uid !== user.uid ? uid : null)
          }
          chatLastSeenByRoom={chatLastSeenByRoom}
          onMarkRoomSeen={markRoomSeen}
          onClearRoomSeen={clearRoomSeen}
          onManageUser={openManageUser}
          onRefreshUsers={() => loadAll(true)}
        />
        {manageUserBottomSheet}
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F5F4F0] dark:bg-[#0B0D11] text-[#141720] dark:text-[#F5F3EE] flex flex-col">
      {/* Top Zone: Header stays pinned until the Search & Filter bar collides and pushes it up */}
      <div className="relative shrink-0">
        <header className="sticky top-0 z-20 bg-white/92 dark:bg-[#13161D]/92 backdrop-blur-xl border-b border-[#E5E3DC] dark:border-white/[0.08] px-3.5 sm:px-6 lg:px-8 pt-safe">
          <div className="max-w-[1200px] mx-auto h-14 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img src="/icon.svg?v=3" alt={t.brand} className="w-8 h-8 rounded-xl shrink-0 shadow-xs" />
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display text-sm sm:text-base font-extrabold tracking-tight truncate">
                  {t.brand}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#141720] dark:bg-amber-400 text-amber-400 dark:text-[#0B0D11] font-mono text-[10px] font-bold tracking-wider uppercase shrink-0">
                  ADMIN
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onSwitchToOwnerView}
                className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="hidden sm:inline">Owner View</span>
                <span className="sm:hidden">Shop</span>
              </button>
            </div>
          </div>
        </header>

        <div className="w-full max-w-[1200px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-2 space-y-4">
          {/* Title + KPI Summary */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight">
                {t.adminConsoleTitle}
              </h1>
              <p className="text-xs sm:text-sm text-[#646873] dark:text-[#9499A6] mt-0.5">
                Manage owner accounts and dynamically tune Free Plan &amp; Pro Plan limits, features, and analytics.
              </p>
            </div>

            <button
              type="button"
              disabled={refreshing || loading}
              onClick={() => void loadAll(true)}
              className="self-start sm:self-auto h-9 inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {/* KPI Cards */}
          <AdminKpiGrid
            totalUsers={stats.totalUsers}
            proUsers={stats.proUsers}
            freeUsers={stats.freeUsers}
            suspendedUsers={stats.suspendedUsers}
            totalShopsFallback={stats.totalShops}
            proPlanName={savedPlans.pro.name}
            totals={platformTotals}
            metricsLoading={metricsLoading}
          />

          {/* Primary Navigation Tabs + Dedicated Support Chat Page Launcher */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#ECEAE3] dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl w-full sm:max-w-lg">
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                <span className="truncate">Users</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'overview'
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span className="truncate">Overview</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('plans')}
                className={`min-h-[42px] inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer ${
                  activeTab === 'plans'
                    ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11] shadow-xs'
                    : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                <span className="truncate">Plans</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setChatPageOpen(true)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-amber-400 hover:opacity-92 rounded-2xl transition-opacity cursor-pointer shrink-0"
            >
              <MessageSquare className="w-4 h-4 text-amber-400 dark:text-[#0B0D11] shrink-0" />
              <span>Open Support Chat Desk ({visibleChatRooms.length})</span>
              {waitingChatCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono text-[10px] font-bold leading-none">
                  {waitingChatCount} new
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      <main className="flex-1 w-full max-w-[1200px] mx-auto px-3.5 sm:px-6 lg:px-8 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:pb-[max(3rem,env(safe-area-inset-bottom))] space-y-4">
        <div className="space-y-4">
          {loadError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
              {loadError}
            </div>
          )}

          {loading ? (
            <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-10 flex items-center justify-center gap-2.5 text-sm text-[#646873] dark:text-[#9499A6]">
              <div className="w-4 h-4 rounded-full border-2 border-[#D8D4CA] dark:border-white/15 border-t-amber-500 animate-spin" />
              <span>Loading platform data...</span>
            </div>
          ) : activeTab === 'overview' ? (
            <AdminOverviewTab
              users={users}
              totals={platformTotals}
              metricsLoading={metricsLoading}
              onSelectUser={(u) => setDetailUser(u)}
              onViewMenu={(u, shopId) => setMenuViewerState({ user: u, shopId: shopId || null })}
              onFilterUsersBy={(next) => {
                if (next.userFilter) setUserFilter(next.userFilter);
                if (next.activityFilter) setActivityFilter(next.activityFilter);
                else setActivityFilter('all');
                if (next.setupFilter) setSetupFilter(next.setupFilter);
                else setSetupFilter('all');
                setActiveTab('users');
              }}
            />
          ) : activeTab === 'users' ? (
          <section className="min-h-[calc(100dvh-2rem)] space-y-2.5">
            {/* Search & Filters (pushes Header out on collision and pins in its place) */}
            <div className="sticky top-0 z-20 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06] flex flex-col lg:flex-row lg:items-center justify-between gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, Gmail, or shop..."
                  aria-label="Search name, Gmail, or shop"
                  className="w-full h-9 pl-9 pr-8 text-xs bg-white dark:bg-[#13161D] text-[#141720] dark:text-[#F5F3EE] placeholder:text-[#7C808B] dark:placeholder:text-[#7A808E] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl focus:outline-none focus:border-amber-500 dark:focus:border-amber-400 transition-colors"
                />
                {search && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearch('')}
                    className="w-6 h-6 rounded-lg text-[#7C808B] hover:text-[#141720] dark:hover:text-[#F5F3EE] hover:bg-[#ECEAE3] dark:hover:bg-[#1B1F29] flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'pro', label: 'Pro' },
                    { id: 'free', label: 'Free' },
                    { id: 'admins', label: 'Admins' },
                    { id: 'suspended', label: 'Suspended' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setUserFilter(item.id)}
                    className={`h-8 px-2.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                      userFilter === item.id
                        ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                        : 'bg-white dark:bg-[#13161D] text-[#646873] dark:text-[#9499A6] border border-[#E5E3DC] dark:border-white/[0.08] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                {isPrimaryViewer && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminAccessError(null);
                      setAdminAccessNotice(null);
                      setAdminModalOpen(true);
                    }}
                    className="h-8 inline-flex items-center gap-1.5 px-2.5 text-xs font-bold text-[#F5F3EE] dark:text-[#0B0D11] bg-[#141720] dark:bg-emerald-400 hover:opacity-90 rounded-lg whitespace-nowrap transition-opacity cursor-pointer shrink-0 tabular-nums"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span>Admin Access ({stats.adminCount})</span>
                  </button>
                )}
              </div>
            </div>

            {/* Compact Activity, Setup & Policy Compliance Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-1">
                  <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                    Activity:
                  </span>
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'active_24h', label: '24h' },
                      { id: 'active_7d', label: '7d' },
                      { id: 'inactive', label: 'Inactive 30d+' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActivityFilter(item.id)}
                      className={`h-7 px-2 text-[11px] font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                        activityFilter === item.id
                          ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                          : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {setupFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSetupFilter('all')}
                    className="h-8 inline-flex items-center gap-1 px-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-200 cursor-pointer"
                  >
                    <span>Setup: {setupFilter.replace(/_/g, ' ')}</span>
                    <X className="w-3 h-3" />
                  </button>
                )}

                <div className="inline-flex items-center gap-1 bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-xl p-1">
                  <span className="px-2 text-[10px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                    Compliance v{CURRENT_POLICY_VERSION}:
                  </span>
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'up_to_date', label: 'Up-to-date' },
                      { id: 'needs_reconsent', label: 'Needs Re-consent' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setComplianceFilter(item.id)}
                      className={`h-7 px-2.5 text-[11px] font-semibold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                        complianceFilter === item.id
                          ? 'bg-[#141720] dark:bg-amber-400 text-[#F5F3EE] dark:text-[#0B0D11]'
                          : 'text-[#646873] dark:text-[#9499A6] hover:text-[#141720] dark:hover:text-[#F5F3EE]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const deletableInactive = filteredUsers.filter(isAccountDeletable);
                  if (deletableInactive.length === 0) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDeleteUids(new Set(deletableInactive.map((u) => u.uid)));
                      }}
                      className="h-8 px-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/25 text-[11px] font-bold text-rose-700 dark:text-rose-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3 shrink-0" />
                      <span>Select 30d+ Inactive Free ({deletableInactive.length})</span>
                    </button>
                  );
                })()}
                <span className="text-[11px] font-mono text-[#646873] dark:text-[#9499A6] tabular-nums whitespace-nowrap">
                  Showing {filteredUsers.length} of {users.length}
                </span>
              </div>
            </div>

            {selectedDeleteUids.size > 0 && (
              <div className="px-3.5 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-rose-800 dark:text-rose-200">
                  {selectedDeleteUids.size} inactive Free account{selectedDeleteUids.size === 1 ? '' : 's'} selected (same Gmail can re-register fresh)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedDeleteUids(new Set())}
                    className="h-7 px-2.5 rounded-lg bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenDeleteTargets(users.filter((u) => selectedDeleteUids.has(u.uid)))
                    }
                    className="h-7 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete Selected ({selectedDeleteUids.size})</span>
                  </button>
                </div>
              </div>
            )}

            {deleteResultNotice && (
              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{deleteResultNotice.text}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDeleteResultNotice(null)}
                    aria-label="Dismiss"
                    className="w-6 h-6 rounded-lg hover:bg-emerald-500/15 flex items-center justify-center cursor-pointer text-emerald-800 dark:text-emerald-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {deleteResultNotice.warnings.length > 0 && (
                  <ul className="list-disc pl-5 text-[11px] text-amber-800 dark:text-amber-200 space-y-0.5">
                    {deleteResultNotice.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {filteredUsers.length === 0 ? (
              <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-8 text-center text-sm text-[#646873] dark:text-[#9499A6]">
                No matching owner accounts found.
              </div>
            ) : (
              <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl overflow-hidden mb-6 sm:mb-8">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="bg-[#F5F4F0] dark:bg-[#1B1F29]/70 border-b border-[#EFECE6] dark:border-white/[0.06] text-[10px] lg:text-[11px] font-bold uppercase tracking-wider text-[#646873] dark:text-[#9499A6]">
                        <th className="pl-3.5 pr-1 py-2 lg:pl-4 lg:py-2.5 w-8">
                          <span className="sr-only">Select</span>
                        </th>
                        <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap">
                          User (Name &amp; Gmail)
                        </th>
                        <th className="px-3 py-2 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                          Active
                        </th>
                        <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                          Owned Shops
                        </th>
                        <th className="px-3 py-2 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                          Menu / Links / Tables / Img
                        </th>
                        <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                          Plan &amp; Status
                        </th>
                        <th className="px-3.5 py-2 lg:px-4 lg:py-2.5 font-bold whitespace-nowrap text-right">
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#EFECE6] dark:divide-white/[0.06]">
                      {filteredUsers.map((u) => {
                        const hasRealName = Boolean(
                          u.displayName &&
                            u.displayName !== 'Pending Google Sign-In' &&
                            u.displayName !== 'Shop Owner'
                        );
                        const initial = (hasRealName ? u.displayName : u.email || 'U')
                          .trim()
                          .charAt(0)
                          .toUpperCase();
                        const isPro = u.effectivePlan === 'pro';
                        const isSuspended = u.status === 'suspended';
                        const isUserAdmin = u.hasAdminAccess;
                        const showChatButton = u.uid !== user.uid && !u.hasAdminAccess;

                        const canDelete = isAccountDeletable(u);
                        const isSelected = selectedDeleteUids.has(u.uid);

                        return (
                          <tr
                            key={u.uid}
                            className={`transition-colors ${
                              isSelected
                                ? 'bg-rose-500/5 hover:bg-rose-500/8'
                                : 'hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02]'
                            }`}
                          >
                            {/* 0. Manual Cleanup Selection Checkbox */}
                            <td className="pl-3.5 pr-1 py-2.5 lg:pl-4 w-8">
                              {canDelete ? (
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectDeleteUid(u.uid)}
                                  aria-label={`Select ${u.email || u.displayName || u.uid} for deletion`}
                                  className="w-3.5 h-3.5 rounded accent-rose-600 cursor-pointer"
                                />
                              ) : null}
                            </td>

                            {/* 1. User Identity (Single Line) */}
                            <td className="px-3.5 py-2.5 lg:px-4 whitespace-nowrap">
                              <div className="flex items-center gap-2.5">
                                <div
                                  className={`w-7 h-7 rounded-full font-display text-[11px] font-extrabold flex items-center justify-center shrink-0 ${
                                    isSuspended
                                      ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                      : isUserAdmin
                                        ? 'bg-emerald-600 text-white'
                                        : isPro
                                          ? 'bg-amber-500 text-[#0B0D11]'
                                          : 'bg-[#141720] dark:bg-[#1B1F29] text-[#F5F3EE]'
                                  }`}
                                >
                                  {initial}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <span
                                    className={`text-xs font-bold leading-[1.7] ${
                                      hasRealName
                                        ? 'text-[#141720] dark:text-[#F5F3EE]'
                                        : 'text-[#646873] dark:text-[#9499A6] italic'
                                    }`}
                                  >
                                    {hasRealName ? u.displayName : 'Pending Sign-In'}
                                  </span>

                                  {isUserAdmin && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 font-mono text-[9px] font-bold uppercase leading-none shrink-0">
                                      {u.isPrimaryAdmin ? 'PRIMARY ADMIN' : 'ADMIN'}
                                    </span>
                                  )}

                                  <span className="text-[#C8C4BA] dark:text-white/20 text-xs">
                                    ·
                                  </span>

                                  {u.email ? (
                                    <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] lg:max-w-[200px] lg:truncate">
                                      {u.email}
                                    </span>
                                  ) : (
                                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                                      Gmail not synced
                                    </span>
                                  )}
                                </div>
                              </div>
                            </td>

                            {/* 1b. Activity Status */}
                            <td className="px-3 py-2.5 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                              {metricsByUserId[u.uid] ? (
                                <ActivityStatusBadge
                                  bucket={metricsByUserId[u.uid].activityBucket}
                                  lastActiveMs={metricsByUserId[u.uid].lastActiveAtMs}
                                  compact
                                />
                              ) : metricsLoading ? (
                                <span className="text-[10px] font-mono text-[#7C808B]">…</span>
                              ) : (
                                <span className="text-[10px] font-mono text-[#7C808B]">—</span>
                              )}
                            </td>

                            {/* 2. Owned Shops (Single Line) */}
                            <td className="px-3.5 py-2.5 lg:px-4 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                              <div className="flex items-center gap-1.5">
                                <Store className="w-3.5 h-3.5 text-[#7C808B] dark:text-[#7A808E] shrink-0" />
                                {u.shops.length > 0 ? (
                                  <span className="text-xs font-semibold text-[#141720] dark:text-[#F5F3EE] py-0.5 leading-[1.7] lg:max-w-[180px] lg:truncate">
                                    {u.shops.map((s) => s.name).join(' · ')}
                                    {u.shops.length > 1 && (
                                      <span className="ml-1 font-mono text-[10px] font-medium text-[#7C808B] dark:text-[#7A808E] tabular-nums">
                                        ({u.shops.length})
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span className="text-xs text-[#7C808B] dark:text-[#7A808E]">
                                    No shops
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 2b. Compact Resource Counts */}
                            <td className="px-3 py-2.5 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                              {metricsByUserId[u.uid] ? (
                                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-[#4A4E59] dark:text-[#C8CCD6]">
                                  {u.shops.length > 0 ? (
                                    <button
                                      type="button"
                                      title="View Menu Items (Read-Only)"
                                      onClick={() => setMenuViewerState({ user: u })}
                                      className="hover:text-emerald-600 dark:hover:text-emerald-400 underline decoration-dotted underline-offset-2 cursor-pointer"
                                    >
                                      <b>{metricsByUserId[u.uid].menuTotal}</b>m
                                    </button>
                                  ) : (
                                    <span title="Menu Items">
                                      <b>{metricsByUserId[u.uid].menuTotal}</b>m
                                    </span>
                                  )}
                                  <span className="text-[#C8C4BA] dark:text-white/20">·</span>
                                  <span title="Order Links">
                                    <b>{metricsByUserId[u.uid].linksTotal}</b>l
                                  </span>
                                  <span className="text-[#C8C4BA] dark:text-white/20">·</span>
                                  <span title="Dining Tables">
                                    <b>{metricsByUserId[u.uid].tablesTotal}</b>t
                                  </span>
                                  <span className="text-[#C8C4BA] dark:text-white/20">·</span>
                                  <span title="Menu Images (Dish Photos / Uploaded Gallery)">
                                    <b>{metricsByUserId[u.uid].menuWithImage}</b>p
                                    {metricsByUserId[u.uid].galleryImagesCount +
                                      metricsByUserId[u.uid].rootGalleryImagesCount >
                                      0 && (
                                      <span className="text-[10px] text-rose-600 dark:text-rose-400">
                                        +{metricsByUserId[u.uid].galleryImagesCount +
                                          metricsByUserId[u.uid].rootGalleryImagesCount}
                                      </span>
                                    )}
                                  </span>
                                </div>
                              ) : metricsLoading ? (
                                <span className="text-[10px] font-mono text-[#7C808B]">…</span>
                              ) : (
                                <span className="text-[10px] font-mono text-[#7C808B]">—</span>
                              )}
                            </td>

                            {/* 3. Plan, Expiry & Note (Single Line) */}
                            <td className="px-3.5 py-2.5 lg:px-4 whitespace-nowrap border-l border-[#EFECE6] dark:border-white/[0.06]">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase leading-none shrink-0 ${
                                    isPro
                                      ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                      : 'bg-[#F5F4F0] dark:bg-[#1B1F29] text-[#646873] dark:text-[#C8CCD6] border border-[#E5E3DC] dark:border-white/[0.08]'
                                  }`}
                                >
                                  {isPro ? savedPlans.pro.badgeText : savedPlans.free.badgeText}
                                </span>

                                {isSuspended && (
                                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-bold uppercase leading-none shrink-0 bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                                    SUSPENDED
                                  </span>
                                )}

                                {u.isExpired && (
                                  <span className="px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold leading-none shrink-0 bg-amber-500/10 text-amber-700 dark:text-amber-300">
                                    Expired
                                  </span>
                                )}

                                {u.plan === 'pro' && (
                                  <span className="text-[11px] font-medium text-[#646873] dark:text-[#9499A6] tabular-nums shrink-0">
                                    {u.expiresAtMs
                                      ? `· Until ${formatShortDate(u.expiresAtMs)}`
                                      : '· Lifetime'}
                                  </span>
                                )}

                                {u.policyAcceptedAtMs ? (
                                  <span
                                    title={`Policy Agreed · ${formatShortDate(u.policyAcceptedAtMs)}${u.policyVersion ? ` (v${u.policyVersion})` : ''}${u.policyLanguage ? ` · ${u.policyLanguage.toUpperCase()}` : ''}`}
                                    className={`inline-flex items-center gap-1 text-[11px] font-medium shrink-0 ${
                                      u.policyVersion === CURRENT_POLICY_VERSION
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    <span>
                                      ·{' '}
                                      {u.policyVersion === CURRENT_POLICY_VERSION
                                        ? `Policy v${u.policyVersion}`
                                        : `Needs Re-consent (v${u.policyVersion || 'legacy'})`}
                                    </span>
                                    {u.policyLanguage && (
                                      <span className="px-1 py-0.5 rounded bg-[#ECEAE3] dark:bg-[#1B1F29] text-[#4A4E59] dark:text-[#C8CCD6] font-mono text-[9px] font-bold uppercase leading-none">
                                        {u.policyLanguage}
                                      </span>
                                    )}
                                  </span>
                                ) : (
                                  <span
                                    title="Merchant has not confirmed the latest policy agreement yet"
                                    className="text-[11px] font-medium text-amber-700 dark:text-amber-300 shrink-0"
                                  >
                                    · Needs Re-consent
                                  </span>
                                )}

                                {u.adminNote && (
                                  <span
                                    title={u.adminNote}
                                    className="inline-block max-w-[190px] truncate align-bottom text-[11px] text-amber-700 dark:text-amber-300/95 italic"
                                  >
                                    · {u.adminNote}
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 4. Compact Minimalist Action Buttons */}
                            <td className="px-3.5 py-2.5 lg:px-4 whitespace-nowrap text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {u.shops.length > 0 && (
                                  <button
                                    type="button"
                                    title="View restaurant menu (Read-Only)"
                                    onClick={() => setMenuViewerState({ user: u })}
                                    className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-emerald-500/45 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <UtensilsCrossed className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    <span className="hidden xl:inline">Menu</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  title="View activity & shop stats"
                                  onClick={() => setDetailUser(u)}
                                  className="h-7 px-2 inline-flex items-center gap-1 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Eye className="w-3 h-3 text-[#646873] dark:text-[#9499A6] shrink-0" />
                                  <span className="hidden xl:inline">Stats</span>
                                </button>
                                {showChatButton && (
                                  <button
                                    type="button"
                                    onClick={() => openChatWithCustomer(u.uid)}
                                    className="h-7 px-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                                  >
                                    <MessageSquare className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                                    <span>Chat</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openManageUser(u)}
                                  className="h-7 px-2.5 inline-flex items-center text-[11px] font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] rounded-lg transition-all cursor-pointer whitespace-nowrap"
                                >
                                  Manage Plan
                                </button>
                                {canDelete && (
                                  <button
                                    type="button"
                                    title="Permanently delete account & database records"
                                    aria-label={`Delete ${u.email || u.displayName || u.uid}`}
                                    onClick={() => handleOpenDeleteTargets([u])}
                                    className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 transition-colors cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        ) : (
          /* Tab 2: Dynamic 2-Plan Settings (Free Plan & Pro Plan ONLY) */
          <section className="min-h-[calc(100dvh-2rem)] space-y-3">
            <div className="sticky top-0 z-20 -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 bg-[#F5F4F0]/92 dark:bg-[#0B0D11]/92 backdrop-blur-xl border-b border-[#E5E3DC]/60 dark:border-white/[0.06]">
              <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                    Dynamic 2-Plan Configuration (Free &amp; Pro Only)
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#646873] dark:text-[#9499A6] mt-0.5">
                    Adjust pricing, shop/table/dish/photo limits, and feature flags. Saved changes take effect live across all accounts.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingPlans}
                    onClick={handleResetDefaultPlans}
                    className="h-10 inline-flex items-center gap-1.5 px-3 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/40 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Defaults</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingPlans || !plansDirty}
                    onClick={() => void handleSavePlans()}
                    className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-bold text-[#0B0D11] bg-amber-500 hover:bg-amber-400 active:scale-[0.98] disabled:opacity-50 rounded-xl transition-all cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingPlans ? t.saving : 'Save Plans Live'}</span>
                  </button>
                </div>
              </div>
            </div>

            {plansNotice && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{plansNotice}</span>
              </div>
            )}

            {plansError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
                {plansError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {renderPlanEditorCard('free')}
              {renderPlanEditorCard('pro')}
            </div>

            {/* Official Myanmar Payment Channels (KBZPay & Wave Money) */}
            {(() => {
              const paymentChannels = sanitizePaymentChannels(draftPlans.paymentChannels);
              const updatePaymentChannel = (
                method: PaymentChannelMethod,
                patch: Partial<PaymentChannelConfig>
              ) => {
                setDraftPlans((prev) => {
                  const cur = sanitizePaymentChannels(prev.paymentChannels);
                  return {
                    ...prev,
                    paymentChannels: {
                      ...cur,
                      [method]: { ...cur[method], ...patch },
                    },
                  };
                });
              };
              const updatePaymentMeta = (
                patch: Partial<Pick<PlatformPaymentChannels, 'supportHoursNote' | 'verificationSlaNote'>>
              ) => {
                setDraftPlans((prev) => {
                  const cur = sanitizePaymentChannels(prev.paymentChannels);
                  return {
                    ...prev,
                    paymentChannels: {
                      ...cur,
                      ...patch,
                    },
                  };
                });
              };

              return (
                <div className="bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] rounded-2xl p-5 sm:p-6 space-y-5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <PaymentMethodBadge method="kpay" full />
                      <PaymentMethodBadge method="wave" full />
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#141720] dark:text-[#F5F3EE]">
                      Payment Channels (KBZPay &amp; Wave Money)
                    </h3>
                    <p className="text-xs text-[#646873] dark:text-[#9499A6] leading-relaxed">
                      Synced live to the Landing Page, Plan Comparison Sheet, and Owner Support Chat. Leave account name and phone number blank until ready—when blank, customers are safely told to confirm the official verified account inside Admin Support Chat before transferring.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {(['kpay', 'wave'] as const).map((method) => {
                      const cfg = paymentChannels[method];
                      const title = method === 'kpay' ? 'KBZPay (KPay)' : 'Wave Money (WavePay)';
                      return (
                        <div
                          key={method}
                          className="rounded-2xl border border-[#E5E3DC] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#181C24]/70 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-sm font-bold text-[#141720] dark:text-[#F5F3EE]">
                              {title}
                            </span>
                            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#4A4E59] dark:text-[#C8CCD6] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={cfg.enabled}
                                onChange={(e) =>
                                  updatePaymentChannel(method, { enabled: e.target.checked })
                                }
                                className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                              />
                              <span>{cfg.enabled ? 'Enabled' : 'Hidden'}</span>
                            </label>
                          </div>

                          <div className="space-y-2.5">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                                Official Account Name
                              </label>
                              <input
                                type="text"
                                maxLength={80}
                                value={cfg.accountName}
                                onChange={(e) =>
                                  updatePaymentChannel(method, { accountName: e.target.value })
                                }
                                placeholder="e.g. Simple Way Technology Co., Ltd."
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                                Official Phone Number
                              </label>
                              <input
                                type="text"
                                maxLength={40}
                                value={cfg.phoneNumber}
                                onChange={(e) =>
                                  updatePaymentChannel(method, { phoneNumber: e.target.value })
                                }
                                placeholder="Leave blank to ask customers to confirm in chat"
                                className={`${inputClass} font-mono`}
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                                Transfer Instruction Note
                              </label>
                              <input
                                type="text"
                                maxLength={160}
                                value={cfg.note}
                                onChange={(e) =>
                                  updatePaymentChannel(method, { note: e.target.value })
                                }
                                placeholder={DEFAULT_PAYMENT_CHANNELS[method].note}
                                className={inputClass}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E5E3DC] dark:border-white/[0.06]">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                        Verification SLA Note
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={paymentChannels.verificationSlaNote}
                        onChange={(e) =>
                          updatePaymentMeta({ verificationSlaNote: e.target.value })
                        }
                        placeholder={DEFAULT_PAYMENT_CHANNELS.verificationSlaNote}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                        Support Hours Note
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={paymentChannels.supportHoursNote}
                        onChange={(e) =>
                          updatePaymentMeta({ supportHoursNote: e.target.value })
                        }
                        placeholder={DEFAULT_PAYMENT_CHANNELS.supportHoursNote}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
          )}
        </div>
      </main>

      {manageUserBottomSheet}

      <AdminUserDetailSheet
        userSummary={detailUser}
        metrics={detailUser ? metricsByUserId[detailUser.uid] || null : null}
        onClose={() => setDetailUser(null)}
        onManagePlan={(u) => openManageUser(u)}
        onOpenChat={
          detailUser && detailUser.uid !== user.uid && !detailUser.hasAdminAccess
            ? (uid) => openChatWithCustomer(uid)
            : undefined
        }
        onRequestDelete={
          detailUser && isAccountDeletable(detailUser)
            ? (u) => handleOpenDeleteTargets([u])
            : undefined
        }
        onViewMenu={(u, shopId) => setMenuViewerState({ user: u, shopId })}
      />

      <AdminMenuViewerSheet
        userSummary={menuViewerState?.user || null}
        initialShopId={menuViewerState?.shopId || null}
        metrics={
          menuViewerState?.user ? metricsByUserId[menuViewerState.user.uid] || null : null
        }
        onClose={() => setMenuViewerState(null)}
      />

      <AdminDeleteAccountSheet
        targets={deleteTargets}
        metricsByUserId={metricsByUserId}
        deleting={deletingAccounts}
        progressLabel={deleteProgressLabel}
        errorMsg={deleteErrorMsg}
        onClose={() => {
          setDeleteTargets([]);
          setDeleteErrorMsg(null);
          setDeleteProgressLabel(null);
        }}
        onConfirm={() => void handleConfirmDeleteAccounts()}
      />

      {/* Grant & Manage Admin Access BottomSheet (Primary Admin Only) */}
      <BottomSheet
        open={adminModalOpen && isPrimaryViewer}
        onClose={() => setAdminModalOpen(false)}
        maxWidthClass="sm:max-w-lg"
        handleStyle="bar"
        ariaLabel="Manage Admin Access"
      >
        <div
          data-sheet-drag-handle="true"
          className="px-5 py-3.5 border-b border-[#EFECE6] dark:border-white/[0.06] flex items-center justify-between shrink-0 touch-none select-none cursor-grab active:cursor-grabbing"
        >
          <div className="min-w-0">
            <h3 className="text-base font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
              Admin Access Control
            </h3>
            <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
              Grant or revoke Admin Console access by Google account.
            </p>
          </div>
          <button
            type="button"
            aria-label={t.close}
            onClick={() => setAdminModalOpen(false)}
            className="w-9 h-9 rounded-xl bg-[#ECEAE3] dark:bg-[#1B1F29] hover:bg-[#E2DFD5] text-[#141720] dark:text-[#F5F3EE] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto overscroll-contain space-y-5">
          <form onSubmit={handleGrantAdminByForm} className="space-y-3">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
              Grant Admin Access to a User
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  User&apos;s Gmail *
                </label>
                <input
                  type="email"
                  required
                  value={grantEmail}
                  onChange={(e) => setGrantEmail(e.target.value)}
                  placeholder="example@gmail.com"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#646873] dark:text-[#9499A6] mb-1">
                  Display Name (Optional)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={grantName}
                  onChange={(e) => setGrantName(e.target.value)}
                  placeholder="e.g. Aye Aye"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Quick pick from existing synced users */}
            {users.some((u) => !u.hasAdminAccess && Boolean(u.email)) && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-[#646873] dark:text-[#9499A6]">
                  Quick select existing user:
                </p>
                <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                  {users
                    .filter((u) => !u.hasAdminAccess && Boolean(u.email))
                    .slice(0, 12)
                    .map((u) => (
                      <button
                        key={u.uid}
                        type="button"
                        onClick={() => {
                          setGrantEmail(u.email);
                          setGrantName(
                            u.displayName !== 'Pending Google Sign-In' ? u.displayName : ''
                          );
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.08] hover:border-amber-500/45 text-[11px] font-semibold text-[#141720] dark:text-[#F5F3EE] cursor-pointer transition-colors"
                      >
                        {u.displayName !== 'Pending Google Sign-In'
                          ? `${u.displayName} (${u.email})`
                          : u.email}
                      </button>
                    ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={savingAdminAccess}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>{savingAdminAccess ? 'Granting...' : 'Grant Admin Access'}</span>
            </button>
          </form>

          {adminAccessNotice && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{adminAccessNotice}</span>
            </div>
          )}

          {adminAccessError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-700 dark:text-rose-300">
              {adminAccessError}
            </div>
          )}

          {/* Active Admins List */}
          <div className="pt-3 border-t border-[#EFECE6] dark:border-white/[0.06] space-y-2.5">
            <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE]">
              Authorized Admins ({adminGrants.length + 1})
            </p>

            <div className="space-y-2">
              {/* Primary Admin */}
              <div className="p-3 rounded-xl bg-[#F5F4F0] dark:bg-[#1B1F29] border border-[#E5E3DC] dark:border-white/[0.06] flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                    {user.displayName || 'Primary Admin'}
                  </p>
                  <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                    {user.email}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-bold uppercase shrink-0">
                  PRIMARY
                </span>
              </div>

              {adminGrants.length === 0 ? (
                <p className="text-xs text-[#646873] dark:text-[#9499A6] py-1">
                  No additional users have been granted Admin Access yet.
                </p>
              ) : (
                adminGrants.map((grant) => (
                  <div
                    key={grant.docId}
                    className="p-3 rounded-xl bg-white dark:bg-[#13161D] border border-[#E5E3DC] dark:border-white/[0.08] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#141720] dark:text-[#F5F3EE] truncate">
                        {grant.displayName}
                      </p>
                      <p className="text-[11px] text-[#646873] dark:text-[#9499A6] truncate">
                        {grant.email || `UID: ${grant.uid}`}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={revokingKey === grant.docId}
                      onClick={() => void handleRevokeGrant(grant)}
                      className="h-8 px-2.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/25 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>{revokingKey === grant.docId ? 'Revoking...' : 'Revoke'}</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
