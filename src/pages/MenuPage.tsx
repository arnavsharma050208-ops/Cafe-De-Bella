import { useMemo, useState } from 'react';
import { ArrowRight, Check, Coffee, Scale, Search } from 'lucide-react';
import {
  CAFE_MOMENTS,
  MENU_CATEGORIES,
  MENU_ITEMS,
  type CafeMoment,
  type MenuCategory,
  type MenuItem,
} from '../data/cafeData';
import type { AppPage } from '../utils/navigation';
import { formatCurrency } from '../utils/currency';
import { ItemMedia } from '../components/ItemMedia';

interface MenuPageProps {
  menuItems?: MenuItem[];
  activeCategory: 'All' | MenuCategory;
  activeMoment: 'All' | CafeMoment;
  searchQuery: string;
  compareIds: string[];
  recentlyAddedId: string | null;
  onChangeCategory: (category: 'All' | MenuCategory) => void;
  onChangeMoment: (moment: 'All' | CafeMoment) => void;
  onChangeSearch: (query: string) => void;
  onInspectItem: (item: MenuItem) => void;
  onToggleCompare: (itemId: string) => void;
  onQuickAdd: (item: MenuItem) => void;
  onShowBaristaTip: (item: MenuItem) => void;
  onNavigate: (page: AppPage) => void;
}

const DIETARY_FILTERS = ['All', 'Chicken', 'Vegan', 'Dairy-Free', 'Gluten-Free'] as const;
type DietaryFilter = (typeof DIETARY_FILTERS)[number];

export function MenuPage({
  menuItems = MENU_ITEMS,
  activeCategory,
  activeMoment,
  searchQuery,
  compareIds,
  recentlyAddedId,
  onChangeCategory,
  onChangeMoment,
  onChangeSearch,
  onInspectItem,
  onToggleCompare,
  onQuickAdd,
  onShowBaristaTip,
  onNavigate,
}: MenuPageProps) {
  const [dietaryFilter, setDietaryFilter] = useState<DietaryFilter>('All');

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (activeCategory !== 'All' && item.category !== activeCategory) return false;
      if (activeMoment !== 'All' && item.bestMoment !== activeMoment) return false;
      if (dietaryFilter !== 'All') {
        const matchesDiet = item.dietaryTags.some((tag) =>
          tag.toLowerCase().includes(dietaryFilter.toLowerCase())
        );
        if (!matchesDiet) return false;
      }
      if (q) {
        const hay = [
          item.name,
          item.tagline,
          item.origin,
          ...item.tastingNotes,
          ...item.dietaryTags,
          ...item.ingredients.map((i) => i.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menuItems, activeCategory, activeMoment, dietaryFilter, searchQuery]);

  const compareItems = compareIds
    .map((id) => menuItems.find((m) => m.id === id))
    .filter((m): m is MenuItem => Boolean(m));

  const minPrice = menuItems.length > 0 ? Math.min(...menuItems.map((i) => i.price)) : 0;
  const maxPrice = menuItems.length > 0 ? Math.max(...menuItems.map((i) => i.price)) : 0;

  return (
    <div className="min-h-[calc(100vh-140px)]">
      {/* Spacious Editorial Header Band */}
      <section className="border-b border-zinc-900/10 bg-[var(--cafe-canvas)] py-12 lg:py-16 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-zinc-500">
                Seasonal Menu · {menuItems.length} Handcrafted Offerings · ₹{minPrice} – ₹{maxPrice} Base Pricing
              </p>
              <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl text-balance">
                Explore the menu & discover every ingredient.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-zinc-600">
                Single-origin espresso, stone-milled Uji matcha, 72-hour cultured butter pastries,
                and sourdough plates. Click any card for full nutrition and farm-level sourcing.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-72 sm:flex-none">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onChangeSearch(e.target.value)}
                  placeholder="Search beans, matcha, notes..."
                  aria-label="Search menu items and ingredients"
                  className="w-full rounded-lg border border-zinc-900/15 bg-white py-2.5 pl-10 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-[#B80C0C] focus:outline-none"
                />
              </div>

              <a
                href="/compare"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('compare');
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:border-[#B80C0C] whitespace-nowrap shrink-0 tabular-nums"
              >
                <Scale className="h-4 w-4 text-[#B80C0C]" aria-hidden="true" />
                <span>Open Compare ({compareIds.length}/3)</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Section */}
      <section className="bg-white py-12 lg:py-16">
        <div className="mx-auto max-w-6xl px-6">
          {/* Filter Controls */}
          <div className="flex flex-col gap-4 border-b border-zinc-900/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--cafe-surface-muted)] p-1 cafe-theme-transition">
              {(['All', ...MENU_CATEGORIES] as const).map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onChangeCategory(cat)}
                    className={`rounded-md px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-zinc-900 shadow-xs'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5">
                {DIETARY_FILTERS.map((diet) => {
                  const active = dietaryFilter === diet;
                  return (
                    <button
                      key={diet}
                      type="button"
                      onClick={() => setDietaryFilter(diet)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#B80C0C] text-white'
                          : 'bg-[var(--cafe-surface-muted)] text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {diet === 'All' ? 'All Diets' : diet}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="menu-moment-filter" className="text-xs font-medium text-zinc-500">
                  Moment:
                </label>
                <select
                  id="menu-moment-filter"
                  value={activeMoment}
                  onChange={(e) => onChangeMoment(e.target.value as 'All' | CafeMoment)}
                  className="rounded-lg border border-zinc-900/15 bg-[var(--cafe-canvas)] px-3 py-1.5 text-xs font-medium text-zinc-800 focus:border-[#B80C0C] focus:outline-none cafe-theme-transition"
                >
                  <option value="All">All Moments</option>
                  {CAFE_MOMENTS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Active Comparison Workbench Tray */}
          {compareItems.length > 0 && (
            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-zinc-900/10 bg-[var(--cafe-surface-muted)] p-4 sm:flex-row sm:items-center sm:justify-between cafe-theme-transition">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-700">
                <span className="font-semibold text-zinc-900">Selected to Compare:</span>
                {compareItems.map((item, idx) => (
                  <span key={item.id} className="inline-flex items-center gap-1.5">
                    {idx > 0 && <span aria-hidden="true" className="text-zinc-400">·</span>}
                    <span>{item.name}</span>
                  </span>
                ))}
              </div>
              <a
                href="/compare"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('compare');
                }}
                className="inline-flex items-center gap-2 self-start rounded-lg bg-[#B80C0C] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap shrink-0 sm:self-auto"
              >
                <span>Compare Side by Side</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}

          {/* Count Summary */}
          <div className="mt-6 flex items-center justify-between text-xs text-zinc-500">
            <span className="tabular-nums">
              Showing {filteredItems.length} of {menuItems.length} menu offerings
            </span>
            {(activeCategory !== 'All' ||
              activeMoment !== 'All' ||
              dietaryFilter !== 'All' ||
              searchQuery.trim() !== '') && (
              <button
                type="button"
                onClick={() => {
                  onChangeCategory('All');
                  onChangeMoment('All');
                  setDietaryFilter('All');
                  onChangeSearch('');
                }}
                className="font-semibold text-[#B80C0C] hover:underline"
              >
                Clear All Filters
              </button>
            )}
          </div>

          {/* 3-Column Spacious Product Grid */}
          {filteredItems.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-base font-medium text-zinc-900">
                No menu items match your current filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  onChangeCategory('All');
                  onChangeMoment('All');
                  setDietaryFilter('All');
                  onChangeSearch('');
                }}
                className="mt-4 rounded-lg border border-zinc-900/15 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map((item) => {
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
                      className="aspect-[4/3] w-full overflow-hidden bg-[var(--cafe-surface-soft)] text-left focus-visible:outline-2 focus-visible:outline-[#B80C0C] cafe-theme-transition"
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
                        <p className="mt-2 text-xs text-zinc-500">
                          {item.tastingNotes.join(' · ')}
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
          )}
        </div>
      </section>
    </div>
  );
}
