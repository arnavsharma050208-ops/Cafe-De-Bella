import cafeConfigData from './cafeConfig.json' with { type: 'json' };
import cafeMomentsData from './cafeMoments.json' with { type: 'json' };
import menuItemsData from './menuItems.json' with { type: 'json' };
import seatingZonesData from './seatingZones.json' with { type: 'json' };

export type MenuCategory =
  | 'Signature Coffee'
  | 'Matcha & Tea'
  | 'Artisan Pastries'
  | 'Savory Plates';

export type CafeMoment =
  | 'Study & Focus'
  | 'Date Nook'
  | 'Friend Gatherings'
  | 'Morning Ritual';

export type IllustrationType =
  | 'pour-over'
  | 'flat-white'
  | 'hojicha'
  | 'tartlet'
  | 'focaccia';

export interface IngredientDetail {
  name: string;
  source: string;
  note: string;
}

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface NutritionProfile {
  carbsG: number;
  proteinG: number;
  fatG: number;
  fiberG: number;
  sugarG: number;
}

export interface BaristaTip {
  headline: string;
  advice: string;
  ritualNote: string;
  baristaName: string;
}

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategory;
  price: number;
  tagline: string;
  description: string;
  imageUrl?: string;
  illustrationType?: IllustrationType;
  caffeineMg: number;
  calories: number;
  nutrition: NutritionProfile;
  sweetnessLevel: 1 | 2 | 3 | 4 | 5;
  intensityLevel: 1 | 2 | 3 | 4 | 5;
  prepMinutes: number;
  origin: string;
  tastingNotes: string[];
  bestMoment: CafeMoment;
  dietaryTags: string[];
  ingredients: IngredientDetail[];
  allergens: string[];
  pairingId: string;
  baristaTip?: BaristaTip;
  sizeOptions: CustomizationOption[];
  milkOptions?: CustomizationOption[];
  addonOptions: CustomizationOption[];
}

export interface SeatingZone {
  id: string;
  name: string;
  capacityLabel: string;
  maxGuests: number;
  minGuests: number;
  vibe: string;
  description: string;
  amenities: string[];
  bestFor: CafeMoment;
}

export interface CafeMomentCard {
  id: CafeMoment;
  title: string;
  subtitle: string;
  recommendedCategory: MenuCategory | 'All';
  recommendedZoneId: string;
}

export const HERO_IMAGE_PATH: string = cafeConfigData.heroImagePath;

export const MENU_CATEGORIES = cafeConfigData.menuCategories as MenuCategory[];

export const CAFE_MOMENTS = cafeMomentsData as CafeMomentCard[];

export const SEATING_ZONES = seatingZonesData as SeatingZone[];

export const MENU_ITEMS = menuItemsData as MenuItem[];
