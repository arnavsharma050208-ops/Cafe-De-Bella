import { useEffect, useState } from 'react';
import { ArrowRight, Check, Clock, Coffee, Scale, X } from 'lucide-react';
import {
  CAFE_MOMENTS,
  HERO_IMAGE_PATH,
  MENU_ITEMS,
  type CafeMoment,
  type MenuItem,
} from '../data/cafeData';
import { DEFAULT_SITE_SETTINGS, type CafeSiteSettings } from '../types/cafeSettings';
import type { OrderFeedback, OrderReceipt } from '../types/order';
import type { BlogPost } from '../types/seo';
import type { AppPage } from '../utils/navigation';
import { formatCurrency } from '../utils/currency';
import { fetchPublicBlogs } from '../utils/seoApi';
import { ItemMedia } from '../components/ItemMedia';
import { OrderStatusTracker } from '../components/OrderStatusTracker';

interface HomePageProps {
  menuItems?: MenuItem[];
  siteSettings?: CafeSiteSettings;
  activeMoment: 'All' | CafeMoment;
  activeOrder: OrderReceipt | null;
  feedbackByOrder: Record<string, OrderFeedback>;
  compareIds: string[];
  recentlyAddedId: string | null;
  notificationPermission: NotificationPermission | 'unsupported';
  notificationAlertsEnabled: boolean;
  onNavigate: (page: AppPage, blogSlug?: string) => void;
  onMomentClick: (momentId: CafeMoment, recommendedZoneId: string) => void;
  onInspectItem: (item: MenuItem) => void;
  onToggleCompare: (itemId: string) => void;
  onQuickAdd: (item: MenuItem) => void;
  onShowBaristaTip: (item: MenuItem) => void;
  onFeedbackSubmitted: (feedback: OrderFeedback) => void;
  onToggleOrderAlerts: () => void;
  onOpenTrackBag: () => void;
  onDismissActiveOrder: () => void;
}

const FEATURED_IDS = [
  'velvet-cortado',
  'yuzu-ceremonial-matcha',
  'wild-mushroom-brioche',
];

export function HomePage({
  menuItems = MENU_ITEMS,
  siteSettings = DEFAULT_SITE_SETTINGS,
  activeMoment,
  activeOrder,
  feedbackByOrder,
  compareIds,
  recentlyAddedId,
  notificationPermission,
  notificationAlertsEnabled,
  onNavigate,
  onMomentClick,
  onInspectItem,
  onToggleCompare,
  onQuickAdd,
  onShowBaristaTip,
  onFeedbackSubmitted,
  onToggleOrderAlerts,
  onOpenTrackBag,
  onDismissActiveOrder,
}: HomePageProps) {
  const [featuredBlogs, setFeaturedBlogs] = useState<BlogPost[]>([]);

  useEffect(() => {
    let active = true;
    fetchPublicBlogs()
      .then((posts) => {
        if (active) setFeaturedBlogs(posts.slice(0, 3));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const featuredItems = (() => {
    const matched = FEATURED_IDS.map((id) => menuItems.find((m) => m.id === id)).filter(
      (item): item is MenuItem => Boolean(item)
    );
    if (matched.length >= 3) return matched;
    const extras = menuItems.filter((m) => !matched.some((f) => f.id === m.id));
    return [...matched, ...extras].slice(0, 3);
  })();

  return (
    <div>
      {/* Hero Split + 4-Column Cafe Moments Strip */}
      <section className="mx-auto max-w-6xl px-6 pt-10 pb-14 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="flex flex-col justify-between lg:col-span-6 lg:py-4">
            <div>
              <p className="text-xs font-medium text-zinc-500">
                {siteSettings.address} · {siteSettings.weekdayHours}
              </p>
              <h1 className="font-display mt-3 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] text-balance">
                {siteSettings.heroHeadline}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600">
                {siteSettings.heroSubheadline}
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('menu');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B80C0C] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap"
              >
                <span>Explore Menu & Ingredients</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="/reserve"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('reserve');
                }}
                className="inline-flex items-center rounded-lg border border-zinc-900/15 bg-white px-6 py-3 text-sm font-medium text-zinc-900 transition-colors hover:border-zinc-900/30 whitespace-nowrap"
              >
                Reserve a Table
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-72 w-full overflow-hidden rounded-xl border border-zinc-900/10 bg-[#EDE8E4] sm:h-96 lg:h-full lg:min-h-[420px]">
              <img
                src={HERO_IMAGE_PATH}
                alt="Sunlit interior of Cafe de Bella with arched steel windows, linen booths, oak tables, and espresso counter"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-left"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column Moments Strip below Hero Split */}
        <div className="mt-8 grid grid-cols-1 gap-4 border-t border-zinc-900/10 pt-8 sm:grid-cols-2 lg:grid-cols-4">
          {CAFE_MOMENTS.map((moment) => {
            const active = activeMoment === moment.id;
            return (
              <button
                key={moment.id}
                type="button"
                onClick={() => onMomentClick(moment.id, moment.recommendedZoneId)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  active
                    ? 'border-[#B80C0C] bg-white shadow-xs'
                    : 'border-zinc-900/10 bg-white/70 hover:border-zinc-900/25 hover:bg-white'
                }`}
              >
                <p className="text-sm font-semibold text-zinc-900">{moment.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">{moment.subtitle}</p>
              </button>
            );
          })}
        </div>

        {activeOrder && (
          <div className="mt-8 border-t border-zinc-900/10 pt-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex-1">
                <OrderStatusTracker
                  order={activeOrder}
                  existingFeedback={feedbackByOrder[activeOrder.orderCode] ?? null}
                  onFeedbackSubmitted={onFeedbackSubmitted}
                  notificationPermission={notificationPermission}
                  notificationAlertsEnabled={notificationAlertsEnabled}
                  onToggleOrderAlerts={onToggleOrderAlerts}
                />
              </div>
              <div className="flex items-center gap-3 self-end lg:self-center">
                <button
                  type="button"
                  onClick={onOpenTrackBag}
                  className="rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 hover:border-[#B80C0C] whitespace-nowrap"
                >
                  View Receipt
                </button>
                <button
                  type="button"
                  onClick={onDismissActiveOrder}
                  aria-label="Dismiss active order tracker"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-900/10 bg-white text-zinc-500 hover:text-zinc-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Featured Signature Offerings */}
      <section className="border-t border-zinc-900/10 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-zinc-500">Featured Collection</p>
              <h2 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl text-balance">
                Three house favorites to begin with.
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/compare"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('compare');
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-4 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:border-[#B80C0C] whitespace-nowrap tabular-nums"
              >
                <Scale className="h-4 w-4 text-[#B80C0C]" aria-hidden="true" />
                <span>Compare ({compareIds.length}/3)</span>
              </a>
              <a
                href="/menu"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('menu');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#B80C0C] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap"
              >
                <span>View Full Menu ({menuItems.length})</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-3">
            {featuredItems.map((item) => {
              const isCompared = compareIds.includes(item.id);
              const justAdded = recentlyAddedId === item.id;
              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] transition-transform duration-150 hover:-translate-y-0.5 hover:shadow-md cafe-theme-transition"
                >
                  <button
                    type="button"
                    onClick={() => onInspectItem(item)}
                    className="aspect-[4/3] w-full overflow-hidden bg-[var(--cafe-surface-soft)] text-left focus-visible:outline-2 focus-visible:outline-[#B80C0C]"
                  >
                    <ItemMedia
                      imageUrl={item.imageUrl}
                      illustrationType={item.illustrationType}
                      alt={item.name}
                      title={item.name}
                      className="transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                        <div className="flex items-center gap-2">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {item.caffeineMg > 0 ? `${item.caffeineMg} mg caffeine` : `${item.calories} kcal`}
                          </span>
                        </div>
                        {item.baristaTip && (
                          <button
                            type="button"
                            onClick={() => onShowBaristaTip(item)}
                            className="inline-flex items-center gap-1 font-medium text-[#B80C0C] hover:underline whitespace-nowrap"
                          >
                            <Coffee className="h-3 w-3" aria-hidden="true" />
                            <span>Barista Tip</span>
                          </button>
                        )}
                      </div>

                      <div className="mt-1.5 flex items-baseline justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item)}
                          className="text-left text-base font-semibold text-zinc-900 hover:underline underline-offset-4"
                        >
                          {item.name}
                        </button>
                        <span className="font-mono-tabular text-sm font-semibold text-zinc-900 shrink-0">
                          {formatCurrency(item.price)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                        {item.tagline}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-zinc-900/10 pt-4">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item)}
                          className="text-xs font-semibold text-zinc-800 hover:text-[#B80C0C] hover:underline underline-offset-4 whitespace-nowrap"
                        >
                          Ingredients
                        </button>
                        <span className="text-zinc-300" aria-hidden="true">
                          /
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleCompare(item.id)}
                          className={`text-xs font-medium whitespace-nowrap ${
                            isCompared
                              ? 'font-semibold text-[#B80C0C]'
                              : 'text-zinc-500 hover:text-zinc-900'
                          }`}
                        >
                          {isCompared ? 'In Compare' : 'Compare'}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onQuickAdd(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap shrink-0"
                      >
                        {justAdded ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Added</span>
                          </>
                        ) : (
                          <span>Add to Order</span>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Coffee Journal Band */}
      {featuredBlogs.length > 0 && (
        <section className="border-t border-zinc-900/10 bg-[var(--cafe-canvas)] py-16 lg:py-20 cafe-theme-transition">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="text-xs font-medium text-[#B80C0C]">Coffee Journal</p>
                <h2 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
                  Guides &amp; Stories From Our Bar
                </h2>
              </div>
              <a
                href="/blog"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('blog');
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B80C0C] hover:underline underline-offset-4 whitespace-nowrap"
              >
                <span>Read all articles</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-3">
              {featuredBlogs.map((post) => (
                <article
                  key={post.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-zinc-900/10 bg-white transition-colors hover:border-[#BD8A55]"
                >
                  <a
                    href={`/blog/${post.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('blog-post', post.slug);
                    }}
                    className="aspect-[16/10] w-full overflow-hidden bg-[#E8D9C8]"
                  >
                    <img
                      src={post.image.url}
                      alt={post.image.alt}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </a>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs font-medium text-[#4C2F24]/75">
                      {post.category} · {post.authorName}
                    </p>
                    <h3 className="font-display mt-1.5 text-lg font-semibold leading-snug text-zinc-900">
                      <a
                        href={`/blog/${post.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('blog-post', post.slug);
                        }}
                        className="hover:text-[#B80C0C]"
                      >
                        {post.title}
                      </a>
                    </h3>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-zinc-600 line-clamp-3">
                      {post.excerpt}
                    </p>
                    <div className="mt-4 flex items-center justify-between border-t border-zinc-900/10 pt-3 text-xs text-zinc-500">
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {post.readingTimeMinutes} min read
                      </span>
                      <a
                        href={`/blog/${post.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate('blog-post', post.slug);
                        }}
                        className="font-medium text-[#B80C0C] hover:underline"
                      >
                        Read guide
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Dedicated Pages Directory Band */}
      <section className="border-t border-zinc-900/10 bg-[var(--cafe-surface-muted)] py-16 lg:py-20 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-xl border border-zinc-900/10 bg-white p-7">
              <div>
                <p className="text-xs font-medium text-zinc-500">Seating & Reservations</p>
                <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                  Book a booth, date nook, or oak table
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                  Choose your exact seating zone with power outlets, courtyard sunlight, and quiet
                  acoustics before you arrive.
                </p>
              </div>
              <a
                href="/reserve"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('reserve');
                }}
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#B80C0C] hover:underline underline-offset-4"
              >
                <span>Explore Seating Zones</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-zinc-900/10 bg-white p-7">
              <div>
                <p className="text-xs font-medium text-zinc-500">Roastery & Philosophy</p>
                <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                  Crafted for focus and conversation
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                  Meet our head barista, tea specialist, and baker, and trace every single-origin
                  coffee and tea harvest on our menu.
                </p>
              </div>
              <a
                href="/story"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('story');
                }}
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#B80C0C] hover:underline underline-offset-4"
              >
                <span>Read Our Story</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-zinc-900/10 bg-white p-7">
              <div>
                <p className="text-xs font-medium text-zinc-500">Hours & Direct Concierge</p>
                <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                  Plan a visit or group pre-order
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-zinc-600">
                  Questions about allergens, pastry boxes, or study group reservations in Rajouri
                  Garden, New Delhi? Message our cafe desk directly.
                </p>
              </div>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#B80C0C] hover:underline underline-offset-4"
              >
                <span>Contact & Visit Guide</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
