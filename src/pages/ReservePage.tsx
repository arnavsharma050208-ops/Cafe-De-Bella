import { ArrowRight } from 'lucide-react';
import { ReservationSection } from '../components/ReservationSection';
import { DEFAULT_SITE_SETTINGS, type CafeSiteSettings } from '../types/cafeSettings';
import type { AppPage } from '../utils/navigation';

interface ReservePageProps {
  siteSettings?: CafeSiteSettings;
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  onReservationConfirmed: (guestName: string, reservationCode: string) => void;
  onNavigate: (page: AppPage) => void;
}

export function ReservePage({
  siteSettings = DEFAULT_SITE_SETTINGS,
  selectedZoneId,
  onSelectZone,
  onReservationConfirmed,
  onNavigate,
}: ReservePageProps) {
  return (
    <div className="min-h-[calc(100vh-140px)]">
      {/* Spacious Page Intro Band */}
      <section className="border-b border-zinc-900/10 bg-[var(--cafe-canvas)] py-12 lg:py-16 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-zinc-500">
                Table & Space Reservations · {siteSettings.address} · +25 Rewards Pts per Booking
              </p>
              <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl text-balance">
                Reserve a table shaped for your moment.
              </h1>
              <p className="mt-3 text-base leading-relaxed text-zinc-600">
                Choose between quiet power-equipped study booths, sunlit date nooks, spacious oak
                tables for friend gatherings, or our open-air garden courtyard patio.
              </p>
            </div>

            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('menu');
              }}
              className="inline-flex items-center gap-2 self-start rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition-colors hover:border-[#B80C0C] whitespace-nowrap lg:self-auto"
            >
              <span>Browse Drinks & Pastries</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Main Interactive Seating Zone & Booking Desk */}
      <ReservationSection
        selectedZoneId={selectedZoneId}
        onSelectZone={onSelectZone}
        onReservationConfirmed={onReservationConfirmed}
        hideHeader
      />

      {/* Spacious Seating Promise & Group Booking Guidance */}
      <section className="border-t border-zinc-900/10 bg-white py-14 lg:py-16">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="border-t border-zinc-900/10 pt-5">
              <p className="text-xs font-semibold text-[#B80C0C]">Study & Deep Work</p>
              <h2 className="font-display mt-1.5 text-xl font-semibold text-zinc-900">
                Guaranteed Outlets & Low Glare
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Every Quiet Study Booth includes universal AC/USB-C power, warm task lighting, and
                acoustic felt paneling so calls and study hours stay focused.
              </p>
            </div>

            <div className="border-t border-zinc-900/10 pt-5">
              <p className="text-xs font-semibold text-[#B80C0C]">Date & Tasting Nooks</p>
              <h2 className="font-display mt-1.5 text-xl font-semibold text-zinc-900">
                Unhurried Window Seating
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Reserved nooks are held for a 15-minute grace window and positioned away from the
                espresso grinder for easy conversation over pour-overs or pastries.
              </p>
            </div>

            <div className="border-t border-zinc-900/10 pt-5">
              <p className="text-xs font-semibold text-[#B80C0C]">Larger Gatherings</p>
              <h2 className="font-display mt-1.5 text-xl font-semibold text-zinc-900">
                7+ Guests or Pastry Boxes?
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Planning a reading club, design critique, or weekend pastry table for a larger
                party? Message our courtyard host team directly for custom arrangements.
              </p>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('contact');
                }}
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B80C0C] hover:underline underline-offset-4"
              >
                <span>Message Host Team</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
