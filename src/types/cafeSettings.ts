export interface CafeSiteSettings {
  cafeName: string;
  tagline: string;
  address: string;
  weekdayHours: string;
  weekendHours: string;
  kitchenNote: string;
  email: string;
  phone: string;
  heroHeadline: string;
  heroSubheadline: string;
}

export const DEFAULT_SITE_SETTINGS: CafeSiteSettings = {
  cafeName: 'Cafe de Bella',
  tagline: 'Moments Made Over Coffee',
  address: 'Shop No.10, Rajouri Garden, New Delhi, India, 110027',
  weekdayHours: 'Monday – Friday: 7:30 AM – 9:30 PM',
  weekendHours: 'Saturday – Sunday: 8:00 AM – 10:00 PM',
  kitchenNote: 'Kitchen savory plates served until 8:30 PM daily.',
  email: 'admin@cafedebella.com',
  phone: '+91 9773816054',
  heroHeadline: 'Where Coffee Meets Connection.',
  heroSubheadline:
    'A contemporary neighborhood cafe crafted for every kind of moment—solo study mornings, sunlit dates, and unhurried afternoons with friends. Explore single-origin ingredients, compare drinks side by side, order ahead, or reserve your favorite nook.',
};
