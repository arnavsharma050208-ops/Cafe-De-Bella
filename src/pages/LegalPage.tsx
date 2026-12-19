import { ArrowLeft } from 'lucide-react';
import type { CafeSiteSettings } from '../types/cafeSettings';
import type { AppPage } from '../utils/navigation';

interface LegalPageProps {
  kind: 'privacy' | 'terms';
  siteSettings: CafeSiteSettings;
  onNavigate: (page: AppPage) => void;
}

export function LegalPage({ kind, siteSettings, onNavigate }: LegalPageProps) {
  const isPrivacy = kind === 'privacy';

  return (
    <div className="mx-auto max-w-3xl px-6 py-12 lg:py-16">
      <a
        href="/"
        onClick={(e) => {
          e.preventDefault();
          onNavigate('home');
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-[#B80C0C]"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to {siteSettings.cafeName}
      </a>

      <h1 className="font-display mt-6 text-4xl font-semibold tracking-tight text-zinc-900">
        {isPrivacy ? 'Privacy Policy' : 'Terms and Conditions'}
      </h1>
      <p className="mt-2 text-xs text-zinc-500">
        {siteSettings.cafeName} · {siteSettings.address}
      </p>

      <div className="mt-8 space-y-8 rounded-xl border border-zinc-900/10 bg-white p-8 text-sm leading-relaxed text-zinc-700">
        {isPrivacy ? (
          <>
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Information We Collect
              </h2>
              <p>
                When you place an order, reserve a table, submit a contact message, or share a
                guest moment on {siteSettings.cafeName}, we collect only the details you provide:
                your name, email address, reservation preferences, order items, and optional
                feedback notes.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                How We Use Information
              </h2>
              <p>
                We use these details strictly to prepare your pickup or dine-in orders, confirm or
                update table reservations, respond to inquiries, and display approved guest moments
                shared on our Story page.
              </p>
              <p>
                Rewards points and saved order receipts are stored locally in your browser unless
                you interact with our live order tracking endpoints.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Contact &amp; Data Requests
              </h2>
              <p>
                To request correction or removal of an inquiry, reservation, or submitted moment,
                email us at{' '}
                <a
                  href={`mailto:${siteSettings.email}`}
                  className="font-medium text-[#B80C0C] hover:underline"
                >
                  {siteSettings.email}
                </a>{' '}
                or call{' '}
                <span className="font-mono-tabular font-medium text-zinc-900">
                  {siteSettings.phone}
                </span>
                .
              </p>
            </section>
          </>
        ) : (
          <>
            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Orders &amp; Pricing
              </h2>
              <p>
                All menu prices displayed on {siteSettings.cafeName} are listed in Indian Rupees
                (INR) and reflect current offerings at {siteSettings.address}. Applicable taxes are
                calculated transparently during checkout.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Table Reservations
              </h2>
              <p>
                Reservations are held for your selected seating zone, date, and time slot. Guests
                may cancel a booking by supplying the reservation code and matching booking email.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Guest Content &amp; Feedback
              </h2>
              <p>
                By submitting a Cafe Moment or order feedback, you confirm that your message is
                respectful and original. {siteSettings.cafeName} reserves the right to remove
                spam or inappropriate submissions from public display.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="font-display text-xl font-semibold text-zinc-900">
                Availability &amp; Contact
              </h2>
              <p>
                Menu availability, seasonal ingredients, and cafe hours may change without prior
                notice. For questions regarding these terms, reach out to{' '}
                <a
                  href={`mailto:${siteSettings.email}`}
                  className="font-medium text-[#B80C0C] hover:underline"
                >
                  {siteSettings.email}
                </a>
                .
              </p>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
