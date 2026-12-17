import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, CheckCircle2, MessageSquarePlus } from 'lucide-react';
import {
  createGuestMoment,
  fetchGuestMoments,
  type GuestMoment,
} from '../utils/cafeApi';
import type { AppPage } from '../utils/navigation';

interface StoryPageProps {
  onNavigate: (page: AppPage) => void;
}

const MOMENT_OPTIONS = [
  'Morning Ritual',
  'Study & Focus',
  'Date Nook',
  'Friend Gatherings',
];

const ORIGIN_LEDGER = [
  {
    region: 'Huila & Antigua',
    crop: 'Washed Caturra & Bourbon Espresso',
    elevation: '1,750m – 2,000m',
    profile: 'Toasted hazelnut, dark cacao, raw honey sweetness',
  },
  {
    region: 'Guji & Yirgacheffe, Ethiopia',
    crop: 'Heirloom V60 & Natural Espresso',
    elevation: '2,050m – 2,150m',
    profile: 'Jasmine blossom, white peach, crisp bergamot',
  },
  {
    region: 'Chikmagalur, Karnataka',
    crop: 'Shade-Grown Selection 9 Cold Brew',
    elevation: '1,300m',
    profile: 'Roasted cacao, palm jaggery caramel, clean spice',
  },
  {
    region: 'Uji & Wazuka, Kyoto',
    crop: 'First-Harvest Matcha & Roasted Hojicha',
    elevation: 'Stone-Milled',
    profile: 'Sweet umami tencha, toasted chestnut, mellow oak',
  },
  {
    region: 'Upper Assam & Pampore Kashmir',
    crop: 'Orthodox Second-Flush & Mongra Saffron',
    elevation: 'Single-Garden',
    profile: 'Warm cardamom, crushed ginger, floral saffron',
  },
];

const CRAFTSPEOPLE = [
  {
    name: 'Aarnav Sharma',
    role: 'Head Viennoiserie Baker',
    ritual: 'Laminates cultured-butter pastry dough over 72 hours and ferments sourdough levain overnight.',
  },
  {
    name: 'Bela Sharma',
    role: 'Tea and Botanical Specialist',
    ritual: 'Whisks ceremonial Uji matcha to order with bamboo chasen and cold-steeps Taiwanese oolong.',
  },
  {
    name: 'Hitesh Kumar',
    role: 'Head Baker and Roaster',
    ritual: 'Calibrates small-batch espresso roasting and extraction at 93°C alongside hearth-baked breads.',
  },
];

export function StoryPage({ onNavigate }: StoryPageProps) {
  const [moments, setMoments] = useState<GuestMoment[]>([]);
  const [guestName, setGuestName] = useState('');
  const [momentTitle, setMomentTitle] = useState(MOMENT_OPTIONS[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [justSharedCode, setJustSharedCode] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchGuestMoments()
      .then((loaded) => {
        if (active) {
          setMoments(loaded);
        }
      })
      .catch(() => {
        // Ignore initial load error
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmitMoment = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await createGuestMoment({ guestName, momentTitle, message });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setMoments((prev) => [result.moment, ...prev]);
      setJustSharedCode(result.moment.momentCode);
      setMessage('');
    } catch {
      setErrorMsg('Unable to upload your moment right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="min-h-[calc(100vh-140px)]">
      {/* Hero Story Intro */}
      <section className="border-b border-zinc-900/10 bg-[var(--cafe-canvas)] py-14 lg:py-20 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-8">
              <div className="flex items-center gap-4">
                <img
                  src="/assets/aistudio/cafe_logo_da01adeb.png"
                  alt="Cafe de Bella brand logo — Est. 2030, Moments made over Coffee"
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-xl object-cover shrink-0 shadow-xs"
                />
                <div>
                  <p className="text-xs font-medium text-zinc-500">
                    Est. 2030 · Moments Made Over Coffee
                  </p>
                  <p className="text-xs font-semibold text-[#B80C0C]">Our Philosophy & Craft</p>
                </div>
              </div>

              <h1 className="font-display mt-5 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl text-balance">
                Crafted for quiet focus and unhurried conversation.
              </h1>

              <p className="mt-5 max-w-2xl text-base leading-relaxed text-zinc-600">
                Cafe de Bella was founded around a simple architectural conviction: a neighborhood
                coffeehouse should honor both deep concentration and warm social ritual without
                forcing them into competition.
              </p>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-600">
                We pair small-batch seasonal roasting with a 72-hour stone-milled pastry kitchen and
                sound-zoned interiors—so solo morning readers, sunlit first dates, and evening
                study groups each have a corner designed just for them.
              </p>
            </div>

            <div className="lg:col-span-4">
              <div className="rounded-xl border border-zinc-900/10 bg-white p-7">
                <p className="text-xs font-semibold text-[#B80C0C]">Every Cup Accessible</p>
                <p className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                  Craft Coffee Priced Fairly (₹100 – ₹900)
                </p>
                <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                  Specialty origin transparency belongs to everyone in our neighborhood—from a ₹100
                  simmered Kashmiri saffron chai to shareable sourdough plates.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  <a
                    href="/menu"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('menu');
                    }}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#B80C0C] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#940909]"
                  >
                    <span>Explore Menu</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <a
                    href="/reserve"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('reserve');
                    }}
                    className="inline-flex items-center rounded-lg border border-zinc-900/15 bg-white px-4 py-2.5 text-xs font-medium text-zinc-900 hover:border-[#B80C0C]"
                  >
                    Reserve a Table
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Three Pillars of Our Craft */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-zinc-500">House Discipline</p>
            <h2 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Three pillars behind every service.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-3">
            <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-7 cafe-theme-transition">
              <p className="font-mono-tabular text-xs font-semibold text-[#B80C0C]">01. Sourcing</p>
              <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                Single-Harvest Transparency
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Every beverage lists its farm, washing station, elevation, and spice origin—from
                Chikmagalur Selection 9 shade-grown Arabica to stone-milled Uji tencha.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-7 cafe-theme-transition">
              <p className="font-mono-tabular text-xs font-semibold text-[#B80C0C]">02. Bakehouse</p>
              <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                72-Hour Cold Fermentation
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                Croissants, kouign-amann, and levain sourdough loaves ferment slowly in-house with
                cultured butter and stone-ground T55 flour for crisp layers and tender crumb.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-7 cafe-theme-transition">
              <p className="font-mono-tabular text-xs font-semibold text-[#B80C0C]">03. Acoustics</p>
              <h3 className="font-display mt-2 text-2xl font-semibold text-zinc-900">
                Spaces Built Around Moments
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                We separated our espresso grinder acoustics from our Quiet Study Booths and sunlit
                Date Nooks, pairing each zone with tailored lighting and power access.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Origin & Harvest Ledger */}
      <section className="border-t border-zinc-900/10 bg-[var(--cafe-surface-muted)] py-16 lg:py-20 cafe-theme-transition">
        <div className="mx-auto max-w-6xl px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-zinc-500">Ingredient Ledger</p>
            <h2 className="font-display mt-1.5 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
              Where our harvests come from.
            </h2>
          </div>

          <div className="mt-8 overflow-x-auto rounded-xl border border-zinc-900/10 bg-white">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-900/10 text-xs font-semibold text-zinc-500">
                  <th className="px-6 py-4">Origin Region</th>
                  <th className="px-6 py-4">Primary Harvest</th>
                  <th className="px-6 py-4">Elevation / Method</th>
                  <th className="px-6 py-4">Cup Characteristics</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900/10">
                {ORIGIN_LEDGER.map((row) => (
                  <tr key={row.region}>
                    <td className="px-6 py-4 font-semibold text-zinc-900">{row.region}</td>
                    <td className="px-6 py-4 text-zinc-700">{row.crop}</td>
                    <td className="font-mono-tabular px-6 py-4 text-xs text-zinc-600">
                      {row.elevation}
                    </td>
                    <td className="px-6 py-4 text-zinc-600">{row.profile}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Craftspeople & Guest Reflections */}
      <section className="border-t border-zinc-900/10 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-zinc-500">Behind the Counter</p>
              <h2 className="font-display mt-1.5 text-3xl font-semibold text-zinc-900">
                Meet the Cafe de Bella team.
              </h2>
              <div className="mt-7 divide-y divide-zinc-900/10 border-t border-zinc-900/10">
                {CRAFTSPEOPLE.map((person) => (
                  <div key={person.name} className="py-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold text-zinc-900">{person.name}</h3>
                      <span className="text-xs font-medium text-[#B80C0C]">{person.role}</span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">{person.ritual}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-zinc-500">Guest Feedback</p>
              <h2 className="font-display mt-1.5 text-3xl font-semibold text-zinc-900">
                Share your Cafe de Bella moment.
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                Tell future guests about your favorite drink, study corner, or afternoon at the
                courtyard. Uploaded feedback appears right below under Moment Shared.
              </p>

              <div className="mt-7 rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-6 cafe-theme-transition">
                {justSharedCode ? (
                  <div>
                    <div className="flex items-center gap-2 text-[#B80C0C]">
                      <CheckCircle2 className="h-5 w-5" />
                      <span className="text-sm font-semibold">Moment Shared</span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-600">
                      Thank you, {guestName}. Your reflection ({justSharedCode}) has been posted to
                      the Moment Shared board below.
                    </p>
                    <button
                      type="button"
                      onClick={() => setJustSharedCode(null)}
                      className="mt-4 rounded-lg border border-zinc-900/15 bg-white px-4 py-2 text-xs font-medium text-zinc-800 hover:border-[#B80C0C]"
                    >
                      Share Another Moment
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitMoment} className="space-y-4">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="moment-guest-name"
                          className="block text-xs font-semibold text-zinc-900"
                        >
                          Your Name
                        </label>
                        <input
                          id="moment-guest-name"
                          type="text"
                          required
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Ananya Verma"
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="moment-category"
                          className="block text-xs font-semibold text-zinc-900"
                        >
                          Cafe Moment
                        </label>
                        <select
                          id="moment-category"
                          value={momentTitle}
                          onChange={(e) => setMomentTitle(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                        >
                          {MOMENT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="moment-message"
                        className="block text-xs font-semibold text-zinc-900"
                      >
                        Your Feedback / Moment
                      </label>
                      <textarea
                        id="moment-message"
                        required
                        rows={3}
                        minLength={8}
                        maxLength={500}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Share what you ordered, how the space felt, or a memory over coffee..."
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>

                    {errorMsg && (
                      <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2 text-xs font-medium text-red-800">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B80C0C] py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60"
                    >
                      <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
                      <span>{submitting ? 'Uploading Feedback...' : 'Upload Feedback'}</span>
                    </button>
                  </form>
                )}
              </div>

              {moments.length > 0 && (
                <div className="mt-8">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold text-zinc-900">
                      Moment Shared
                    </h3>
                    <span className="font-mono-tabular text-xs text-zinc-500">
                      {moments.length} {moments.length === 1 ? 'reflection' : 'reflections'}
                    </span>
                  </div>
                  <div className="mt-4 space-y-4">
                    {moments.map((item) => (
                      <blockquote
                        key={item.momentCode}
                        className="rounded-xl border border-zinc-900/10 bg-[var(--cafe-canvas)] p-5 text-sm leading-relaxed text-zinc-700 cafe-theme-transition"
                      >
                        “{item.message}”
                        <footer className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-500">
                          <span className="text-zinc-800">{item.guestName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#B80C0C]">{item.momentTitle}</span>
                        </footer>
                      </blockquote>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
