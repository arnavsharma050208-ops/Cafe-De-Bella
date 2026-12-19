export type AppPage =
  | 'home'
  | 'menu'
  | 'compare'
  | 'reserve'
  | 'story'
  | 'contact'
  | 'blog'
  | 'blog-post'
  | 'privacy'
  | 'terms'
  | 'admin';

const PATH_TO_PAGE: Record<string, AppPage> = {
  '/': 'home',
  '/menu': 'menu',
  '/compare': 'compare',
  '/reserve': 'reserve',
  '/story': 'story',
  '/contact': 'contact',
  '/blog': 'blog',
  '/privacy': 'privacy',
  '/terms': 'terms',
  '/admin': 'admin',
};

const PAGE_TO_PATH: Record<AppPage, string> = {
  home: '/',
  menu: '/menu',
  compare: '/compare',
  reserve: '/reserve',
  story: '/story',
  contact: '/contact',
  blog: '/blog',
  'blog-post': '/blog',
  privacy: '/privacy',
  terms: '/terms',
  admin: '/admin',
};

export const PAGE_TITLES: Record<AppPage, string> = {
  home: 'Cafe de Bella — Where Coffee Meets Connection',
  menu: 'Menu & Ingredients — Cafe de Bella',
  compare: 'Compare Drinks & Plates — Cafe de Bella',
  reserve: 'Reserve a Table — Cafe de Bella',
  story: 'Our Story & Craft — Cafe de Bella',
  contact: 'Contact & Visit — Cafe de Bella',
  blog: 'Coffee Journal & Blog — Cafe de Bella',
  'blog-post': 'Coffee Journal — Cafe de Bella',
  privacy: 'Privacy Policy — Cafe de Bella',
  terms: 'Terms and Conditions — Cafe de Bella',
  admin: 'Admin Portal — Cafe de Bella',
};

export function getPageFromPath(pathname: string): AppPage {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized.startsWith('/blog/') && normalized.length > 6) {
    return 'blog-post';
  }
  return PATH_TO_PAGE[normalized] ?? 'home';
}

export function getBlogSlugFromPath(pathname: string): string | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized.startsWith('/blog/') && normalized.length > 6) {
    return decodeURIComponent(normalized.slice(6));
  }
  return null;
}

export function getPathForPage(page: AppPage, blogSlug?: string): string {
  if (page === 'blog-post' && blogSlug) {
    return `/blog/${encodeURIComponent(blogSlug)}`;
  }
  return PAGE_TO_PATH[page];
}
