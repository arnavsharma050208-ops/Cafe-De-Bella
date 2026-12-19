import { useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, Clock, Mail, MapPin, Phone, Wifi } from 'lucide-react';
import { submitContactMessage } from '../utils/cafeApi';
import { DEFAULT_SITE_SETTINGS, type CafeSiteSettings } from '../types/cafeSettings';
import type { AppPage } from '../utils/navigation';

interface ContactPageProps {
  siteSettings?: CafeSiteSettings;
  onNavigate: (page: AppPage) => void;
}

const TOPICS = [
  'Group Study or Workspace Booking',
  'Date & Tasting Flight Inquiry',
  'Pastry Pre-Order & Catering',
  'Ingredient & Allergen Question',
  'General Cafe Message',
];

const FAQS = [
  {
    q: 'Do Study Booths have power outlets and fast Wi-Fi?',
    a: 'Yes. Every Quiet Study Booth features dual universal AC and USB-C power ports alongside symmetrical fiber Wi-Fi—credentials are printed on your order receipt.',
  },
  {
    q: 'Can drinks be customized dairy-free or lower sugar?',
    a: 'Every espresso, matcha, and chai drink can be ordered with Barista Oat or Organic Almond milk, and our cold brew cream caps can swap to salted oat foam.',
  },
  {
    q: 'How far ahead should I book for 6+ guests or catering boxes?',
    a: 'Tables for up to 6 can be booked instantly on our Reserve page. For larger study groups or morning pastry boxes, send a note here at least 24 hours ahead.',
  },
  {
    q: 'How do Cafe de Bella Rewards points work?',
    a: 'Guests earn 10 points per ₹100 ordered online plus 25 points per table reservation. At 250 points, you unlock a complimentary handcrafted coffee or tea voucher.',
  },
];

export function ContactPage({
  siteSettings = DEFAULT_SITE_SETTINGS,
  onNavigate,
}: ContactPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSending(true);
    try {
      const result = await submitContactMessage({ name, email, topic, message });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setTicketCode(result.ticket.ticketCode);
      setMessage('');
    } catch {
      setErrorMsg('Unable to send message right now. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-140px)]">
      {/* Spacious Page Header */}
      <section className="border-b border-zinc-900/10 bg-[var(--cafe-canvas)] py-12 lg:py-16 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-zinc-500">
              Visit & Direct Concierge · {siteSettings.address}
            </p>
            <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl text-balance">
              Visit our cafe or message our team.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-zinc-600">
              Planning a study group, checking ingredient allergens, or ordering pastry boxes? Reach
              our baristas and kitchen host desk directly—we reply within two hours during service.
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Contact & Visit Layout */}
      <section className="bg-white py-14 lg:py-18">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            {/* Left Column: Visit Details & Amenities */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 cafe-theme-transition">
                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#B80C0C]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Opening Hours</h2>
                    <p className="mt-1.5 text-sm text-zinc-600">{siteSettings.weekdayHours}</p>
                    <p className="text-sm text-zinc-600">{siteSettings.weekendHours}</p>
                    <p className="mt-2 text-xs text-zinc-500">{siteSettings.kitchenNote}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 cafe-theme-transition">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#B80C0C]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Our Address</h2>
                    <p className="mt-1.5 text-sm font-medium text-zinc-800">
                      {siteSettings.address}
                    </p>
                    <p className="mt-1 text-sm text-zinc-600">
                      Step-free street entry · Shaded bike rack · Patio seating
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 cafe-theme-transition">
                <div className="flex items-start gap-3">
                  <Wifi className="mt-0.5 h-5 w-5 shrink-0 text-[#B80C0C]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Workspace & Amenities</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                      Complimentary fiber Wi-Fi, universal AC/USB-C outlets across all Quiet Study
                      Booths, and dedicated acoustic zoning.
                    </p>
                    <a
                      href="/reserve"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate('reserve');
                      }}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#B80C0C] hover:underline underline-offset-4"
                    >
                      <span>Reserve a Study Booth or Table</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 cafe-theme-transition">
                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#B80C0C]" aria-hidden="true" />
                  <div>
                    <h2 className="text-base font-semibold text-zinc-900">Contact Details</h2>
                    <div className="mt-2 space-y-1.5 text-sm">
                      <p className="text-zinc-600">
                        Email:{' '}
                        <a
                          href={`mailto:${siteSettings.email}`}
                          className="font-medium text-zinc-900 hover:text-[#B80C0C] hover:underline underline-offset-4"
                        >
                          {siteSettings.email}
                        </a>
                      </p>
                      <p className="text-zinc-600">
                        Phone:{' '}
                        <a
                          href={`tel:${siteSettings.phone.replace(/[^+\d]/g, '')}`}
                          className="font-mono-tabular font-medium text-zinc-900 hover:text-[#B80C0C] hover:underline underline-offset-4"
                        >
                          {siteSettings.phone}
                        </a>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Direct Message Form */}
            <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-7 lg:col-span-7 lg:p-9 cafe-theme-transition">
              <p className="text-xs font-medium text-zinc-500">Direct Cafe Communication</p>
              <h2 className="font-display mt-1 text-2xl font-semibold text-zinc-900 sm:text-3xl">
                Message Cafe de Bella
              </h2>
              <p className="mt-1.5 text-sm text-zinc-600">
                Our head barista and kitchen team review every note personally.
              </p>

              {ticketCode ? (
                <div className="mt-6 rounded-xl border border-zinc-900/10 bg-white p-6">
                  <div className="flex items-center gap-2 text-[#B80C0C]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="text-sm font-semibold">Message Received</span>
                  </div>
                  <p className="font-mono-tabular mt-2 text-2xl font-semibold text-zinc-900">
                    Reference {ticketCode}
                  </p>
                  <p className="mt-2 text-sm text-zinc-600">
                    Thank you, {name}. Our cafe host team responds to all messages within two hours
                    during service hours.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTicketCode(null)}
                    className="mt-5 rounded-lg border border-zinc-900/15 bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:border-[#B80C0C]"
                  >
                    Send Another Message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="block text-xs font-semibold text-zinc-900">
                        Your Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Jordan Lee"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-email" className="block text-xs font-semibold text-zinc-900">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="jordan@example.com"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="block text-xs font-semibold text-zinc-900">
                      Topic
                    </label>
                    <select
                      id="contact-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                    >
                      {TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="block text-xs font-semibold text-zinc-900">
                      Message
                    </label>
                    <textarea
                      id="contact-message"
                      required
                      rows={5}
                      minLength={10}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Tell us about your visit, dietary preference, or group request..."
                      className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                    />
                  </div>

                  {errorMsg && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B80C0C] py-3 text-sm font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60"
                  >
                    <Mail className="h-4 w-4" />
                    <span>{sending ? 'Sending Message...' : 'Send Message to Cafe Team'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Common Questions Band */}
      <section className="border-t border-zinc-900/10 bg-[var(--cafe-surface-muted)] py-14 lg:py-16 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <p className="text-xs font-medium text-zinc-500">Quick Answers</p>
          <h2 className="font-display mt-1.5 text-2xl font-semibold text-zinc-900 sm:text-3xl">
            Frequently asked courtyard questions.
          </h2>
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-xl border border-zinc-900/10 bg-white p-6">
                <h3 className="text-base font-semibold text-zinc-900">{item.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-600">{item.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
