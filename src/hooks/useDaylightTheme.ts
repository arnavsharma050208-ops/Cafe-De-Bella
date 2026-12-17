import { useEffect, useState } from 'react';

export type CafeAmbience = 'morning' | 'midday' | 'afternoon' | 'evening';
export type AmbiencePreference = 'auto' | CafeAmbience;

export function getAmbienceForHour(hour: number): CafeAmbience {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 16) return 'midday';
  if (hour >= 16 && hour < 19) return 'afternoon';
  return 'evening';
}

export const AMBIENCE_LABELS: Record<CafeAmbience, string> = {
  morning: 'Morning Sun',
  midday: 'Midday Light',
  afternoon: 'Golden Afternoon',
  evening: 'Evening Twilight',
};

export function useDaylightTheme() {
  const [preference, setPreference] = useState<AmbiencePreference>('auto');
  const [liveAmbience, setLiveAmbience] = useState<CafeAmbience>(() =>
    getAmbienceForHour(new Date().getHours())
  );

  useEffect(() => {
    const syncHour = () => {
      setLiveAmbience(getAmbienceForHour(new Date().getHours()));
    };
    syncHour();
    const intervalId = window.setInterval(syncHour, 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const activeAmbience: CafeAmbience =
    preference === 'auto' ? liveAmbience : preference;

  useEffect(() => {
    document.documentElement.setAttribute('data-cafe-ambience', activeAmbience);
  }, [activeAmbience]);

  return {
    activeAmbience,
    preference,
    setPreference,
    activeLabel: AMBIENCE_LABELS[activeAmbience],
  };
}
