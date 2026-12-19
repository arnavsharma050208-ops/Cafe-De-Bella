import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ShoppingBag, User, Coffee, Check, Gift, Receipt, Menu, X } from 'lucide-react';
import type { UserRewardsProfile } from '../types/order';
import type { AppPage } from '../utils/navigation';
import { RewardsStampCard } from './RewardsStampCard';

export const FREE_DRINK_GOAL_PTS = 250;

interface HeaderProps {
  currentPage: AppPage;
  bagCount: number;
  compareCount: number;
  receiptCount: number;
  profile: UserRewardsProfile;
  onNavigate: (page: AppPage) => void;
  onUpdateMemberName: (name: string) => void;
  onRedeemFreeDrink: () => void;
  onOpenBag: () => void;
  onOpenReceipts: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Header({
  currentPage,
  bagCount,
  compareCount,
  receiptCount,
  profile,
  onNavigate,
  onUpdateMemberName,
  onRedeemFreeDrink,
  onOpenBag,
  onOpenReceipts,
}: HeaderProps) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState(profile.memberName);
  const [justRedeemed, setJustRedeemed] = useState(false);
  const profileContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setDraftName(profile.memberName);
  }, [profile.memberName]);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [currentPage]);

  useEffect(() => {
    if (!isProfileOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(e.target as Node)
      ) {
        setIsProfileOpen(false);
        setIsEditingName(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsProfileOpen(false);
        setIsEditingName(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isProfileOpen]);

  const canRedeem = profile.points >= FREE_DRINK_GOAL_PTS;
  const progressPoints = Math.min(profile.points, FREE_DRINK_GOAL_PTS);
  const pointsRemaining = Math.max(0, FREE_DRINK_GOAL_PTS - profile.points);

  const handleSaveName = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim();
    if (cleaned.length >= 2) {
      onUpdateMemberName(cleaned);
    }
    setIsEditingName(false);
  };

  const handleRedeem = () => {
    if (!canRedeem) return;
    onRedeemFreeDrink();
    setJustRedeemed(true);
    setTimeout(() => setJustRedeemed(false), 1800);
  };

  const navItems: { page: AppPage; href: string; label: string }[] = [
    { page: 'menu', href: '/menu', label: 'Menu' },
    {
      page: 'compare',
      href: '/compare',
      label: compareCount > 0 ? `Compare (${compareCount})` : 'Compare',
    },
    { page: 'blog', href: '/blog', label: 'Journal' },
    { page: 'reserve', href: '/reserve', label: 'Reserve' },
    { page: 'story', href: '/story', label: 'Story' },
    { page: 'contact', href: '/contact', label: 'Contact' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-900/10 bg-[var(--cafe-header-bg)] backdrop-blur-sm cafe-theme-transition">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
        {/* Zone 1: Single-line Brand Wordmark + Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('home');
          }}
          className="font-display inline-flex items-center gap-2.5 text-xl font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B80C0C]"
        >
          <img
            src="/assets/aistudio/cafe_logo_da01adeb.png"
            alt="Cafe de Bella logo"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-lg object-cover shrink-0 shadow-xs"
          />
          <span>Cafe de Bella</span>
        </a>

        {/* Zone 2: 5 Concise Single-Line Text Nav Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600"
        >
          {navItems.map((item) => {
            const isActive =
              currentPage === item.page || (item.page === 'blog' && currentPage === 'blog-post');
            return (
              <a
                key={item.page}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.page);
                }}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900 hover:underline underline-offset-8 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#B80C0C] tabular-nums ${
                  isActive
                    ? 'font-semibold text-[#B80C0C] underline decoration-[#B80C0C] decoration-2'
                    : ''
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: User Profile & Primary Order Bag Action */}
        <div ref={profileContainerRef} className="relative flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsProfileOpen((prev) => !prev)}
            aria-expanded={isProfileOpen}
            aria-controls="header-profile-rewards-panel"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm font-medium text-zinc-800 transition-colors hover:border-zinc-900/30 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B80C0C]"
          >
            <User className="h-4 w-4 text-[#B80C0C]" aria-hidden="true" />
            <span className="hidden sm:inline max-w-[110px] truncate">{profile.memberName}</span>
            <span className="font-mono-tabular text-xs text-zinc-500">
              {profile.points} pts
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenBag}
            className="inline-flex items-center gap-2 rounded-lg bg-[#B80C0C] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#940909] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B80C0C] tabular-nums"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Order Bag ({bagCount})</span>
            <span className="sm:hidden">({bagCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            aria-expanded={isMobileMenuOpen}
            aria-label={isMobileMenuOpen ? 'Close page navigation' : 'Open page navigation'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-900/15 bg-white text-zinc-800 md:hidden"
          >
            {isMobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>

          {/* User Profile & Cafe de Bella Rewards Popover */}
          {isProfileOpen && (
            <div
              id="header-profile-rewards-panel"
              role="region"
              aria-label="User Profile and Cafe de Bella Rewards"
              className="absolute right-0 top-full mt-2.5 w-[calc(100vw-2rem)] max-w-sm rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-5 shadow-xl cafe-theme-transition"
            >
              {/* Profile Identity */}
              <div className="flex items-start justify-between gap-3 border-b border-zinc-900/10 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#B80C0C] text-xs font-semibold text-white">
                    {getInitials(profile.memberName)}
                  </div>
                  <div className="min-w-0">
                    {isEditingName ? (
                      <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          maxLength={40}
                          autoFocus
                          aria-label="Edit member name"
                          className="w-36 rounded-md border border-zinc-900/20 bg-white px-2 py-1 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="rounded-md bg-[#B80C0C] px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-zinc-900">
                          {profile.memberName}
                        </p>
                        <button
                          type="button"
                          onClick={() => setIsEditingName(true)}
                          className="text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:underline"
                        >
                          Edit
                        </button>
                      </div>
                    )}
                    <p className="mt-0.5 text-xs text-zinc-500">
                      Cafe de Bella Member · 10 pts per ₹100
                    </p>
                  </div>
                </div>
              </div>

              {/* Cafe de Bella Rewards Section */}
              <div className="mt-4">
                <div className="flex items-baseline justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-zinc-900">
                      Cafe de Bella Rewards
                    </h3>
                    <p className="text-xs text-zinc-500">Next free handcrafted drink at {FREE_DRINK_GOAL_PTS} pts</p>
                  </div>
                  <span className="font-mono-tabular text-xl font-semibold text-[#B80C0C]">
                    {profile.points} pts
                  </span>
                </div>

                {/* Progress Indicator */}
                <div className="mt-3.5 rounded-lg border border-zinc-900/10 bg-white p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                      <Coffee className="h-3.5 w-3.5 text-[#B80C0C]" aria-hidden="true" />
                      <span>Next Free Drink</span>
                    </span>
                    <span className="font-mono-tabular text-zinc-600">
                      {progressPoints} / {FREE_DRINK_GOAL_PTS} pts
                    </span>
                  </div>

                  <RewardsStampCard points={profile.points} goalPoints={FREE_DRINK_GOAL_PTS} />

                  <p className="mt-2 text-xs text-zinc-600">
                    {canRedeem
                      ? 'Reward unlocked — claim your complimentary drink below.'
                      : `${pointsRemaining} more pts to unlock a complimentary coffee or matcha.`}
                  </p>

                  {canRedeem && (
                    <button
                      type="button"
                      onClick={handleRedeem}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#B80C0C] py-2 text-xs font-medium text-white transition-colors hover:bg-[#940909]"
                    >
                      {justRedeemed ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Free Drink Voucher Added</span>
                        </>
                      ) : (
                        <>
                          <Gift className="h-3.5 w-3.5" />
                          <span>Redeem Free Drink (-{FREE_DRINK_GOAL_PTS} pts)</span>
                        </>
                      )}
                    </button>
                  )}

                  {profile.freeDrinkCredits > 0 && (
                    <p className="mt-2.5 border-t border-zinc-900/10 pt-2 text-xs font-medium text-[#B80C0C]">
                      {profile.freeDrinkCredits} free drink{' '}
                      {profile.freeDrinkCredits === 1 ? 'voucher' : 'vouchers'} ready for checkout
                      or barista scan.
                    </p>
                  )}
                </div>

                {/* Recent Points History */}
                {profile.history.length > 0 && (
                  <div className="mt-4">
                    <p className="text-xs font-semibold text-zinc-900">Recent Points Activity</p>
                    <div className="mt-1.5 divide-y divide-zinc-900/10 border-t border-zinc-900/10">
                      {profile.history.slice(0, 3).map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 py-2 text-xs"
                        >
                          <span className="truncate text-zinc-600">{entry.label}</span>
                          <span
                            className={`font-mono-tabular shrink-0 font-medium ${
                              entry.pointsDelta >= 0 ? 'text-[#B80C0C]' : 'text-zinc-500'
                            }`}
                          >
                            {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Previous Order Receipts Link */}
                <div className="mt-4 border-t border-zinc-900/10 pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      onOpenReceipts();
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-xs font-medium text-zinc-900 transition-colors hover:border-[#B80C0C]"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Receipt className="h-3.5 w-3.5 text-[#B80C0C]" aria-hidden="true" />
                      <span>Previous Order Receipts</span>
                    </span>
                    <span className="font-mono-tabular text-zinc-500">({receiptCount})</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {isMobileMenuOpen && (
        <nav
          aria-label="Mobile page navigation"
          className="border-t border-zinc-900/10 bg-[var(--cafe-canvas)] px-6 py-4 md:hidden cafe-theme-transition"
        >
          <div className="flex flex-col gap-1">
            {[
              { page: 'home' as AppPage, href: '/', label: 'Home' },
              ...navItems,
            ].map((item) => {
              const isActive = currentPage === item.page;
              return (
                <a
                  key={item.page}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(item.page);
                  }}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-white font-semibold text-[#B80C0C]'
                      : 'text-zinc-700 hover:bg-white/70 hover:text-zinc-900'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
