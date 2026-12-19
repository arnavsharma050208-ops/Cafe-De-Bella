import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  MENU_ITEMS,
  type CafeMoment,
  type MenuCategory,
  type MenuItem,
} from './data/cafeData';
import type {
  CartItem,
  OrderFeedback,
  OrderReceipt,
  SavedOrderReceipt,
  UserRewardsProfile,
} from './types/order';
import { FREE_DRINK_GOAL_PTS, Header } from './components/Header';
import { ProductDetailModal } from './components/ProductDetailModal';
import { OrderBagDrawer } from './components/OrderBagDrawer';
import { OrderReceiptsModal } from './components/OrderReceiptsModal';
import { BaristaTipCard } from './components/BaristaTipCard';
import { SupportChatWidget } from './components/SupportChatWidget';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { ComparePage } from './pages/ComparePage';
import { ReservePage } from './pages/ReservePage';
import { StoryPage } from './pages/StoryPage';
import { ContactPage } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';
import { BlogListPage } from './pages/BlogListPage';
import { BlogPostPage } from './pages/BlogPostPage';
import { LegalPage } from './pages/LegalPage';
import { DEFAULT_SITE_SETTINGS, type CafeSiteSettings } from './types/cafeSettings';
import { fetchCatalog } from './utils/cafeApi';
import { useDaylightTheme, type AmbiencePreference } from './hooks/useDaylightTheme';
import { useOrderReadyNotifier } from './hooks/useOrderReadyNotifier';
import { usePageSeo } from './hooks/usePageSeo';
import {
  getBlogSlugFromPath,
  getPageFromPath,
  getPathForPage,
  type AppPage,
} from './utils/navigation';

const REWARDS_STORAGE_KEY = 'cafe_de_bella_rewards_v2';
const RECEIPTS_STORAGE_KEY = 'cafe_de_bella_receipts_v1';
const FEEDBACK_STORAGE_KEY = 'cafe_de_bella_feedback_v1';

const DEFAULT_REWARDS_PROFILE: UserRewardsProfile = {
  memberName: 'Bella Guest',
  points: 0,
  freeDrinkCredits: 0,
  history: [],
};

function loadInitialProfile(): UserRewardsProfile {
  try {
    const raw = window.localStorage.getItem(REWARDS_STORAGE_KEY);
    if (!raw) return DEFAULT_REWARDS_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserRewardsProfile>;
    if (typeof parsed.points !== 'number' || typeof parsed.memberName !== 'string') {
      return DEFAULT_REWARDS_PROFILE;
    }
    return {
      memberName: parsed.memberName || 'Bella Guest',
      points: Math.max(0, parsed.points),
      freeDrinkCredits: typeof parsed.freeDrinkCredits === 'number' ? Math.max(0, parsed.freeDrinkCredits) : 0,
      history: Array.isArray(parsed.history) ? parsed.history : DEFAULT_REWARDS_PROFILE.history,
    };
  } catch {
    return DEFAULT_REWARDS_PROFILE;
  }
}

function loadInitialReceipts(): SavedOrderReceipt[] {
  try {
    const raw = window.localStorage.getItem(RECEIPTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadInitialFeedback(): Record<string, OrderFeedback> {
  try {
    const raw = window.localStorage.getItem(FEEDBACK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export default function App() {
  const [currentPage, setCurrentPage] = useState<AppPage>(() =>
    getPageFromPath(window.location.pathname)
  );
  const [activeBlogSlug, setActiveBlogSlug] = useState<string | null>(() =>
    getBlogSlugFromPath(window.location.pathname)
  );
  const [menuItems, setMenuItems] = useState<MenuItem[]>(MENU_ITEMS);
  const [siteSettings, setSiteSettings] = useState<CafeSiteSettings>(DEFAULT_SITE_SETTINGS);
  const [activeCategory, setActiveCategory] = useState<'All' | MenuCategory>('All');
  const [activeMoment, setActiveMoment] = useState<'All' | CafeMoment>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('study-booth');

  const [inspectedItem, setInspectedItem] = useState<MenuItem | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([
    'velvet-cortado',
    'yuzu-ceremonial-matcha',
  ]);

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isBagOpen, setIsBagOpen] = useState(false);
  const [bagInitialTab, setBagInitialTab] = useState<'bag' | 'track'>('bag');
  const [activeOrder, setActiveOrder] = useState<OrderReceipt | null>(null);
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);
  const [rewardsProfile, setRewardsProfile] = useState<UserRewardsProfile>(loadInitialProfile);
  const [orderHistory, setOrderHistory] = useState<SavedOrderReceipt[]>(loadInitialReceipts);
  const [feedbackByOrder, setFeedbackByOrder] = useState<Record<string, OrderFeedback>>(
    loadInitialFeedback
  );
  const [isReceiptsOpen, setIsReceiptsOpen] = useState(false);
  const [activeTipItem, setActiveTipItem] = useState<MenuItem | null>(null);
  const { preference: ambiencePreference, setPreference: setAmbiencePreference, activeLabel: ambienceLabel } =
    useDaylightTheme();

  const navigate = useCallback((page: AppPage, blogSlug?: string) => {
    const resolvedSlug = page === 'blog-post' ? blogSlug ?? null : null;
    const targetPath = getPathForPage(page, resolvedSlug ?? undefined);
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ page, blogSlug: resolvedSlug }, '', targetPath);
    }
    setActiveBlogSlug(resolvedSlug);
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPage(getPageFromPath(window.location.pathname));
      setActiveBlogSlug(getBlogSlugFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  usePageSeo(currentPage, activeBlogSlug);

  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((catalog) => {
        if (!active) return;
        setMenuItems(catalog.items);
        setSiteSettings(catalog.settings);
      })
      .catch(() => {
        // Keep bundled defaults if fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCatalogUpdated = useCallback((items: MenuItem[], settings?: CafeSiteSettings) => {
    setMenuItems(items);
    if (settings) setSiteSettings(settings);
  }, []);

  const handleActiveOrderReady = useCallback((orderCode: string) => {
    setActiveOrder((prev) =>
      prev && prev.orderCode === orderCode ? { ...prev, status: 'Ready' } : prev
    );
    setOrderHistory((prev) =>
      prev.map((r) => (r.orderCode === orderCode ? { ...r, status: 'Ready' } : r))
    );
  }, []);

  const {
    permission: notificationPermission,
    alertsEnabled: notificationAlertsEnabled,
    setAlertsEnabled: setNotificationAlertsEnabled,
    requestPermission: requestNotificationPermission,
  } = useOrderReadyNotifier(activeOrder, handleActiveOrderReady);

  const handleToggleOrderAlerts = async () => {
    if (notificationPermission === 'granted') {
      setNotificationAlertsEnabled((prev) => !prev);
      return;
    }
    await requestNotificationPermission();
  };

  useEffect(() => {
    if (!activeTipItem) return;
    const timer = window.setTimeout(() => {
      setActiveTipItem((curr) => (curr?.id === activeTipItem.id ? null : curr));
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [activeTipItem]);

  useEffect(() => {
    if (inspectedItem) {
      setActiveTipItem(null);
    }
  }, [inspectedItem]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REWARDS_STORAGE_KEY, JSON.stringify(rewardsProfile));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [rewardsProfile]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(orderHistory));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [orderHistory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(feedbackByOrder));
    } catch {
      // Ignore storage quota restrictions
    }
  }, [feedbackByOrder]);

  const bagCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const handleAddToCart = (newCartItem: CartItem) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.cartKey === newCartItem.cartKey);
      if (existing) {
        return prev.map((i) =>
          i.cartKey === newCartItem.cartKey
            ? { ...i, quantity: Math.min(20, i.quantity + newCartItem.quantity) }
            : i
        );
      }
      return [...prev, newCartItem];
    });
  };

  const handleQuickAdd = (item: MenuItem) => {
    const defaultSize = item.sizeOptions[0];
    const defaultMilk = item.milkOptions?.[0];
    const cartKey = [item.id, defaultSize.id, defaultMilk?.id ?? 'none', '', ''].join('|');
    handleAddToCart({
      cartKey,
      itemId: item.id,
      name: item.name,
      category: item.category,
      imageUrl: item.imageUrl,
      sizeId: defaultSize.id,
      sizeLabel: defaultSize.label,
      milkId: defaultMilk?.id,
      milkLabel: defaultMilk?.label,
      addonIds: [],
      addonLabels: [],
      unitPrice: Number((item.price + defaultSize.priceDelta + (defaultMilk?.priceDelta ?? 0)).toFixed(2)),
      quantity: 1,
    });
    setRecentlyAddedId(item.id);
    if (item.baristaTip && !inspectedItem) {
      setActiveTipItem(item);
    }
    setTimeout(() => {
      setRecentlyAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  const handleUpdateQty = (cartKey: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.cartKey === cartKey ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    setCartItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  };

  const handleToggleCompare = (itemId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(itemId)) return prev.filter((id) => id !== itemId);
      if (prev.length >= 3) return [...prev.slice(1), itemId];
      return [...prev, itemId];
    });
  };

  const handleSwapCompareSlot = (index: number, newItemId: string) => {
    setCompareIds((prev) => {
      const next = [...prev];
      next[index] = newItemId;
      return next;
    });
  };

  const handleMomentClick = (momentId: CafeMoment, zoneId: string) => {
    setActiveMoment(momentId);
    setActiveCategory('All');
    setSelectedZoneId(zoneId);
    navigate('menu');
  };

  const pairingItem = inspectedItem
    ? menuItems.find((m) => m.id === inspectedItem.pairingId)
    : undefined;

  const handleOrderPlacedRewards = (order: OrderReceipt) => {
    const earned = Math.max(10, Math.round(order.subtotal / 10));
    const savedReceipt: SavedOrderReceipt = { ...order, pointsEarned: earned };
    setOrderHistory((prev) => [
      savedReceipt,
      ...prev.filter((r) => r.orderCode !== order.orderCode),
    ]);
    setRewardsProfile((prev) => ({
      ...prev,
      memberName: prev.memberName === 'Bella Guest' ? order.customerName : prev.memberName,
      points: prev.points + earned,
      history: [
        {
          id: `order-${order.orderCode}-${Date.now()}`,
          label: `Order ${order.orderCode}`,
          pointsDelta: earned,
          dateLabel: 'Today',
        },
        ...prev.history,
      ].slice(0, 10),
    }));
  };

  const handleOrderTracked = (order: OrderReceipt) => {
    setActiveOrder(order);
    setOrderHistory((prev) =>
      prev.map((r) =>
        r.orderCode === order.orderCode ? { ...r, status: order.status } : r
      )
    );
  };

  const handleFeedbackSubmitted = (feedback: OrderFeedback) => {
    setFeedbackByOrder((prev) => ({
      ...prev,
      [feedback.orderCode]: feedback,
    }));
  };

  const handleReorderFromReceipt = (receipt: SavedOrderReceipt) => {
    for (const line of receipt.items) {
      const menuItem = menuItems.find((m) => m.id === line.itemId);
      if (!menuItem) continue;
      const matchedSize =
        menuItem.sizeOptions.find((s) => s.label === line.sizeLabel) ??
        menuItem.sizeOptions[0];
      const matchedMilk = line.milkLabel
        ? menuItem.milkOptions?.find((m) => m.label === line.milkLabel)
        : menuItem.milkOptions?.[0];
      const matchedAddons = menuItem.addonOptions.filter((a) =>
        line.addonLabels.includes(a.label)
      );
      const addonIds = matchedAddons.map((a) => a.id).sort();
      const cartKey = [
        menuItem.id,
        matchedSize.id,
        matchedMilk?.id ?? 'none',
        addonIds.join(','),
        line.specialInstructions ?? '',
      ].join('|');

      handleAddToCart({
        cartKey,
        itemId: menuItem.id,
        name: menuItem.name,
        category: menuItem.category,
        imageUrl: menuItem.imageUrl,
        sizeId: matchedSize.id,
        sizeLabel: matchedSize.label,
        milkId: matchedMilk?.id,
        milkLabel: matchedMilk?.label,
        addonIds,
        addonLabels: matchedAddons.map((a) => a.label),
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        specialInstructions: line.specialInstructions,
      });
    }
    setIsReceiptsOpen(false);
    setBagInitialTab('bag');
    setIsBagOpen(true);
  };

  const handleReservationRewards = (guestName: string, reservationCode: string) => {
    setRewardsProfile((prev) => ({
      ...prev,
      memberName: prev.memberName === 'Bella Guest' ? guestName : prev.memberName,
      points: prev.points + 25,
      history: [
        {
          id: `res-${reservationCode}-${Date.now()}`,
          label: `Table Booking ${reservationCode}`,
          pointsDelta: 25,
          dateLabel: 'Today',
        },
        ...prev.history,
      ].slice(0, 10),
    }));
  };

  const handleRedeemFreeDrink = () => {
    setRewardsProfile((prev) => {
      if (prev.points < FREE_DRINK_GOAL_PTS) return prev;
      return {
        ...prev,
        points: prev.points - FREE_DRINK_GOAL_PTS,
        freeDrinkCredits: prev.freeDrinkCredits + 1,
        history: [
          {
            id: `redeem-${Date.now()}`,
            label: 'Free Drink Reward Claimed',
            pointsDelta: -FREE_DRINK_GOAL_PTS,
            dateLabel: 'Today',
          },
          ...prev.history,
        ].slice(0, 10),
      };
    });
  };

  if (currentPage === 'admin') {
    return (
      <AdminPage
        onNavigate={navigate}
        onCatalogUpdated={handleCatalogUpdated}
      />
    );
  }

  return (
    <div id="top" className="flex min-h-screen flex-col text-[#18181B]">
      <Header
        currentPage={currentPage}
        bagCount={bagCount}
        compareCount={compareIds.length}
        receiptCount={orderHistory.length}
        profile={rewardsProfile}
        onNavigate={navigate}
        onUpdateMemberName={(name) =>
          setRewardsProfile((prev) => ({ ...prev, memberName: name }))
        }
        onRedeemFreeDrink={handleRedeemFreeDrink}
        onOpenBag={() => {
          setBagInitialTab('bag');
          setIsBagOpen(true);
        }}
        onOpenReceipts={() => setIsReceiptsOpen(true)}
      />

      <main className="flex-1">
        {currentPage === 'home' && (
          <HomePage
            menuItems={menuItems}
            siteSettings={siteSettings}
            activeMoment={activeMoment}
            activeOrder={activeOrder}
            feedbackByOrder={feedbackByOrder}
            compareIds={compareIds}
            recentlyAddedId={recentlyAddedId}
            notificationPermission={notificationPermission}
            notificationAlertsEnabled={notificationAlertsEnabled}
            onNavigate={navigate}
            onMomentClick={handleMomentClick}
            onInspectItem={setInspectedItem}
            onToggleCompare={handleToggleCompare}
            onQuickAdd={handleQuickAdd}
            onShowBaristaTip={setActiveTipItem}
            onFeedbackSubmitted={handleFeedbackSubmitted}
            onToggleOrderAlerts={handleToggleOrderAlerts}
            onOpenTrackBag={() => {
              setBagInitialTab('track');
              setIsBagOpen(true);
            }}
            onDismissActiveOrder={() => setActiveOrder(null)}
          />
        )}

        {currentPage === 'menu' && (
          <MenuPage
            menuItems={menuItems}
            activeCategory={activeCategory}
            activeMoment={activeMoment}
            searchQuery={searchQuery}
            compareIds={compareIds}
            recentlyAddedId={recentlyAddedId}
            onChangeCategory={setActiveCategory}
            onChangeMoment={setActiveMoment}
            onChangeSearch={setSearchQuery}
            onInspectItem={setInspectedItem}
            onToggleCompare={handleToggleCompare}
            onQuickAdd={handleQuickAdd}
            onShowBaristaTip={setActiveTipItem}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'compare' && (
          <ComparePage
            allItems={menuItems}
            selectedIds={compareIds}
            recentlyAddedId={recentlyAddedId}
            onSwapSlot={handleSwapCompareSlot}
            onRemoveItem={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
            onAddSlot={(id) =>
              setCompareIds((prev) =>
                prev.includes(id) || prev.length >= 3 ? prev : [...prev, id]
              )
            }
            onSetPreset={(ids) => setCompareIds(ids)}
            onQuickAddToCart={handleQuickAdd}
            onInspectItem={setInspectedItem}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'reserve' && (
          <ReservePage
            siteSettings={siteSettings}
            selectedZoneId={selectedZoneId}
            onSelectZone={setSelectedZoneId}
            onReservationConfirmed={handleReservationRewards}
            onNavigate={navigate}
          />
        )}

        {currentPage === 'story' && <StoryPage onNavigate={navigate} />}

        {currentPage === 'contact' && (
          <ContactPage siteSettings={siteSettings} onNavigate={navigate} />
        )}

        {currentPage === 'blog' && <BlogListPage onNavigate={navigate} />}

        {currentPage === 'blog-post' && activeBlogSlug && (
          <BlogPostPage slug={activeBlogSlug} onNavigate={navigate} />
        )}

        {currentPage === 'privacy' && (
          <LegalPage kind="privacy" siteSettings={siteSettings} onNavigate={navigate} />
        )}

        {currentPage === 'terms' && (
          <LegalPage kind="terms" siteSettings={siteSettings} onNavigate={navigate} />
        )}
      </main>

      <footer className="border-t border-zinc-900/10 bg-[var(--cafe-canvas)] py-10 cafe-theme-transition">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
            }}
            className="flex items-center gap-3"
          >
            <img
              src="/assets/aistudio/cafe_logo_da01adeb.png"
              alt="Cafe de Bella brand logo"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-lg object-cover shrink-0 shadow-xs"
            />
            <div>
              <p className="font-display text-lg font-semibold text-zinc-900">
                {siteSettings.cafeName}
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                {siteSettings.tagline} · {siteSettings.address}
              </p>
            </div>
          </a>
          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-zinc-600">
            <label className="inline-flex items-center gap-2 text-zinc-500">
              <span>Ambience ({ambienceLabel}):</span>
              <select
                aria-label="Cafe daylight ambience theme"
                value={ambiencePreference}
                onChange={(e) => setAmbiencePreference(e.target.value as AmbiencePreference)}
                className="rounded-md border border-zinc-900/15 bg-white px-2 py-1 text-xs font-medium text-zinc-800 focus:border-[#B80C0C] focus:outline-none"
              >
                <option value="auto">Auto (Local Time)</option>
                <option value="morning">Morning Sun</option>
                <option value="midday">Midday Light</option>
                <option value="afternoon">Golden Afternoon</option>
                <option value="evening">Evening Twilight</option>
              </select>
            </label>
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                navigate('menu');
              }}
              className="hover:text-zinc-900"
            >
              Menu
            </a>
            <a
              href="/compare"
              onClick={(e) => {
                e.preventDefault();
                navigate('compare');
              }}
              className="hover:text-zinc-900"
            >
              Compare
            </a>
            <a
              href="/reserve"
              onClick={(e) => {
                e.preventDefault();
                navigate('reserve');
              }}
              className="hover:text-zinc-900"
            >
              Reserve
            </a>
            <a
              href="/story"
              onClick={(e) => {
                e.preventDefault();
                navigate('story');
              }}
              className="hover:text-zinc-900"
            >
              Story
            </a>
            <a
              href="/contact"
              onClick={(e) => {
                e.preventDefault();
                navigate('contact');
              }}
              className="hover:text-zinc-900"
            >
              Contact
            </a>
            <a
              href="/blog"
              onClick={(e) => {
                e.preventDefault();
                navigate('blog');
              }}
              className="hover:text-zinc-900"
            >
              Journal
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                navigate('privacy');
              }}
              className="hover:text-zinc-900"
            >
              Privacy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                navigate('terms');
              }}
              className="hover:text-zinc-900"
            >
              Terms
            </a>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                navigate('admin');
              }}
              className="text-zinc-500 hover:text-[#B80C0C]"
            >
              Admin
            </a>
            <span className="text-zinc-400">© 2026 {siteSettings.cafeName}</span>
          </div>
        </div>
      </footer>

      <ProductDetailModal
        item={inspectedItem}
        pairingItem={pairingItem}
        isCompared={inspectedItem ? compareIds.includes(inspectedItem.id) : false}
        onClose={() => setInspectedItem(null)}
        onAddToCart={handleAddToCart}
        onToggleCompare={handleToggleCompare}
        onSelectItem={(next) => setInspectedItem(next)}
      />

      <OrderBagDrawer
        isOpen={isBagOpen}
        initialTab={bagInitialTab}
        selectedTrackOrder={activeOrder}
        items={cartItems}
        feedbackByOrder={feedbackByOrder}
        notificationPermission={notificationPermission}
        notificationAlertsEnabled={notificationAlertsEnabled}
        onClose={() => setIsBagOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveCartItem}
        onClearBag={() => setCartItems([])}
        onOrderTracked={handleOrderTracked}
        onOrderPlaced={handleOrderPlacedRewards}
        onFeedbackSubmitted={handleFeedbackSubmitted}
        onToggleOrderAlerts={handleToggleOrderAlerts}
      />

      <OrderReceiptsModal
        isOpen={isReceiptsOpen}
        receipts={orderHistory}
        onClose={() => setIsReceiptsOpen(false)}
        onTrackOrder={(receipt) => {
          setActiveOrder(receipt);
          setIsReceiptsOpen(false);
          setBagInitialTab('track');
          setIsBagOpen(true);
        }}
        onReorder={handleReorderFromReceipt}
      />

      <AnimatePresence>
        {activeTipItem?.baristaTip && !inspectedItem && !isBagOpen && !isReceiptsOpen && (
          <div className="pointer-events-none fixed bottom-20 right-5 z-40 flex w-[calc(100vw-2.5rem)] max-w-sm justify-end">
            <div className="pointer-events-auto w-full">
              <BaristaTipCard
                key={activeTipItem.id}
                itemName={activeTipItem.name}
                tip={activeTipItem.baristaTip}
                variant="floating"
                onDismiss={() => setActiveTipItem(null)}
              />
            </div>
          </div>
        )}
      </AnimatePresence>

      <SupportChatWidget
        siteSettings={siteSettings}
        onNavigate={navigate}
        suppressed={Boolean(inspectedItem || isBagOpen || isReceiptsOpen)}
      />
    </div>
  );
}
