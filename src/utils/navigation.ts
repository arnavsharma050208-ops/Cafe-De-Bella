export type AppPage = 'home' | 'menu' | 'compare' | 'reserve' | 'story' | 'contact';

const PATH_TO_PAGE: Record<string, AppPage> = {
  '/': 'home',
  '/menu': 'menu',
  '/compare': 'compare',
  '/reserve': 'reserve',
  '/story': 'story',
  '/contact': 'contact',
};

const PAGE_TO_PATH: Record<AppPage, string> = {
  home: '/',
  menu: '/menu',
  compare: '/compare',
  reserve: '/reserve',
  story: '/story',
  contact: '/contact',
};

export const PAGE_TITLES: Record<AppPage, string> = {
  home: 'Cafe de Bella — Where Coffee Meets Connection',
  menu: 'Menu & Ingredients — Cafe de Bella',
  compare: 'Compare Drinks & Plates — Cafe de Bella',
  reserve: 'Reserve a Table — Cafe de Bella',
  story: 'Our Story & Craft — Cafe de Bella',
  contact: 'Contact & Visit — Cafe de Bella',
};

export function getPageFromPath(pathname: string): AppPage {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[normalized] ?? 'home';
}

export function getPathForPage(page: AppPage): string {
  return PAGE_TO_PATH[page];
}
