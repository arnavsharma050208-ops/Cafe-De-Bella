import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Coffee,
  Download,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  PenLine,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { MENU_CATEGORIES, type MenuCategory, type MenuItem } from '../data/cafeData';
import type { CafeSiteSettings } from '../types/cafeSettings';
import {
  changeAdminPassword,
  deleteAdminMenuItem,
  deleteAdminMessage,
  deleteAdminMoment,
  deleteAdminOrder,
  deleteAdminReservation,
  fetchAdminDashboard,
  fetchAdminStatus,
  loginAdmin,
  logoutAdmin,
  resetAdminMenu,
  saveAdminMenuItem,
  saveAdminSettings,
  setupAdminPassword,
  updateAdminOrderStatus,
  updateAdminReservationStatus,
  type AdminAuthStatus,
  type AdminDashboardData,
} from '../utils/cafeApi';
import { formatCurrency } from '../utils/currency';
import { formatPaymentMethod, formatServiceModeLabel } from '../types/order';
import type { AppPage } from '../utils/navigation';
import { ItemMedia } from '../components/ItemMedia';
import { AdminMenuEditorModal } from '../components/AdminMenuEditorModal';
import { AdminSeoDashboard } from '../components/AdminSeoDashboard';
import { CreateBlogModal } from '../components/CreateBlogModal';

type AdminTab = 'overview' | 'menu' | 'orders' | 'reservations' | 'messages' | 'moments' | 'seo' | 'settings';

interface AdminPageProps {
  onNavigate: (page: AppPage, blogSlug?: string) => void;
  onCatalogUpdated: (items: MenuItem[], settings?: CafeSiteSettings) => void;
}

export function AdminPage({ onNavigate, onCatalogUpdated }: AdminPageProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [dashboard, setDashboard] = useState<AdminDashboardData | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Menu filters & editor state
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [editingItem, setEditingItem] = useState<{ item: MenuItem | null; isNew: boolean } | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isWriteBlogOpen, setIsWriteBlogOpen] = useState(false);

  // Orders filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | 'Confirmed' | 'Preparing' | 'Ready'>('All');

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<CafeSiteSettings | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  // Password change state
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const flashNotice = useCallback((kind: 'success' | 'error', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => {
      setNotice((curr) => (curr?.text === text ? null : curr));
    }, 3500);
  }, []);

  const loadDashboard = useCallback(
    async (activeToken: string | null, mode: 'server' | 'static') => {
      setDataLoading(true);
      try {
        const res = await fetchAdminDashboard(activeToken, mode);
        if (!res.ok) {
          if (res.unauthorized) {
            setToken(null);
            setDashboard(null);
            setAuthError('Session expired. Please sign in again.');
          } else {
            flashNotice('error', res.error);
          }
          return;
        }
        setDashboard(res.data);
        setSettingsDraft(res.data.settings);
        onCatalogUpdated(res.data.items, res.data.settings);
      } finally {
        setDataLoading(false);
      }
    },
    [flashNotice, onCatalogUpdated]
  );

  useEffect(() => {
    let active = true;
    fetchAdminStatus().then((status) => {
      if (!active) return;
      setAuthStatus(status);
      setAuthLoading(false);
      if (status.mode === 'static') {
        loadDashboard(null, 'static');
      }
    });
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passwordInput.length < 8) {
      setAuthError('Choose a password of at least 8 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await setupAdminPassword(passwordInput);
      if (!res.ok) {
        setAuthError(res.error);
        return;
      }
      setToken(res.token);
      setPasswordInput('');
      setConfirmPasswordInput('');
      setAuthStatus({ mode: 'server', configured: true, source: 'claimed' });
      await loadDashboard(res.token, 'server');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await loginAdmin(passwordInput);
      if (!res.ok) {
        setAuthError(res.error);
        return;
      }
      setToken(res.token);
      setPasswordInput('');
      setAuthStatus({ mode: 'server', configured: true, source: res.source });
      await loadDashboard(res.token, 'server');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin(token);
    setToken(null);
    setDashboard(null);
    setEditingItem(null);
    setAuthError(null);
  };

  const activeMode = authStatus?.mode ?? 'server';

  const handleSaveMenuItem = async (item: MenuItem, isNew: boolean) => {
    const res = await saveAdminMenuItem(item, isNew, token, activeMode);
    if (!res.ok) return res;
    setDashboard((prev) =>
      prev ? { ...prev, items: res.items, isCustomMenu: true } : prev
    );
    onCatalogUpdated(res.items, dashboard?.settings);
    flashNotice('success', isNew ? `Added "${res.item.name}" to the menu.` : `Saved changes to "${res.item.name}".`);
    return { ok: true as const };
  };

  const handleDeleteMenuItem = async (item: MenuItem) => {
    const res = await deleteAdminMenuItem(item.id, token, activeMode);
    setConfirmDeleteId(null);
    if (!res.ok) {
      flashNotice('error', res.error);
      return;
    }
    setDashboard((prev) =>
      prev ? { ...prev, items: res.items, isCustomMenu: true } : prev
    );
    onCatalogUpdated(res.items, dashboard?.settings);
    flashNotice('success', `Removed "${item.name}" from the menu.`);
  };

  const handleResetMenu = async () => {
    const res = await resetAdminMenu(token, activeMode);
    if (!res.ok) {
      flashNotice('error', res.error);
      return;
    }
    setDashboard((prev) =>
      prev ? { ...prev, items: res.items, isCustomMenu: false } : prev
    );
    onCatalogUpdated(res.items, dashboard?.settings);
    flashNotice('success', 'Menu restored to original Cafe de Bella items.');
  };

  const handleExportMenuJson = () => {
    if (!dashboard) return;
    const blob = new Blob([JSON.stringify(dashboard.items, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'menuItems.json';
    a.click();
    URL.revokeObjectURL(url);
    flashNotice('success', 'Exported menuItems.json for backup or static hosting.');
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!settingsDraft) return;
    setSavingSettings(true);
    try {
      const res = await saveAdminSettings(settingsDraft, token, activeMode);
      if (!res.ok) {
        flashNotice('error', res.error);
        return;
      }
      setDashboard((prev) => (prev ? { ...prev, settings: res.settings } : prev));
      setSettingsDraft(res.settings);
      onCatalogUpdated(dashboard?.items ?? [], res.settings);
      flashNotice('success', 'Cafe details saved and updated live on the storefront.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPass.length < 8) {
      flashNotice('error', 'New password must be at least 8 characters.');
      return;
    }
    if (newPass !== confirmNewPass) {
      flashNotice('error', 'New passwords do not match.');
      return;
    }
    setChangingPass(true);
    try {
      const res = await changeAdminPassword(currPass, newPass, token);
      if (!res.ok) {
        flashNotice('error', res.error);
        return;
      }
      setCurrPass('');
      setNewPass('');
      setConfirmNewPass('');
      flashNotice('success', 'Admin password updated.');
    } finally {
      setChangingPass(false);
    }
  };

  const filteredMenuItems = useMemo(() => {
    if (!dashboard) return [];
    const q = menuSearch.trim().toLowerCase();
    return dashboard.items.filter((item) => {
      if (menuCategoryFilter !== 'All' && item.category !== menuCategoryFilter) return false;
      if (q) {
        const hay = [item.name, item.category, item.origin, item.tagline, ...item.dietaryTags]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [dashboard, menuSearch, menuCategoryFilter]);

  const filteredOrders = useMemo(() => {
    if (!dashboard) return [];
    if (orderStatusFilter === 'All') return dashboard.orders;
    return dashboard.orders.filter((o) => o.status === orderStatusFilter);
  }, [dashboard, orderStatusFilter]);

  const totalRevenue = useMemo(() => {
    if (!dashboard) return 0;
    return dashboard.orders.reduce((sum, o) => sum + o.total, 0);
  }, [dashboard]);

  const paymentBreakdown = useMemo(() => {
    const stats = {
      cash: { total: 0, count: 0 },
      upi: { total: 0, count: 0 },
      card: { total: 0, count: 0 },
      wallet: { total: 0, count: 0 },
      unspecified: { total: 0, count: 0 },
    };
    if (!dashboard) return stats;
    for (const o of dashboard.orders) {
      if (o.paymentMethod === 'cash') {
        stats.cash.total += o.total;
        stats.cash.count += 1;
      } else if (o.paymentMethod === 'upi') {
        stats.upi.total += o.total;
        stats.upi.count += 1;
      } else if (o.paymentMethod === 'card') {
        stats.card.total += o.total;
        stats.card.count += 1;
      } else if (o.paymentMethod === 'wallet') {
        stats.wallet.total += o.total;
        stats.wallet.count += 1;
      } else {
        stats.unspecified.total += o.total;
        stats.unspecified.count += 1;
      }
    }
    return stats;
  }, [dashboard]);

  const feedbackByOrderCode = useMemo(() => {
    const map = new Map<string, { rating: number; highlights: string[]; suggestion: string }>();
    if (!dashboard) return map;
    for (const fb of dashboard.feedbacks) {
      map.set(fb.orderCode.toUpperCase(), fb);
    }
    return map;
  }, [dashboard]);

  // Loading state
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--cafe-canvas)] p-6">
        <p className="text-sm text-zinc-500">Opening Cafe de Bella Admin...</p>
      </div>
    );
  }

  // Server authentication gate (First-run Setup or Sign-In)
  if (authStatus?.mode === 'server' && !token) {
    const needsSetup = !authStatus.configured;
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--cafe-canvas)] p-6">
        <div className="w-full max-w-md rounded-xl border border-zinc-900/10 bg-white p-8">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/cafe_logo_da01adeb.png"
              alt="Cafe de Bella logo"
              referrerPolicy="no-referrer"
              className="h-11 w-11 rounded-lg object-cover shrink-0"
            />
            <div>
              <p className="font-display text-xl font-semibold text-zinc-900">Cafe de Bella</p>
              <p className="text-xs text-zinc-500">Admin Portal</p>
            </div>
          </div>

          <h1 className="font-display mt-6 text-2xl font-semibold text-zinc-900">
            {needsSetup ? 'Set up your admin password' : 'Sign in to manage your cafe'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-600">
            {needsSetup
              ? 'Create your admin password once to unlock menu editing, order management, reservations, and cafe settings. This locks automatically after setup.'
              : 'Enter your admin password to add menu items, update prices, manage orders, and edit cafe details.'}
          </p>

          <form onSubmit={needsSetup ? handleSetup : handleLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-zinc-900">
                {needsSetup ? 'New Admin Password' : 'Admin Password'}
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={needsSetup ? 8 : 1}
                autoFocus
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
                className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
              />
            </div>

            {needsSetup && (
              <div>
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-semibold text-zinc-900"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter your password"
                  className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B80C0C] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>
                {authSubmitting
                  ? needsSetup
                    ? 'Setting up...'
                    : 'Signing in...'
                  : needsSetup
                    ? 'Create Admin Password'
                    : 'Sign In'}
              </span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'menu', label: 'Menu Items', icon: Coffee, count: dashboard?.items.length },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, count: dashboard?.orders.length },
    { id: 'reservations', label: 'Reservations', icon: Calendar, count: dashboard?.reservations.length },
    { id: 'messages', label: 'Messages', icon: Mail, count: dashboard?.messages.length },
    { id: 'moments', label: 'Guest Moments', icon: MessageSquare, count: dashboard?.guestMoments.length },
    { id: 'seo', label: 'SEO Engine', icon: Sparkles },
    { id: 'settings', label: 'Cafe Settings', icon: Settings },
  ];

  const tabTitles: Record<AdminTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Dashboard Overview',
      subtitle: 'Live snapshot of menu offerings, customer orders, bookings, and guest notes.',
    },
    menu: {
      title: 'Menu Manager',
      subtitle: 'Add new drinks or plates, upload photos, edit prices, and adjust ingredients.',
    },
    orders: {
      title: 'Orders & Feedback',
      subtitle: 'Track incoming pickup and table orders and advance preparation statuses.',
    },
    reservations: {
      title: 'Table Reservations',
      subtitle: 'Review bookings across Quiet Study Booths, Date Nooks, and Courtyard seating.',
    },
    messages: {
      title: 'Contact Messages',
      subtitle: 'Read inquiries sent from your Contact page.',
    },
    moments: {
      title: 'Guest Moments',
      subtitle: 'Moderate reflections shared on your Story page.',
    },
    seo: {
      title: 'AI SEO Engine',
      subtitle: 'Autonomous blog generation, keyword research, technical audits, schema, and scheduling.',
    },
    settings: {
      title: 'Cafe Settings',
      subtitle: 'Update address, hours, phone, email, homepage text, and admin access.',
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--cafe-canvas)] text-zinc-900 lg:flex-row">
      {/* Sidebar Navigation */}
      <aside className="flex w-full flex-col border-b border-zinc-900/10 bg-white lg:w-64 lg:shrink-0 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-zinc-900/10 px-5 py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
            className="flex items-center gap-2.5"
          >
            <img
              src="/assets/aistudio/cafe_logo_da01adeb.png"
              alt="Cafe de Bella logo"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-lg object-cover shrink-0"
            />
            <div>
              <p className="font-display text-base font-semibold leading-tight text-zinc-900">
                Cafe de Bella
              </p>
              <p className="text-[11px] text-zinc-500">Admin Portal</p>
            </div>
          </a>
        </div>

        <nav
          aria-label="Admin navigation"
          className="flex gap-1 overflow-x-auto px-3 py-3 lg:flex-1 lg:flex-col lg:overflow-visible"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#B80C0C] text-white'
                    : 'text-zinc-600 hover:bg-[var(--cafe-surface-muted)] hover:text-zinc-900'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`font-mono-tabular text-[11px] ${
                      active ? 'text-white/85' : 'text-zinc-400'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden border-t border-zinc-900/10 p-4 space-y-2 lg:block">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('home');
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:border-[#B80C0C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>View Storefront</span>
          </a>
          {activeMode === 'server' && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-900/10 bg-white px-6 py-4">
          <div className="min-w-0">
            <p className="text-xs text-zinc-500">
              Admin / {tabTitles[activeTab].title}
              {activeMode === 'static' && ' · Local Browser Mode'}
            </p>
            <h1 className="font-display text-2xl font-semibold text-zinc-900 truncate">
              {tabTitles[activeTab].title}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('home');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900/15 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:border-[#B80C0C] lg:hidden whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Storefront</span>
            </a>

            <button
              type="button"
              onClick={() => setIsWriteBlogOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C2F24] px-3.5 py-2 text-xs font-medium text-[#F7F1E8] transition-colors hover:bg-[#3A231A] whitespace-nowrap"
            >
              <PenLine className="h-3.5 w-3.5 text-[#BD8A55]" aria-hidden="true" />
              <span>Write a Blog</span>
            </button>

            {activeTab === 'menu' ? (
              <>
                <button
                  type="button"
                  onClick={handleExportMenuJson}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:border-[#B80C0C] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Export JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem({ item: null, isNew: true })}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#940909] whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Menu Item</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setEditingItem({ item: null, isNew: true })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-4 py-2 text-xs font-medium text-white hover:bg-[#940909] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Menu Item</span>
              </button>
            )}
          </div>
        </header>

        {/* Notice Banner */}
        {notice && (
          <div className="mx-6 mt-4">
            <div
              role="status"
              className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
                notice.kind === 'success'
                  ? 'border-[#B80C0C]/20 bg-white text-zinc-900'
                  : 'border-red-200 bg-red-50 text-red-800'
              }`}
            >
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  notice.kind === 'success' ? 'text-[#B80C0C]' : 'text-red-700'
                }`}
              />
              <span>{notice.text}</span>
            </div>
          </div>
        )}

        {/* Static mode notice */}
        {activeMode === 'static' && (
          <div className="mx-6 mt-4 rounded-lg border border-zinc-900/10 bg-white px-4 py-3 text-xs leading-relaxed text-zinc-600">
            Running without a Node.js backend (static hosting mode). Edits are saved in this browser
            and you can click <strong>Export JSON</strong> in Menu Manager to download your updated{' '}
            <span className="font-mono-tabular">menuItems.json</span> for deployment. For
            password-protected shared edits across all visitors, deploy with Hostinger Node.js
            hosting.
          </div>
        )}

        {/* Main Workspace Body */}
        <div className="flex-1 p-6">
          {dataLoading && !dashboard ? (
            <div className="rounded-xl border border-zinc-900/10 bg-white p-10 text-center text-sm text-zinc-500">
              Loading cafe records...
            </div>
          ) : dashboard ? (
            <>
              {/* OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Active Menu Items</p>
                      <p className="font-mono-tabular mt-2 text-3xl font-semibold text-zinc-900">
                        {dashboard.items.length}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('menu')}
                        className="mt-3 text-xs font-medium text-[#B80C0C] hover:underline"
                      >
                        Manage menu
                      </button>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Orders & Revenue</p>
                      <p className="font-mono-tabular mt-2 text-3xl font-semibold text-zinc-900">
                        {formatCurrency(totalRevenue)}
                      </p>
                      <p className="mt-3 font-mono-tabular text-xs text-zinc-500">
                        {dashboard.orders.length} {dashboard.orders.length === 1 ? 'order' : 'orders'} recorded
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Table Reservations</p>
                      <p className="font-mono-tabular mt-2 text-3xl font-semibold text-zinc-900">
                        {dashboard.reservations.length}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('reservations')}
                        className="mt-3 text-xs font-medium text-[#B80C0C] hover:underline"
                      >
                        Review bookings
                      </button>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Messages & Moments</p>
                      <p className="font-mono-tabular mt-2 text-3xl font-semibold text-zinc-900">
                        {dashboard.messages.length + dashboard.guestMoments.length}
                      </p>
                      <p className="mt-3 font-mono-tabular text-xs text-zinc-500">
                        {dashboard.messages.length} inquiries · {dashboard.guestMoments.length} moments
                      </p>
                    </div>
                  </div>

                  {/* Payment Breakdown Row */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Cash Payment Received</p>
                      <p className="font-mono-tabular mt-2 text-2xl font-semibold text-zinc-900">
                        {formatCurrency(paymentBreakdown.cash.total)}
                      </p>
                      <p className="mt-2 font-mono-tabular text-xs text-zinc-500">
                        {paymentBreakdown.cash.count}{' '}
                        {paymentBreakdown.cash.count === 1 ? 'cash order' : 'cash orders'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">UPI Payment Received</p>
                      <p className="font-mono-tabular mt-2 text-2xl font-semibold text-zinc-900">
                        {formatCurrency(paymentBreakdown.upi.total)}
                      </p>
                      <p className="mt-2 font-mono-tabular text-xs text-zinc-500">
                        {paymentBreakdown.upi.count}{' '}
                        {paymentBreakdown.upi.count === 1 ? 'UPI order' : 'UPI orders'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Card Payments</p>
                      <p className="font-mono-tabular mt-2 text-2xl font-semibold text-zinc-900">
                        {formatCurrency(paymentBreakdown.card.total)}
                      </p>
                      <p className="mt-2 font-mono-tabular text-xs text-zinc-500">
                        {paymentBreakdown.card.count}{' '}
                        {paymentBreakdown.card.count === 1 ? 'card order' : 'card orders'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-5">
                      <p className="text-xs font-medium text-zinc-500">Net Banking / Wallet</p>
                      <p className="font-mono-tabular mt-2 text-2xl font-semibold text-zinc-900">
                        {formatCurrency(paymentBreakdown.wallet.total)}
                      </p>
                      <p className="mt-2 font-mono-tabular text-xs text-zinc-500">
                        {paymentBreakdown.wallet.count}{' '}
                        {paymentBreakdown.wallet.count === 1 ? 'wallet order' : 'wallet orders'}
                        {paymentBreakdown.unspecified.count > 0 &&
                          ` · ${paymentBreakdown.unspecified.count} older`}
                      </p>
                    </div>
                  </div>

                  {/* Quick Actions & Recent Orders */}
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-6 lg:col-span-8">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-lg font-semibold text-zinc-900">
                          Recent Orders
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('orders')}
                          className="text-xs font-medium text-[#B80C0C] hover:underline"
                        >
                          View all
                        </button>
                      </div>

                      {dashboard.orders.length === 0 ? (
                        <p className="mt-6 text-sm text-zinc-500">
                          No orders have been placed yet. When guests place pickup or table orders,
                          they will appear here.
                        </p>
                      ) : (
                        <div className="mt-4 overflow-x-auto">
                          <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-zinc-900/10 text-zinc-500">
                                <th className="py-2.5 pr-4 font-medium">Order</th>
                                <th className="py-2.5 pr-4 font-medium">Guest</th>
                                <th className="py-2.5 pr-4 font-medium">Service</th>
                                <th className="py-2.5 pr-4 text-right font-medium">Cash Received</th>
                                <th className="py-2.5 pr-4 text-right font-medium">UPI Payment</th>
                                <th className="py-2.5 pr-4 font-medium">Status</th>
                                <th className="py-2.5 text-right font-medium">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-900/10">
                              {dashboard.orders.slice(0, 6).map((order) => (
                                <tr key={order.orderCode}>
                                  <td className="font-mono-tabular py-3 pr-4 font-semibold text-zinc-900">
                                    {order.orderCode}
                                  </td>
                                  <td className="py-3 pr-4 text-zinc-700">{order.customerName}</td>
                                  <td className="py-3 pr-4 text-zinc-500">{order.pickupTimeOrTable}</td>
                                  <td className="font-mono-tabular py-3 pr-4 text-right text-zinc-800 whitespace-nowrap">
                                    {order.paymentMethod === 'cash' ? formatCurrency(order.total) : '—'}
                                  </td>
                                  <td className="font-mono-tabular py-3 pr-4 text-right text-zinc-800 whitespace-nowrap">
                                    {order.paymentMethod === 'upi' ? formatCurrency(order.total) : '—'}
                                  </td>
                                  <td className="py-3 pr-4 font-medium text-[#B80C0C]">
                                    {order.status}
                                  </td>
                                  <td className="font-mono-tabular py-3 text-right font-medium text-zinc-900 whitespace-nowrap">
                                    <div>{formatCurrency(order.total)}</div>
                                    {order.paymentMethod &&
                                      order.paymentMethod !== 'cash' &&
                                      order.paymentMethod !== 'upi' && (
                                        <div className="text-[10px] font-normal text-zinc-500">
                                          {formatPaymentMethod(order.paymentMethod)}
                                        </div>
                                      )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-zinc-900/10 bg-white p-6 lg:col-span-4">
                      <h2 className="font-display text-lg font-semibold text-zinc-900">
                        Cafe Details
                      </h2>
                      <div className="mt-4 space-y-3 text-xs leading-relaxed text-zinc-600">
                        <div>
                          <p className="font-semibold text-zinc-900">Address</p>
                          <p>{dashboard.settings.address}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-zinc-900">Hours</p>
                          <p>{dashboard.settings.weekdayHours}</p>
                          <p>{dashboard.settings.weekendHours}</p>
                        </div>
                        <div>
                          <p className="font-semibold text-zinc-900">Contact</p>
                          <p>{dashboard.settings.email}</p>
                          <p className="font-mono-tabular">{dashboard.settings.phone}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('settings')}
                        className="mt-5 w-full rounded-lg border border-zinc-900/15 bg-white py-2 text-xs font-medium text-zinc-800 hover:border-[#B80C0C]"
                      >
                        Edit Cafe Details
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* MENU MANAGER */}
              {activeTab === 'menu' && (
                <div className="space-y-4">
                  <div className="flex flex-col gap-3 rounded-xl border border-zinc-900/10 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--cafe-surface-muted)] p-1">
                      {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setMenuCategoryFilter(cat)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            menuCategoryFilter === cat
                              ? 'bg-white text-zinc-900 shadow-xs'
                              : 'text-zinc-600 hover:text-zinc-900'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <div className="relative flex-1 sm:w-64 sm:flex-none">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                        <input
                          type="search"
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                          placeholder="Search menu items..."
                          className="w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] py-1.5 pl-9 pr-3 text-xs text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      {dashboard.isCustomMenu && (
                        <button
                          type="button"
                          onClick={handleResetMenu}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-900/15 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:border-red-300 hover:text-red-700 whitespace-nowrap"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reset Defaults</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-zinc-900/10 bg-white">
                    <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-zinc-900/10 text-zinc-500">
                          <th className="px-5 py-3.5 font-medium">Item</th>
                          <th className="px-4 py-3.5 font-medium">Category</th>
                          <th className="px-4 py-3.5 font-medium">Dietary / Tags</th>
                          <th className="px-4 py-3.5 text-right font-medium">Price</th>
                          <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-900/10">
                        {filteredMenuItems.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-5 py-12 text-center text-sm text-zinc-500">
                              No menu items match your search.
                            </td>
                          </tr>
                        ) : (
                          filteredMenuItems.map((item) => (
                            <tr key={item.id} className="hover:bg-[var(--cafe-canvas)]/60">
                              <td className="px-5 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="h-11 w-14 shrink-0 overflow-hidden rounded-lg border border-zinc-900/10 bg-[var(--cafe-surface-soft)]">
                                    <ItemMedia
                                      imageUrl={item.imageUrl}
                                      illustrationType={item.illustrationType}
                                      alt={item.name}
                                      title={item.name}
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-semibold text-zinc-900 truncate max-w-[240px]">
                                      {item.name}
                                    </p>
                                    <p className="text-[11px] text-zinc-500 truncate max-w-[240px]">
                                      {item.origin}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-zinc-700 whitespace-nowrap">
                                {item.category}
                              </td>
                              <td className="px-4 py-3 text-zinc-500">
                                {item.dietaryTags.length > 0
                                  ? item.dietaryTags.join(' · ')
                                  : 'Standard'}
                              </td>
                              <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-zinc-900 whitespace-nowrap">
                                {formatCurrency(item.price)}
                              </td>
                              <td className="px-5 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingItem({ item, isNew: false })}
                                    className="inline-flex items-center gap-1 rounded-md border border-zinc-900/15 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 hover:border-[#B80C0C]"
                                  >
                                    <Pencil className="h-3 w-3" />
                                    <span>Edit</span>
                                  </button>

                                  {confirmDeleteId === item.id ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteMenuItem(item)}
                                        className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-800"
                                      >
                                        Confirm
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-1.5 py-1.5 text-xs text-zinc-500 hover:text-zinc-900"
                                      >
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(item.id)}
                                      aria-label={`Delete ${item.name}`}
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-900/15 text-zinc-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ORDERS */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-1 self-start rounded-lg bg-white border border-zinc-900/10 p-1 w-fit">
                    {(['All', 'Confirmed', 'Preparing', 'Ready'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderStatusFilter(st)}
                        className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                          orderStatusFilter === st
                            ? 'bg-[#B80C0C] text-white'
                            : 'text-zinc-600 hover:text-zinc-900'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-12 text-center">
                      <p className="text-sm font-medium text-zinc-900">No orders found.</p>
                      <p className="mt-1 text-xs text-zinc-500">
                        Customer orders placed from the storefront appear here in real time.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredOrders.map((order) => {
                        const fb = feedbackByOrderCode.get(order.orderCode.toUpperCase());
                        return (
                          <div
                            key={order.orderCode}
                            className="rounded-xl border border-zinc-900/10 bg-white p-5"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div>
                                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                                  <span className="font-mono-tabular font-semibold text-zinc-900">
                                    {order.orderCode}
                                  </span>
                                  <span aria-hidden="true">·</span>
                                  <span>{order.customerName}</span>
                                  {order.customerEmail && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{order.customerEmail}</span>
                                    </>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-zinc-500">
                                  {formatServiceModeLabel(order.serviceMode)} ·{' '}
                                  {order.pickupTimeOrTable} ·{' '}
                                  <span className="font-medium text-zinc-800">
                                    {formatPaymentMethod(order.paymentMethod)}
                                  </span>{' '}
                                  ·{' '}
                                  <span className="font-mono-tabular">
                                    {new Date(order.createdAt).toLocaleString()}
                                  </span>
                                </p>
                                {order.serviceMode === 'delivery' && order.deliveryAddress && (
                                  <p className="mt-1 text-xs text-zinc-600">
                                    Deliver to: <span className="font-medium text-zinc-800">{order.deliveryAddress}</span>
                                    {order.deliveryPhone ? ` · ${order.deliveryPhone}` : ''}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2.5">
                                <span className="font-mono-tabular text-sm font-semibold text-zinc-900">
                                  {formatCurrency(order.total)}
                                </span>
                                <select
                                  aria-label={`Update status for ${order.orderCode}`}
                                  value={order.status}
                                  onChange={async (e) => {
                                    const next = e.target.value as 'Confirmed' | 'Preparing' | 'Ready';
                                    const res = await updateAdminOrderStatus(
                                      order.orderCode,
                                      next,
                                      token,
                                      activeMode
                                    );
                                    if (!res.ok) {
                                      flashNotice('error', res.error);
                                      return;
                                    }
                                    setDashboard((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            orders: prev.orders.map((o) =>
                                              o.orderCode === order.orderCode
                                                ? { ...o, status: next }
                                                : o
                                            ),
                                          }
                                        : prev
                                    );
                                    flashNotice('success', `Order ${order.orderCode} marked ${next}.`);
                                  }}
                                  className="rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-2.5 py-1.5 text-xs font-medium text-zinc-900"
                                >
                                  <option value="Confirmed">Confirmed</option>
                                  <option value="Preparing">Preparing</option>
                                  <option value="Ready">Ready</option>
                                </select>
                                <button
                                  type="button"
                                  aria-label={`Delete order ${order.orderCode}`}
                                  onClick={async () => {
                                    const res = await deleteAdminOrder(order.orderCode, token, activeMode);
                                    if (!res.ok) {
                                      flashNotice('error', res.error);
                                      return;
                                    }
                                    setDashboard((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            orders: prev.orders.filter(
                                              (o) => o.orderCode !== order.orderCode
                                            ),
                                          }
                                        : prev
                                    );
                                    flashNotice('success', `Deleted order ${order.orderCode}.`);
                                  }}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-900/15 text-zinc-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="mt-3 border-t border-zinc-900/10 pt-3 text-xs text-zinc-700 space-y-1">
                              {order.items.map((line, i) => (
                                <div key={i} className="flex justify-between gap-2">
                                  <span>
                                    {line.quantity} × {line.name}{' '}
                                    <span className="text-zinc-500">
                                      ({[line.sizeLabel, line.milkLabel, ...line.addonLabels]
                                        .filter(Boolean)
                                        .join(', ')})
                                    </span>
                                  </span>
                                  <span className="font-mono-tabular">{formatCurrency(line.lineTotal)}</span>
                                </div>
                              ))}
                            </div>

                            {fb && (
                              <div className="mt-3 border-t border-zinc-900/10 pt-3 text-xs text-zinc-600">
                                <div className="flex items-center gap-1.5 font-medium text-zinc-900">
                                  <Star className="h-3.5 w-3.5 fill-[#B80C0C] text-[#B80C0C]" />
                                  <span className="font-mono-tabular">{fb.rating}/5</span>
                                  {fb.highlights.length > 0 && (
                                    <span className="font-normal text-zinc-500">
                                      · {fb.highlights.join(', ')}
                                    </span>
                                  )}
                                </div>
                                {fb.suggestion && <p className="mt-1 italic">“{fb.suggestion}”</p>}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* RESERVATIONS */}
              {activeTab === 'reservations' && (
                <div className="overflow-x-auto rounded-xl border border-zinc-900/10 bg-white">
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900/10 text-zinc-500">
                        <th className="px-5 py-3.5 font-medium">Code</th>
                        <th className="px-4 py-3.5 font-medium">Guest</th>
                        <th className="px-4 py-3.5 font-medium">Zone</th>
                        <th className="px-4 py-3.5 font-medium">Date & Time</th>
                        <th className="px-4 py-3.5 font-medium">Guests</th>
                        <th className="px-4 py-3.5 font-medium">Status</th>
                        <th className="px-5 py-3.5 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/10">
                      {dashboard.reservations.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-5 py-12 text-center text-sm text-zinc-500">
                            No table reservations yet.
                          </td>
                        </tr>
                      ) : (
                        dashboard.reservations.map((r) => (
                          <tr key={r.reservationCode}>
                            <td className="font-mono-tabular px-5 py-3 font-semibold text-zinc-900">
                              {r.reservationCode}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-zinc-900">{r.guestName}</p>
                              {r.guestEmail && <p className="text-[11px] text-zinc-500">{r.guestEmail}</p>}
                              {r.notes && <p className="text-[11px] italic text-zinc-500">{r.notes}</p>}
                            </td>
                            <td className="px-4 py-3 text-zinc-700">{r.zoneName}</td>
                            <td className="font-mono-tabular px-4 py-3 text-zinc-700 whitespace-nowrap">
                              {r.date} · {r.timeSlot}
                            </td>
                            <td className="font-mono-tabular px-4 py-3 text-zinc-700">
                              {r.partySize}
                            </td>
                            <td className="px-4 py-3">
                              <select
                                aria-label={`Status for ${r.reservationCode}`}
                                value={r.status}
                                onChange={async (e) => {
                                  const next = e.target.value as 'Confirmed' | 'Cancelled';
                                  const res = await updateAdminReservationStatus(
                                    r.reservationCode,
                                    next,
                                    token,
                                    activeMode
                                  );
                                  if (!res.ok) {
                                    flashNotice('error', res.error);
                                    return;
                                  }
                                  setDashboard((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          reservations: prev.reservations.map((row) =>
                                            row.reservationCode === r.reservationCode
                                              ? { ...row, status: next }
                                              : row
                                          ),
                                        }
                                      : prev
                                  );
                                  flashNotice('success', `Reservation ${r.reservationCode} marked ${next}.`);
                                }}
                                className="rounded-md border border-zinc-900/15 bg-[var(--cafe-canvas)] px-2 py-1 text-xs"
                              >
                                <option value="Confirmed">Confirmed</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                            </td>
                            <td className="px-5 py-3 text-right">
                              <button
                                type="button"
                                aria-label={`Delete reservation ${r.reservationCode}`}
                                onClick={async () => {
                                  const res = await deleteAdminReservation(
                                    r.reservationCode,
                                    token,
                                    activeMode
                                  );
                                  if (!res.ok) {
                                    flashNotice('error', res.error);
                                    return;
                                  }
                                  setDashboard((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          reservations: prev.reservations.filter(
                                            (row) => row.reservationCode !== r.reservationCode
                                          ),
                                        }
                                      : prev
                                  );
                                  flashNotice('success', `Deleted reservation ${r.reservationCode}.`);
                                }}
                                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-zinc-900/15 text-zinc-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* MESSAGES */}
              {activeTab === 'messages' && (
                <div className="space-y-3">
                  {dashboard.messages.length === 0 ? (
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-12 text-center text-sm text-zinc-500">
                      No contact messages yet.
                    </div>
                  ) : (
                    dashboard.messages.map((msg) => (
                      <div
                        key={msg.ticketCode}
                        className="rounded-xl border border-zinc-900/10 bg-white p-5"
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                              <span className="font-mono-tabular font-semibold text-zinc-900">
                                {msg.ticketCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-[#B80C0C]">{msg.topic}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-tabular">
                                {new Date(msg.createdAt).toLocaleString()}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm font-semibold text-zinc-900">
                              {msg.name}{' '}
                              <a
                                href={`mailto:${msg.email}`}
                                className="font-normal text-zinc-500 hover:text-[#B80C0C] hover:underline"
                              >
                                ({msg.email})
                              </a>
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Delete message ${msg.ticketCode}`}
                            onClick={async () => {
                              const res = await deleteAdminMessage(msg.ticketCode, token, activeMode);
                              if (!res.ok) {
                                flashNotice('error', res.error);
                                return;
                              }
                              setDashboard((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      messages: prev.messages.filter(
                                        (m) => m.ticketCode !== msg.ticketCode
                                      ),
                                    }
                                  : prev
                              );
                              flashNotice('success', `Removed message ${msg.ticketCode}.`);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-900/15 text-zinc-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <p className="mt-3 text-sm leading-relaxed text-zinc-700">{msg.message}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* GUEST MOMENTS */}
              {activeTab === 'moments' && (
                <div className="space-y-3">
                  {dashboard.guestMoments.length === 0 ? (
                    <div className="rounded-xl border border-zinc-900/10 bg-white p-12 text-center text-sm text-zinc-500">
                      No guest moments shared yet on the Story page.
                    </div>
                  ) : (
                    dashboard.guestMoments.map((mom) => (
                      <div
                        key={mom.momentCode}
                        className="flex items-start justify-between gap-4 rounded-xl border border-zinc-900/10 bg-white p-5"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                            <span className="font-mono-tabular font-semibold text-zinc-900">
                              {mom.momentCode}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-zinc-800 font-medium">{mom.guestName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#B80C0C] font-medium">{mom.momentTitle}</span>
                          </div>
                          <p className="mt-2 text-sm leading-relaxed text-zinc-700">
                            “{mom.message}”
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete moment ${mom.momentCode}`}
                          onClick={async () => {
                            const res = await deleteAdminMoment(mom.momentCode, token, activeMode);
                            if (!res.ok) {
                              flashNotice('error', res.error);
                              return;
                            }
                            setDashboard((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    guestMoments: prev.guestMoments.filter(
                                      (m) => m.momentCode !== mom.momentCode
                                    ),
                                  }
                                : prev
                            );
                            flashNotice('success', `Removed moment ${mom.momentCode}.`);
                          }}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-900/15 text-zinc-500 hover:border-red-300 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* CAFE SETTINGS */}
              {activeTab === 'settings' && settingsDraft && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <form
                    onSubmit={handleSaveSettings}
                    className="rounded-xl border border-zinc-900/10 bg-white p-6 space-y-4 lg:col-span-8"
                  >
                    <h2 className="font-display text-lg font-semibold text-zinc-900">
                      Storefront & Contact Information
                    </h2>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="set-name" className="block text-xs font-semibold text-zinc-900">
                          Cafe Name
                        </label>
                        <input
                          id="set-name"
                          type="text"
                          value={settingsDraft.cafeName}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, cafeName: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="set-tagline" className="block text-xs font-semibold text-zinc-900">
                          Tagline
                        </label>
                        <input
                          id="set-tagline"
                          type="text"
                          value={settingsDraft.tagline}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, tagline: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="set-address" className="block text-xs font-semibold text-zinc-900">
                        Street Address
                      </label>
                      <input
                        id="set-address"
                        type="text"
                        value={settingsDraft.address}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, address: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="set-email" className="block text-xs font-semibold text-zinc-900">
                          Contact Email
                        </label>
                        <input
                          id="set-email"
                          type="email"
                          required
                          value={settingsDraft.email}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, email: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="set-phone" className="block text-xs font-semibold text-zinc-900">
                          Phone Number
                        </label>
                        <input
                          id="set-phone"
                          type="text"
                          value={settingsDraft.phone}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, phone: e.target.value })
                          }
                          className="font-mono-tabular mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="set-weekday" className="block text-xs font-semibold text-zinc-900">
                          Weekday Hours
                        </label>
                        <input
                          id="set-weekday"
                          type="text"
                          value={settingsDraft.weekdayHours}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, weekdayHours: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="set-weekend" className="block text-xs font-semibold text-zinc-900">
                          Weekend Hours
                        </label>
                        <input
                          id="set-weekend"
                          type="text"
                          value={settingsDraft.weekendHours}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, weekendHours: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="set-kitchen" className="block text-xs font-semibold text-zinc-900">
                        Kitchen Hours Note
                      </label>
                      <input
                        id="set-kitchen"
                        type="text"
                        value={settingsDraft.kitchenNote}
                        onChange={(e) =>
                          setSettingsDraft({ ...settingsDraft, kitchenNote: e.target.value })
                        }
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>

                    <div className="border-t border-zinc-900/10 pt-4 space-y-4">
                      <div>
                        <label htmlFor="set-hero-h" className="block text-xs font-semibold text-zinc-900">
                          Homepage Headline
                        </label>
                        <input
                          id="set-hero-h"
                          type="text"
                          value={settingsDraft.heroHeadline}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, heroHeadline: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label htmlFor="set-hero-p" className="block text-xs font-semibold text-zinc-900">
                          Homepage Intro Text
                        </label>
                        <textarea
                          id="set-hero-p"
                          rows={3}
                          value={settingsDraft.heroSubheadline}
                          onChange={(e) =>
                            setSettingsDraft({ ...settingsDraft, heroSubheadline: e.target.value })
                          }
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-sm focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex justify-end pt-2">
                      <button
                        type="submit"
                        disabled={savingSettings}
                        className="rounded-lg bg-[#B80C0C] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#940909] disabled:opacity-60"
                      >
                        {savingSettings ? 'Saving...' : 'Save Cafe Settings'}
                      </button>
                    </div>
                  </form>

                  <div className="rounded-xl border border-zinc-900/10 bg-white p-6 lg:col-span-4 h-fit">
                    <h2 className="font-display text-lg font-semibold text-zinc-900">
                      Admin Access
                    </h2>
                    {dashboard.passwordSource === 'env' ? (
                      <p className="mt-3 text-xs leading-relaxed text-zinc-600">
                        Your admin password is managed via the{' '}
                        <span className="font-mono-tabular font-semibold text-zinc-900">
                          ADMIN_PASSWORD
                        </span>{' '}
                        environment variable on your server. Update it in your hosting dashboard to
                        change it.
                      </p>
                    ) : dashboard.passwordSource === 'static' ? (
                      <p className="mt-3 text-xs leading-relaxed text-zinc-600">
                        Password sign-in activates automatically when hosted on a Node.js server
                        (such as Hostinger Node.js Web App). In static hosting mode, changes only
                        affect this browser unless exported.
                      </p>
                    ) : (
                      <form onSubmit={handleChangePassword} className="mt-4 space-y-3">
                        <div>
                          <label htmlFor="pw-curr" className="block text-xs font-medium text-zinc-700">
                            Current Password
                          </label>
                          <input
                            id="pw-curr"
                            type="password"
                            required
                            value={currPass}
                            onChange={(e) => setCurrPass(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="pw-new" className="block text-xs font-medium text-zinc-700">
                            New Password
                          </label>
                          <input
                            id="pw-new"
                            type="password"
                            required
                            minLength={8}
                            value={newPass}
                            onChange={(e) => setNewPass(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-xs"
                          />
                        </div>
                        <div>
                          <label htmlFor="pw-conf" className="block text-xs font-medium text-zinc-700">
                            Confirm New Password
                          </label>
                          <input
                            id="pw-conf"
                            type="password"
                            required
                            minLength={8}
                            value={confirmNewPass}
                            onChange={(e) => setConfirmNewPass(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-2 text-xs"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={changingPass}
                          className="w-full rounded-lg border border-zinc-900/15 bg-white py-2 text-xs font-medium text-zinc-900 hover:border-[#B80C0C] disabled:opacity-60"
                        >
                          {changingPass ? 'Updating...' : 'Update Password'}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              )}
              {/* SEO ENGINE */}
              {activeTab === 'seo' && (
                <AdminSeoDashboard
                  token={token}
                  mode={activeMode}
                  onNavigate={onNavigate}
                />
              )}
            </>
          ) : null}
        </div>
      </div>

      {/* Add / Edit Item Modal */}
      {editingItem && dashboard && (
        <AdminMenuEditorModal
          item={editingItem.item}
          isNew={editingItem.isNew}
          allItems={dashboard.items}
          token={token}
          mode={activeMode}
          onClose={() => setEditingItem(null)}
          onSave={handleSaveMenuItem}
        />
      )}
      {/* Write a Blog Modal */}
      {isWriteBlogOpen && (
        <CreateBlogModal
          initialToken={token}
          onClose={() => setIsWriteBlogOpen(false)}
          onPublished={(blog) => {
            setIsWriteBlogOpen(false);
            flashNotice('success', `Published "${blog.title}" to the Journal.`);
            onNavigate('blog-post', blog.slug);
          }}
        />
      )}
    </div>
  );
}
