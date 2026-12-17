import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Calendar, Search } from 'lucide-react';
import { SEATING_ZONES, type SeatingZone } from '../data/cafeData';
import {
  cancelReservation,
  createReservation,
  lookupReservation,
} from '../utils/cafeApi';
import type { ReservationRecord } from '../types/order';

interface ReservationSectionProps {
  selectedZoneId: string;
  onSelectZone: (zoneId: string) => void;
  onReservationConfirmed?: (guestName: string, reservationCode: string) => void;
  hideHeader?: boolean;
}

const TIME_SLOTS = [
  '08:00 AM',
  '09:30 AM',
  '11:00 AM',
  '01:00 PM',
  '03:30 PM',
  '05:30 PM',
  '07:30 PM',
];

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReservationSection({
  selectedZoneId,
  onSelectZone,
  onReservationConfirmed,
  hideHeader = false,
}: ReservationSectionProps) {
  const activeZone: SeatingZone =
    SEATING_ZONES.find((z) => z.id === selectedZoneId) ?? SEATING_ZONES[0];

  const [mode, setMode] = useState<'book' | 'manage'>('book');
  const [date, setDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState('03:30 PM');
  const [partySize, setPartySize] = useState(activeZone.minGuests);
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<ReservationRecord | null>(null);

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<ReservationRecord | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [cancelEmail, setCancelEmail] = useState('');
  const [cancelMsg, setCancelMsg] = useState<string | null>(null);

  useEffect(() => {
    setPartySize((prev) =>
      Math.min(activeZone.maxGuests, Math.max(activeZone.minGuests, prev))
    );
  }, [activeZone]);

  const handleBook = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const result = await createReservation({
        zoneId: activeZone.id,
        date,
        timeSlot,
        partySize,
        guestName,
        guestEmail,
        notes,
      });
      if (!result.ok) {
        setErrorMsg(result.error);
        return;
      }
      setConfirmed(result.reservation);
      setLookupCode(result.reservation.reservationCode);
      onReservationConfirmed?.(
        result.reservation.guestName,
        result.reservation.reservationCode
      );
    } catch {
      setErrorMsg('Unable to reach reservation desk. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = lookupCode.trim().toUpperCase();
    if (!cleaned) return;
    setLookupError(null);
    setCancelMsg(null);
    try {
      const result = await lookupReservation(cleaned);
      if (!result.ok) {
        setLookupResult(null);
        setLookupError(result.error);
        return;
      }
      setLookupResult(result.reservation);
    } catch {
      setLookupError('Unable to check reservation right now.');
    }
  };

  const handleCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!lookupResult) return;
    setCancelMsg(null);
    try {
      const result = await cancelReservation(lookupResult.reservationCode, cancelEmail);
      if (!result.ok) {
        setCancelMsg(result.error);
        return;
      }
      setLookupResult(result.reservation);
      if (confirmed?.reservationCode === result.reservation.reservationCode) {
        setConfirmed(result.reservation);
      }
      setCancelMsg('Your reservation has been cancelled.');
    } catch {
      setCancelMsg('Unable to cancel reservation right now.');
    }
  };

  const partyOptions: number[] = [];
  for (let n = activeZone.minGuests; n <= activeZone.maxGuests; n++) {
    partyOptions.push(n);
  }

  return (
    <section id="reserve" className="bg-[var(--cafe-surface-muted)] py-14 lg:py-18 cafe-theme-transition">
      <div className="mx-auto max-w-6xl px-6">
        {!hideHeader && (
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-zinc-500">Table & Space Reservations</p>
            <h2 className="font-display mt-2 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl text-balance">
              Reserve a table shaped for your moment.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-zinc-600">
              Choose between quiet power-equipped study booths, sunlit date nooks, or spacious oak
              tables for friend gatherings.
            </p>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left: Space Zones */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {SEATING_ZONES.map((zone) => {
              const selected = zone.id === activeZone.id;
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    onSelectZone(zone.id);
                    setConfirmed(null);
                  }}
                  className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-all ${
                    selected
                      ? 'border-[#B80C0C] bg-white shadow-sm'
                      : 'border-zinc-900/10 bg-white/75 hover:border-zinc-900/25 hover:bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-zinc-500">
                      <span>{zone.capacityLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{zone.bestFor}</span>
                    </div>
                    <h3 className="font-display mt-2 text-lg font-semibold text-zinc-900">
                      {zone.name}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-600">{zone.description}</p>
                  </div>
                  <div className="mt-4 border-t border-zinc-900/10 pt-3 text-xs text-zinc-500">
                    {zone.amenities.join(' · ')}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Reservation Form & Manage */}
          <div className="rounded-xl border border-zinc-900/10 bg-white p-6 lg:col-span-5 lg:p-7">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[var(--cafe-surface-muted)] p-1 cafe-theme-transition">
              <button
                type="button"
                onClick={() => setMode('book')}
                className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'book' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Book a Table
              </button>
              <button
                type="button"
                onClick={() => setMode('manage')}
                className={`rounded-md py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  mode === 'manage' ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-600'
                }`}
              >
                Check Booking
              </button>
            </div>

            {mode === 'book' ? (
              confirmed ? (
                <div className="mt-6">
                  <div className="flex items-center gap-2 text-[#B80C0C]">
                    <CheckCircle2 className="h-5 w-5" />
                    <span className="text-sm font-semibold">Table Reserved</span>
                  </div>
                  <p className="font-mono-tabular mt-2 text-2xl font-medium text-zinc-900">
                    {confirmed.reservationCode}
                  </p>
                  <div className="mt-4 space-y-2 border-y border-zinc-900/10 py-4 text-sm text-zinc-700">
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Space</span>
                      <span className="font-medium text-zinc-900">{confirmed.zoneName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Date & Time</span>
                      <span className="font-mono-tabular font-medium text-zinc-900">
                        {confirmed.date} · {confirmed.timeSlot}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Party</span>
                      <span className="font-mono-tabular font-medium text-zinc-900">
                        {confirmed.partySize} {confirmed.partySize === 1 ? 'Guest' : 'Guests'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-zinc-500">Guest</span>
                      <span className="font-medium text-zinc-900">{confirmed.guestName}</span>
                    </div>
                  </div>
                  <div className="mt-5 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmed(null)}
                      className="flex-1 rounded-lg bg-[#B80C0C] py-2.5 text-sm font-medium text-white hover:bg-[#940909]"
                    >
                      Book Another Table
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupResult(confirmed);
                        setMode('manage');
                      }}
                      className="rounded-lg border border-zinc-900/15 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      Manage
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBook} className="mt-5 space-y-4">
                  <div className="rounded-lg bg-[#FAF9F7] px-3.5 py-2.5 text-xs text-zinc-600">
                    Selected space:{' '}
                    <span className="font-semibold text-zinc-900">{activeZone.name}</span> (
                    {activeZone.capacityLabel})
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="res-date" className="block text-xs font-semibold text-zinc-900">
                        Date
                      </label>
                      <input
                        id="res-date"
                        type="date"
                        required
                        min={getTodayDateString()}
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="font-mono-tabular mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="res-time" className="block text-xs font-semibold text-zinc-900">
                        Time Slot
                      </label>
                      <select
                        id="res-time"
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="font-mono-tabular mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="res-party" className="block text-xs font-semibold text-zinc-900">
                      Party Size
                    </label>
                    <select
                      id="res-party"
                      value={partySize}
                      onChange={(e) => setPartySize(Number(e.target.value))}
                      className="font-mono-tabular mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                    >
                      {partyOptions.map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="res-name" className="block text-xs font-semibold text-zinc-900">
                        Guest Name
                      </label>
                      <input
                        id="res-name"
                        type="text"
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Alex Rivera"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="res-email" className="block text-xs font-semibold text-zinc-900">
                        Email
                      </label>
                      <input
                        id="res-email"
                        type="email"
                        required
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="alex@example.com"
                        className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="res-notes" className="block text-xs font-semibold text-zinc-900">
                      Occasion or Seating Preference (Optional)
                    </label>
                    <input
                      id="res-notes"
                      type="text"
                      maxLength={200}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Study session near outlet, anniversary coffee date..."
                      className="mt-1.5 w-full rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                    />
                  </div>

                  {errorMsg && (
                    <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#B80C0C] py-3 text-sm font-medium text-white transition-colors hover:bg-[#940909] disabled:opacity-60"
                  >
                    <Calendar className="h-4 w-4" />
                    <span>{submitting ? 'Confirming Table...' : 'Confirm Table Reservation'}</span>
                  </button>
                </form>
              )
            ) : (
              <div className="mt-5">
                <form onSubmit={handleLookup} className="flex gap-2">
                  <input
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="Booking code (e.g. RES-308)"
                    aria-label="Reservation confirmation code"
                    className="font-mono-tabular flex-1 rounded-lg border border-zinc-900/15 bg-[#FAF9F7] px-3 py-2 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#B80C0C] px-4 py-2 text-sm font-medium text-white hover:bg-[#940909]"
                  >
                    <Search className="h-4 w-4" />
                    <span>Find</span>
                  </button>
                </form>

                {lookupError && (
                  <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                    {lookupError}
                  </p>
                )}

                {lookupResult && (
                  <div className="mt-4 rounded-lg border border-zinc-900/10 bg-[#FAF9F7] p-4 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular font-semibold text-zinc-900">
                        {lookupResult.reservationCode}
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          lookupResult.status === 'Cancelled' ? 'text-zinc-500' : 'text-[#B80C0C]'
                        }`}
                      >
                        Status: {lookupResult.status}
                      </span>
                    </div>
                    <p className="mt-1.5 font-medium text-zinc-900">{lookupResult.zoneName}</p>
                    <p className="font-mono-tabular mt-0.5 text-xs text-zinc-600">
                      {lookupResult.date} · {lookupResult.timeSlot} · {lookupResult.partySize} guests
                    </p>

                    {lookupResult.status === 'Confirmed' && (
                      <form onSubmit={handleCancel} className="mt-4 border-t border-zinc-900/10 pt-3">
                        <label htmlFor="cancel-email" className="block text-xs text-zinc-600">
                          Need to cancel? Enter booking email to confirm:
                        </label>
                        <div className="mt-1.5 flex gap-2">
                          <input
                            id="cancel-email"
                            type="email"
                            required
                            value={cancelEmail}
                            onChange={(e) => setCancelEmail(e.target.value)}
                            placeholder="alex@example.com"
                            className="flex-1 rounded-md border border-zinc-900/15 bg-white px-3 py-1.5 text-xs text-zinc-900"
                          />
                          <button
                            type="submit"
                            className="rounded-md border border-zinc-900/20 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100"
                          >
                            Cancel Booking
                          </button>
                        </div>
                      </form>
                    )}
                    {cancelMsg && <p className="mt-2 text-xs font-medium text-[#B80C0C]">{cancelMsg}</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
