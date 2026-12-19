import { GoogleGenAI } from '@google/genai';
import type { MenuItem } from '../src/data/cafeData.ts';
import type { CafeSiteSettings } from '../src/types/cafeSettings.ts';
import type {
  BlogImageMeta,
  BlogInlineImage,
  BlogPost,
  BlogQualityChecks,
  ExternalProviderStatus,
  ImageInventoryItem,
  JobCadence,
  LocalSeoSnapshot,
  SeoAutomationJob,
  SeoDashboardPayload,
  SeoIntent,
  SeoInternalLink,
  SeoIssue,
  SeoKeyword,
  SeoMetadata,
  SeoPage,
  SeoPageType,
  SeoPerformance,
  StructuredBlogLink,
  StructuredBlogSection,
} from '../src/types/seo.ts';
import {
  appendAuditLog,
  ensureSeoStore,
  makeId,
  resolveSiteBaseUrl,
  saveMetadataWithHistory,
  sha256Short,
  withSeoMutation,
  type SeoStoreData,
} from './seoStore.ts';
import { buildSeededBlogPosts, EDITORIAL_BLOG_IMAGES } from './seedBlogs.ts';

const GEMINI_MODEL = 'gemini-helium';

const STOP_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'of',
  'to',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'your',
  'is',
  'are',
  'be',
  'from',
  'that',
  'this',
  'how',
  'what',
  'when',
]);

export const DEFAULT_BLOG_TOPICS = [
  'Single-origin pour over brewing methods for Delhi mornings',
  'Cappuccino vs cortado vs latte: choosing your espresso ratio',
  'Seasonal cafe pairings with artisan pastries in Rajouri Garden',
  'Understanding ceremonial matcha and botanical teas beyond caffeine',
  'Cold brew vs iced americano: flavor clarity and acidity',
  'How quiet cafe architecture improves focus and study sessions',
];

function hasConfiguredGeminiKey(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim() ?? '';
  return key.length > 10 && key !== 'MY_GEMINI_API_KEY';
}

function getGeminiClient(): GoogleGenAI {
  if (!hasConfiguredGeminiKey()) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Add it in Settings > Secrets (or your Hostinger environment variables) to run AI content generation and keyword research.'
    );
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!.trim(),
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function parseJsonFromInteraction(outputText: string | undefined): unknown {
  const trimmed = outputText?.trim() ?? '';
  if (!trimmed) {
    throw new Error('The AI engine returned an empty response. Please try again.');
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1));
    }
    throw new Error('The AI engine returned malformed structured output.');
  }
}

export function cleanSlug(raw: string): string {
  const words = raw
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  const filtered = words.filter((w, idx) => idx === 0 || idx === words.length - 1 || !STOP_WORDS.has(w));
  const candidate = (filtered.length >= 3 ? filtered : words).join('-').slice(0, 68).replace(/-+$/g, '');
  return candidate || `coffee-guide-${Date.now().toString(36)}`;
}

function truncateClean(text: string, maxLen: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLen) return normalized;
  const sliced = normalized.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const rawCut = (lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced).trim();
  return rawCut.replace(/[\s,;:-]+(and|or|with|to|for|of|the|a|an|in)$/i, '').replace(/[,;:\s-]+$/, '');
}

function extractCityLabel(address: string): string {
  if (/rajouri garden/i.test(address)) return 'Rajouri Garden, New Delhi';
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  return parts.length >= 2 ? `${parts[1]}, ${parts[2] ?? parts[0]}` : address;
}

function isSafeInternalPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//') && !href.includes('..') && !/\s/.test(href);
}

function computeKeywordDensity(text: string, keyword: string): number {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return 0;
  const lower = text.toLowerCase();
  const totalWords = lower.split(/\s+/).filter(Boolean).length;
  if (totalWords === 0) return 0;
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = lower.match(new RegExp(`\\b${escaped}\\b`, 'g'));
  const kwWords = kw.split(/\s+/).length;
  return ((matches?.length ?? 0) * kwWords * 100) / totalWords;
}

function estimateReadabilityScore(text: string): number {
  const words = text.split(/\s+/).filter(Boolean);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
  if (words.length === 0 || sentences.length === 0) return 0;
  const avgWordsPerSentence = words.length / sentences.length;
  // Simple clear prose heuristic centered around 12-20 words per sentence
  const idealPenalty = Math.abs(avgWordsPerSentence - 15) * 2.1;
  const longWordRatio = words.filter((w) => w.replace(/[^a-zA-Z]/g, '').length >= 11).length / words.length;
  const score = Math.round(92 - idealPenalty - longWordRatio * 45);
  return Math.max(20, Math.min(98, score));
}

function buildVerifiedBusinessJsonLd(settings: CafeSiteSettings, baseUrl: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'CafeOrCoffeeShop',
    name: settings.cafeName,
    url: baseUrl,
    telephone: settings.phone,
    email: settings.email,
    description: settings.heroSubheadline,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Shop No.10, Rajouri Garden',
      addressLocality: 'New Delhi',
      postalCode: '110027',
      addressCountry: 'IN',
    },
    openingHours: ['Mo-Fr 07:30-21:30', 'Sa-Su 08:00-22:00'],
    servesCuisine: ['Specialty Coffee', 'Matcha', 'Artisan Pastries', 'Indian Cafe Plates'],
    priceRange: '₹100–₹900',
  };
}

function buildBreadcrumbJsonLd(baseUrl: string, items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${baseUrl}${item.path}`,
    })),
  };
}

function buildBlogJsonLd(blog: BlogPost, settings: CafeSiteSettings, baseUrl: string): Record<string, unknown>[] {
  const imageUrl = blog.image.url.startsWith('http') ? blog.image.url : `${baseUrl}${blog.image.url}`;
  const inlineImageUrls = blog.sections
    .map((s) => s.image?.url)
    .filter((u): u is string => Boolean(u))
    .map((u) => (u.startsWith('http') ? u : `${baseUrl}${u}`));
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: blog.seoTitle,
      description: blog.metaDescription,
      image: Array.from(new Set([imageUrl, ...inlineImageUrls])),
      author: {
        '@type': 'Person',
        name: blog.authorName,
      },
      publisher: {
        '@type': 'Organization',
        name: settings.cafeName,
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/assets/aistudio/cafe_logo_da01adeb.png`,
        },
      },
      mainEntityOfPage: `${baseUrl}/blog/${blog.slug}`,
      datePublished: blog.originalPublishedAt ?? blog.publishedAt ?? blog.createdAt,
      dateModified: blog.lastModifiedAt,
      keywords: [blog.primaryKeyword, ...blog.secondaryKeywords].join(', '),
      wordCount: blog.wordCount,
    },
    buildBreadcrumbJsonLd(baseUrl, [
      { name: 'Home', path: '/' },
      { name: 'Blog', path: '/blog' },
      { name: blog.title, path: `/blog/${blog.slug}` },
    ]),
  ];
}

function buildPageSchema(
  page: SeoPage,
  meta: Pick<SeoMetadata, 'seoTitle' | 'metaDescription' | 'h1Heading'>,
  settings: CafeSiteSettings,
  menuItems: MenuItem[],
  baseUrl: string
): Record<string, unknown> | Record<string, unknown>[] {
  const canonical = `${baseUrl}${page.path}`;
  if (page.pageType === 'homepage') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: settings.cafeName,
        url: baseUrl,
      },
      buildVerifiedBusinessJsonLd(settings, baseUrl),
    ];
  }

  if (page.pageType === 'menu' || page.pageType.startsWith('category_')) {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'Menu',
        name: `${settings.cafeName} — ${page.name}`,
        url: canonical,
        description: meta.metaDescription,
      },
      buildBreadcrumbJsonLd(baseUrl, [
        { name: 'Home', path: '/' },
        { name: page.name, path: page.path },
      ]),
    ];
  }

  if (page.pageType === 'product' && page.relatedItemId) {
    const item = menuItems.find((m) => m.id === page.relatedItemId);
    if (item) {
      return [
        {
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: item.name,
          description: item.description,
          category: item.category,
          image: item.imageUrl
            ? item.imageUrl.startsWith('http')
              ? item.imageUrl
              : `${baseUrl}${item.imageUrl}`
            : undefined,
          offers: {
            '@type': 'Offer',
            price: item.price,
            priceCurrency: 'INR',
            availability: 'https://schema.org/InStock',
            url: canonical,
          },
        },
        buildBreadcrumbJsonLd(baseUrl, [
          { name: 'Home', path: '/' },
          { name: 'Menu', path: '/menu' },
          { name: item.name, path: page.path },
        ]),
      ];
    }
  }

  if (page.pageType === 'contact' || page.pageType === 'reservation' || page.pageType === 'workspace') {
    return [
      buildVerifiedBusinessJsonLd(settings, baseUrl),
      buildBreadcrumbJsonLd(baseUrl, [
        { name: 'Home', path: '/' },
        { name: page.name, path: page.path },
      ]),
    ];
  }

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: meta.seoTitle,
      description: meta.metaDescription,
      url: canonical,
    },
    buildBreadcrumbJsonLd(baseUrl, [
      { name: 'Home', path: '/' },
      { name: page.name, path: page.path },
    ]),
  ];
}

interface CorePageSpec {
  id: string;
  path: string;
  name: string;
  pageType: SeoPageType;
  indexable: boolean;
  isLegal: boolean;
  seoTitle: string;
  metaDescription: string;
  h1Heading: string;
  h2Headings: string[];
  h3Headings: string[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  intent: SeoIntent;
  ogType: 'website' | 'article' | 'product';
  imageAlt: string;
}

function getCorePageSpecs(settings: CafeSiteSettings): CorePageSpec[] {
  const city = extractCityLabel(settings.address);
  return [
    {
      id: 'page_home',
      path: '/',
      name: 'Homepage',
      pageType: 'homepage',
      indexable: true,
      isLegal: false,
      seoTitle: `${settings.cafeName} | Specialty Coffee in ${city}`,
      metaDescription: `Visit ${settings.cafeName} in ${city} for specialty coffee, matcha, artisan pastries, Indian plates, study seating, and online table reservations.`,
      h1Heading: settings.heroHeadline,
      h2Headings: ['Curated for Every Cafe Moment', 'Signature Drinks & Plates', 'Plan Your Visit'],
      h3Headings: ['Study & Focus', 'Date Nook', 'Friend Gatherings'],
      primaryKeyword: `specialty coffee cafe ${city.toLowerCase()}`,
      secondaryKeywords: ['cafe de bella', 'coffee shop rajouri garden', 'best coffee new delhi'],
      intent: 'Local SEO',
      ogType: 'website',
      imageAlt: `Warm sunlit interior seating at ${settings.cafeName} in ${city}`,
    },
    {
      id: 'page_story',
      path: '/story',
      name: 'About Us / Story',
      pageType: 'about',
      indexable: true,
      isLegal: false,
      seoTitle: `Our Story & Bakers | ${settings.cafeName}`,
      metaDescription: `Meet the bakers, roasters, and botanical tea specialists behind ${settings.cafeName} in ${city}, and read genuine moments shared by our guests.`,
      h1Heading: 'Our Story & Craft',
      h2Headings: ['Meet the Cafe de Bella Team', 'Guest Feedback & Shared Moments'],
      h3Headings: ['Aarnav Sharma', 'Bela Sharma', 'Hitesh Kumar'],
      primaryKeyword: 'cafe de bella story team',
      secondaryKeywords: ['artisan bakers rajouri garden', 'specialty coffee roasters delhi'],
      intent: 'Navigational',
      ogType: 'website',
      imageAlt: `${settings.cafeName} artisan baking and coffee roasting craft`,
    },
    {
      id: 'page_experience',
      path: '/compare',
      name: 'Our Experience / Compare',
      pageType: 'experience',
      indexable: true,
      isLegal: false,
      seoTitle: `Compare Coffee, Tea & Nutrition | ${settings.cafeName}`,
      metaDescription: `Compare caffeine levels, sweetness, calories, tasting notes, and prices side by side across ${settings.cafeName} drinks and cafe plates.`,
      h1Heading: 'Compare Drinks & Plates Side by Side',
      h2Headings: ['Flavor Intensity & Caffeine Guide', 'Quick Comparison Presets'],
      h3Headings: ['Nutrition Breakdown', 'Ingredient Pairing'],
      primaryKeyword: 'compare coffee drinks caffeine nutrition',
      secondaryKeywords: ['matcha vs espresso caffeine', 'cafe menu comparison'],
      intent: 'Commercial investigation',
      ogType: 'website',
      imageAlt: 'Side-by-side comparison of specialty espresso and ceremonial matcha drinks',
    },
    {
      id: 'page_menu',
      path: '/menu',
      name: 'Menu',
      pageType: 'menu',
      indexable: true,
      isLegal: false,
      seoTitle: `Cafe Menu & Prices ₹100–₹900 | ${settings.cafeName}`,
      metaDescription: `Browse the full ${settings.cafeName} menu in ${city}: specialty coffees, matcha, artisan pastries, chicken & vegan Indian plates from ₹100 to ₹900.`,
      h1Heading: 'Menu & Ingredient Explorer',
      h2Headings: ['Signature Coffee', 'Matcha & Tea', 'Artisan Pastries', 'Savory Plates'],
      h3Headings: ['Vegan & Plant-Based Options', 'Chicken Savory Plates'],
      primaryKeyword: `cafe menu prices ${city.toLowerCase()}`,
      secondaryKeywords: ['affordable specialty coffee delhi', 'cafe snacks menu rajouri garden'],
      intent: 'Transactional',
      ogType: 'website',
      imageAlt: `Handcrafted coffee, pastries, and savory plates from ${settings.cafeName}`,
    },
    {
      id: 'page_cat_coffee',
      path: '/menu?category=Signature+Coffee',
      name: 'Coffee Category',
      pageType: 'category_coffee',
      indexable: true,
      isLegal: false,
      seoTitle: `Signature Coffee & Espresso Menu | ${settings.cafeName}`,
      metaDescription: `Order double-ristretto cortados, velvet lattes, cappuccinos, americanos, and cold brews crafted fresh daily at ${settings.cafeName} in ${city}.`,
      h1Heading: 'Signature Coffee & Espresso',
      h2Headings: ['Single-Origin Espresso', 'Iced & Cold Brew Coffee'],
      h3Headings: ['Customization & Milk Alternatives'],
      primaryKeyword: 'signature coffee espresso rajouri garden',
      secondaryKeywords: ['cortado latte cappuccino delhi', 'cold brew coffee near me'],
      intent: 'Transactional',
      ogType: 'website',
      imageAlt: 'Signature espresso cortado and pour-over coffee served fresh',
    },
    {
      id: 'page_cat_non_coffee',
      path: '/menu?category=Matcha+%26+Tea',
      name: 'Non-Coffee Beverages',
      pageType: 'category_non_coffee',
      indexable: true,
      isLegal: false,
      seoTitle: `Matcha, Masala Chai & Botanical Teas | ${settings.cafeName}`,
      metaDescription: `Sip ceremonial matcha, roasted hojicha, spiced masala chai, and calming botanical infusions curated by Bela Sharma at ${settings.cafeName}.`,
      h1Heading: 'Matcha, Chai & Botanical Teas',
      h2Headings: ['Ceremonial Matcha', 'Indian Spiced Teas & Infusions'],
      h3Headings: ['Low-Caffeine Evening Pours'],
      primaryKeyword: 'matcha masala chai tea cafe delhi',
      secondaryKeywords: ['ceremonial matcha rajouri garden', 'non coffee cafe drinks'],
      intent: 'Commercial investigation',
      ogType: 'website',
      imageAlt: 'Ceremonial green matcha latte and loose-leaf botanical teas',
    },
    {
      id: 'page_cat_desserts',
      path: '/menu?category=Artisan+Pastries',
      name: 'Desserts & Pastries',
      pageType: 'category_desserts',
      indexable: true,
      isLegal: false,
      seoTitle: `Artisan Pastries & Desserts | ${settings.cafeName}`,
      metaDescription: `Freshly laminated croissants, tarts, and bakery desserts crafted daily by head Viennoiserie baker Aarnav Sharma at ${settings.cafeName}.`,
      h1Heading: 'Artisan Pastries & Bakery Desserts',
      h2Headings: ['Daily Viennoiserie', 'Seasonal Tarts & Cakes'],
      h3Headings: ['Coffee Pairing Suggestions'],
      primaryKeyword: 'artisan pastries desserts rajouri garden',
      secondaryKeywords: ['fresh croissants new delhi cafe', 'bakery desserts near me'],
      intent: 'Transactional',
      ogType: 'website',
      imageAlt: 'Flaky butter croissants and artisan dessert tarts baked fresh daily',
    },
    {
      id: 'page_cat_snacks',
      path: '/menu?category=Savory+Plates',
      name: 'Snacks & Savory Plates',
      pageType: 'category_snacks',
      indexable: true,
      isLegal: false,
      seoTitle: `Savory Snacks, Chicken & Vegan Plates | ${settings.cafeName}`,
      metaDescription: `Enjoy Delhi-inspired snacks, grilled chicken plates, sourdough focaccia, and vegan bites freshly prepared in the ${settings.cafeName} kitchen.`,
      h1Heading: 'Savory Plates & Delhi Cafe Snacks',
      h2Headings: ['Chicken Savory Specials', 'Vegan & Plant-Based Plates'],
      h3Headings: ['Evening Snack Pairings'],
      primaryKeyword: 'cafe snacks vegan chicken plates delhi',
      secondaryKeywords: ['best cafe food rajouri garden', 'delhi style cafe snacks'],
      intent: 'Transactional',
      ogType: 'website',
      imageAlt: 'Freshly prepared savory cafe snacks and toasted sourdough plates',
    },
    {
      id: 'page_blog_index',
      path: '/blog',
      name: 'Blog Listing',
      pageType: 'blog_index',
      indexable: true,
      isLegal: false,
      seoTitle: `Coffee Journal & Cafe Blog | ${settings.cafeName}`,
      metaDescription: `Read practical coffee brewing guides, latte & espresso explainers, cafe culture stories, and food pairing notes from ${settings.cafeName}.`,
      h1Heading: 'The Cafe de Bella Coffee Journal',
      h2Headings: ['Brewing Guides & Coffee Craft', 'Cafe Culture & Food Pairings'],
      h3Headings: ['Browse by Topic'],
      primaryKeyword: 'coffee blog brewing guides cafe culture',
      secondaryKeywords: ['espresso tips', 'latte vs cappuccino guide'],
      intent: 'Informational',
      ogType: 'website',
      imageAlt: 'Cafe de Bella editorial coffee brewing and cafe culture stories',
    },
    {
      id: 'page_contact',
      path: '/contact',
      name: 'Contact Page',
      pageType: 'contact',
      indexable: true,
      isLegal: false,
      seoTitle: `Contact & Visit ${city} | ${settings.cafeName}`,
      metaDescription: `Find ${settings.cafeName} at ${settings.address}. Call ${settings.phone} or email ${settings.email} for hours, directions, and private cafe inquiries.`,
      h1Heading: 'Contact & Visit Cafe de Bella',
      h2Headings: ['Address & Opening Hours', 'Contact Details', 'Workspace & Amenities'],
      h3Headings: ['Send Us a Message'],
      primaryKeyword: `contact cafe de bella ${city.toLowerCase()}`,
      secondaryKeywords: ['cafe rajouri garden address phone', 'coffee shop hours new delhi'],
      intent: 'Local SEO',
      ogType: 'website',
      imageAlt: `${settings.cafeName} storefront location in ${city}`,
    },
    {
      id: 'page_reserve',
      path: '/reserve',
      name: 'Reservation Page',
      pageType: 'reservation',
      indexable: true,
      isLegal: false,
      seoTitle: `Reserve a Table in ${city} | ${settings.cafeName}`,
      metaDescription: `Book a Quiet Study Booth, sunlit Date Nook, or Courtyard Table at ${settings.cafeName} in ${city}. Instant confirmation for solo guests or groups.`,
      h1Heading: 'Reserve Your Cafe Table',
      h2Headings: ['Choose a Seating Zone', 'Confirm Your Booking'],
      h3Headings: ['Study Booths', 'Date Nooks', 'Group Tables'],
      primaryKeyword: `reserve cafe table ${city.toLowerCase()}`,
      secondaryKeywords: ['date nook cafe rajouri garden', 'book coffee table new delhi'],
      intent: 'Transactional',
      ogType: 'website',
      imageAlt: 'Cozy reserved booths and sunlit cafe tables at Cafe de Bella',
    },
    {
      id: 'page_workspace',
      path: '/contact#workspace',
      name: 'Workspace Page',
      pageType: 'workspace',
      indexable: true,
      isLegal: false,
      seoTitle: `Work-Friendly Cafe & Wi-Fi Seating | ${settings.cafeName}`,
      metaDescription: `Discover quiet study booths, fast Wi-Fi, power outlets, and acoustic comfort for remote work and focus sessions at ${settings.cafeName} in ${city}.`,
      h1Heading: 'Workspace & Amenities at Cafe de Bella',
      h2Headings: ['Quiet Focus Seating', 'Wi-Fi, Power & Refreshments'],
      h3Headings: ['Group Collaboration Tables'],
      primaryKeyword: `work friendly cafe ${city.toLowerCase()}`,
      secondaryKeywords: ['wifi cafe for working rajouri garden', 'quiet study cafe delhi'],
      intent: 'Local SEO',
      ogType: 'website',
      imageAlt: 'Quiet work-friendly cafe booth with power outlets and natural light',
    },
    {
      id: 'page_privacy',
      path: '/privacy',
      name: 'Privacy Policy',
      pageType: 'legal',
      indexable: true,
      isLegal: true,
      seoTitle: `Privacy Policy | ${settings.cafeName}`,
      metaDescription: `Read how ${settings.cafeName} handles contact inquiries, table reservations, order records, and guest moment submissions.`,
      h1Heading: 'Privacy Policy',
      h2Headings: ['Information We Collect', 'How We Use Information', 'Contact & Data Requests'],
      h3Headings: ['Order & Reservation Records'],
      primaryKeyword: 'cafe de bella privacy policy',
      secondaryKeywords: [],
      intent: 'Navigational',
      ogType: 'website',
      imageAlt: `${settings.cafeName} privacy notice`,
    },
    {
      id: 'page_terms',
      path: '/terms',
      name: 'Terms and Conditions',
      pageType: 'legal',
      indexable: true,
      isLegal: true,
      seoTitle: `Terms and Conditions | ${settings.cafeName}`,
      metaDescription: `Review the cafe ordering, table reservation, pricing, and guest content terms for ${settings.cafeName}.`,
      h1Heading: 'Terms and Conditions',
      h2Headings: ['Orders & Pricing', 'Table Reservations', 'Guest Content & Feedback'],
      h3Headings: ['Availability & Modifications'],
      primaryKeyword: 'cafe de bella terms and conditions',
      secondaryKeywords: [],
      intent: 'Navigational',
      ogType: 'website',
      imageAlt: `${settings.cafeName} terms of service`,
    },
    {
      id: 'page_admin',
      path: '/admin',
      name: 'Admin Portal (Private)',
      pageType: 'utility',
      indexable: false,
      isLegal: false,
      seoTitle: `Admin Portal | ${settings.cafeName}`,
      metaDescription: 'Private Cafe de Bella management portal. Excluded from search engine indexing.',
      h1Heading: 'Admin Portal',
      h2Headings: [],
      h3Headings: [],
      primaryKeyword: '',
      secondaryKeywords: [],
      intent: 'Navigational',
      ogType: 'website',
      imageAlt: '',
    },
  ];
}

function registerKeywordInStore(
  store: SeoStoreData,
  keyword: string,
  intent: SeoIntent,
  role: SeoKeyword['role'],
  pageId: string | null,
  pagePath: string | null,
  source: SeoKeyword['source'] = 'ai_research'
): void {
  const norm = keyword.trim().toLowerCase();
  if (!norm || norm.length < 3) return;
  const now = new Date().toISOString();
  const existing = store.seo_keywords.find((k) => k.keyword.toLowerCase() === norm);
  if (existing) {
    if (role === 'primary' && pageId && existing.assignedPageId && existing.assignedPageId !== pageId) {
      existing.isCannibalized = true;
      if (!existing.cannibalizedPageIds.includes(existing.assignedPageId)) {
        existing.cannibalizedPageIds.push(existing.assignedPageId);
      }
      if (!existing.cannibalizedPageIds.includes(pageId)) {
        existing.cannibalizedPageIds.push(pageId);
      }
    } else if (!existing.assignedPageId && pageId) {
      existing.assignedPageId = pageId;
      existing.assignedPath = pagePath;
    }
    existing.updatedAt = now;
    return;
  }
  store.seo_keywords.push({
    id: makeId('kw'),
    keyword: norm,
    intent,
    role,
    assignedPageId: pageId,
    assignedPath: pagePath,
    source,
    isCannibalized: false,
    cannibalizedPageIds: [],
    searchVolume: null,
    keywordDifficulty: null,
    cpc: null,
    currentPosition: null,
    createdAt: now,
    updatedAt: now,
  });
}

function detectKeywordCannibalization(store: SeoStoreData): number {
  const primaryMap = new Map<string, string[]>();
  for (const meta of store.seo_metadata) {
    const page = store.seo_pages.find((p) => p.id === meta.pageId);
    if (!page || !page.indexable) continue;
    const kw = meta.primaryKeyword.trim().toLowerCase();
    if (!kw) continue;
    const list = primaryMap.get(kw) ?? [];
    list.push(meta.pageId);
    primaryMap.set(kw, list);
  }

  let cannibalizedCount = 0;
  for (const kwRecord of store.seo_keywords) {
    const owners = primaryMap.get(kwRecord.keyword.toLowerCase()) ?? [];
    if (owners.length > 1) {
      kwRecord.isCannibalized = true;
      kwRecord.cannibalizedPageIds = owners;
      cannibalizedCount += 1;
    } else {
      kwRecord.isCannibalized = false;
      kwRecord.cannibalizedPageIds = [];
    }
  }
  return cannibalizedCount;
}

export function syncWebsitePagesIntoStore(
  store: SeoStoreData,
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): { addedPages: number; updatedHashes: number } {
  const now = new Date().toISOString();
  const coreSpecs = getCorePageSpecs(settings);
  let addedPages = 0;
  let updatedHashes = 0;

  for (const spec of coreSpecs) {
    const hash = sha256Short(
      JSON.stringify([spec.name, spec.seoTitle, spec.metaDescription, settings.address, settings.phone])
    );
    let page = store.seo_pages.find((p) => p.id === spec.id || p.path === spec.path);
    if (!page) {
      page = {
        id: spec.id,
        path: spec.path,
        name: spec.name,
        pageType: spec.pageType,
        indexable: spec.indexable,
        isLegal: spec.isLegal,
        lastAuditedAt: null,
        healthScore: spec.indexable ? 82 : 100,
        contentHash: hash,
        createdAt: now,
        updatedAt: now,
      };
      store.seo_pages.push(page);
      addedPages += 1;
    } else if (page.contentHash !== hash) {
      page.contentHash = hash;
      page.updatedAt = now;
      updatedHashes += 1;
    }

    const existingMeta = store.seo_metadata.find((m) => m.pageId === page!.id);
    if (!existingMeta) {
      const schemaJsonLd = buildPageSchema(page, spec, settings, menuItems, baseUrl);
      store.seo_metadata.push({
        id: makeId('meta'),
        pageId: page.id,
        path: page.path,
        seoTitle: spec.seoTitle,
        metaDescription: spec.metaDescription,
        h1Heading: spec.h1Heading,
        h2Headings: spec.h2Headings,
        h3Headings: spec.h3Headings,
        primaryKeyword: spec.primaryKeyword,
        secondaryKeywords: spec.secondaryKeywords,
        canonicalUrl: `${baseUrl}${page.path}`,
        robotsDirective: page.indexable ? 'index,follow' : 'noindex,nofollow',
        ogTitle: spec.seoTitle,
        ogDescription: spec.metaDescription,
        ogType: spec.ogType,
        imageAlt: spec.imageAlt,
        schemaJsonLd,
        version: 1,
        updatedBy: 'system',
        updatedAt: now,
      });
    }

    if (spec.primaryKeyword) {
      registerKeywordInStore(store, spec.primaryKeyword, spec.intent, 'primary', page.id, page.path, 'ai_research');
    }
    for (const sec of spec.secondaryKeywords) {
      registerKeywordInStore(store, sec, spec.intent, 'secondary', page.id, page.path, 'ai_research');
    }
  }

  // Sync individual product pages from menuItems (capped cleanly to avoid bloat, covering all menu items)
  for (const item of menuItems) {
    const productPath = `/menu?item=${encodeURIComponent(item.id)}`;
    const pageId = `page_prod_${item.id}`;
    const hash = sha256Short(JSON.stringify([item.name, item.price, item.description, item.imageUrl ?? '']));
    let page = store.seo_pages.find((p) => p.id === pageId);
    if (!page) {
      page = {
        id: pageId,
        path: productPath,
        name: `Product: ${item.name}`,
        pageType: 'product',
        indexable: true,
        isLegal: false,
        relatedItemId: item.id,
        lastAuditedAt: null,
        healthScore: 80,
        contentHash: hash,
        createdAt: now,
        updatedAt: now,
      };
      store.seo_pages.push(page);
      addedPages += 1;
    } else if (page.contentHash !== hash) {
      page.contentHash = hash;
      page.updatedAt = now;
      updatedHashes += 1;
    }

    const existingMeta = store.seo_metadata.find((m) => m.pageId === pageId);
    if (!existingMeta) {
      const seoTitle = truncateClean(`${item.name} — ${item.category} | ${settings.cafeName}`, 60);
      const metaDescription = truncateClean(
        `${item.description} Available fresh at ${settings.cafeName} for ₹${item.price}.`,
        158
      );
      const draftMeta = { seoTitle, metaDescription, h1Heading: item.name };
      store.seo_metadata.push({
        id: makeId('meta'),
        pageId,
        path: productPath,
        seoTitle,
        metaDescription,
        h1Heading: item.name,
        h2Headings: ['Ingredients & Origin', 'Nutrition & Tasting Notes'],
        h3Headings: ['Recommended Pairing'],
        primaryKeyword: `${item.name.toLowerCase()} rajouri garden`,
        secondaryKeywords: [item.category.toLowerCase(), ...item.tastingNotes.map((t) => t.toLowerCase()).slice(0, 2)],
        canonicalUrl: `${baseUrl}${productPath}`,
        robotsDirective: 'index,follow',
        ogTitle: seoTitle,
        ogDescription: metaDescription,
        ogType: 'product',
        imageAlt: `${item.name} — ${item.tagline}`,
        schemaJsonLd: buildPageSchema(page, draftMeta, settings, menuItems, baseUrl),
        version: 1,
        updatedBy: 'system',
        updatedAt: now,
      });
    }
  }

  // Ensure internal links include core page graph
  if (store.seo_internal_links.length === 0) {
    const coreLinks: Omit<SeoInternalLink, 'id' | 'createdAt'>[] = [
      {
        sourcePath: '/',
        sourceTitle: 'Homepage',
        targetPath: '/menu',
        targetTitle: 'Menu',
        anchorText: 'Explore the full Cafe de Bella menu',
        contextType: 'page_to_page',
        isValid: true,
      },
      {
        sourcePath: '/',
        sourceTitle: 'Homepage',
        targetPath: '/reserve',
        targetTitle: 'Reserve a Table',
        anchorText: 'Reserve a quiet study booth or date nook',
        contextType: 'page_to_page',
        isValid: true,
      },
      {
        sourcePath: '/menu',
        sourceTitle: 'Menu',
        targetPath: '/compare',
        targetTitle: 'Compare Drinks & Plates',
        anchorText: 'Compare caffeine, sweetness, and nutrition',
        contextType: 'page_to_page',
        isValid: true,
      },
      {
        sourcePath: '/story',
        sourceTitle: 'Our Story',
        targetPath: '/blog',
        targetTitle: 'Coffee Journal',
        anchorText: 'Read our coffee brewing guides',
        contextType: 'page_to_page',
        isValid: true,
      },
      {
        sourcePath: '/contact',
        sourceTitle: 'Contact & Visit',
        targetPath: '/reserve',
        targetTitle: 'Reserve a Table',
        anchorText: 'Book your table ahead of time',
        contextType: 'page_to_page',
        isValid: true,
      },
    ];
    for (const link of coreLinks) {
      store.seo_internal_links.push({
        id: makeId('link'),
        createdAt: now,
        ...link,
      });
    }
  }

  // Seed 5 published SEO-optimized blog posts if none exist yet, and refresh any legacy short seeded posts
  const seeded = buildSeededBlogPosts(settings, baseUrl);
  const editorialCoverUrls = new Set(EDITORIAL_BLOG_IMAGES.map((i) => i.url));
  if (store.blog_posts.length === 0) {
    for (const blog of seeded) {
      store.blog_posts.push(blog);
      const blogPath = `/blog/${blog.slug}`;
      const pageId = `page_blog_${blog.id}`;
      if (!store.seo_pages.some((p) => p.id === pageId)) {
        store.seo_pages.push({
          id: pageId,
          path: blogPath,
          name: `Blog: ${blog.title}`,
          pageType: 'blog_post',
          indexable: true,
          isLegal: false,
          lastAuditedAt: now,
          healthScore: 95,
          contentHash: sha256Short(blog.title + blog.metaDescription),
          createdAt: now,
          updatedAt: now,
        });
      }
      if (!store.seo_metadata.some((m) => m.pageId === pageId)) {
        store.seo_metadata.push({
          id: makeId('meta'),
          pageId,
          path: blogPath,
          seoTitle: blog.seoTitle,
          metaDescription: blog.metaDescription,
          h1Heading: blog.h1Heading,
          h2Headings: blog.sections.filter((s) => s.level === 2).map((s) => s.heading),
          h3Headings: blog.sections.filter((s) => s.level === 3).map((s) => s.heading),
          primaryKeyword: blog.primaryKeyword,
          secondaryKeywords: blog.secondaryKeywords,
          canonicalUrl: `${baseUrl}${blogPath}`,
          robotsDirective: 'index,follow',
          ogTitle: blog.seoTitle,
          ogDescription: blog.metaDescription,
          ogType: 'article',
          imageAlt: blog.image.alt,
          schemaJsonLd: blog.schemaJsonLd,
          version: 1,
          updatedBy: 'system',
          updatedAt: now,
        });
      }
      registerKeywordInStore(store, blog.primaryKeyword, blog.searchIntent, 'primary', pageId, blogPath, 'ai_research');
      for (const kw of blog.secondaryKeywords) {
        registerKeywordInStore(store, kw, blog.searchIntent, 'secondary', pageId, blogPath, 'ai_research');
      }
      for (const kw of blog.localKeywords) {
        registerKeywordInStore(store, kw, 'Local SEO', 'local', pageId, blogPath, 'ai_research');
      }
      for (const link of blog.internalLinks) {
        store.seo_internal_links.push({
          id: makeId('link'),
          sourcePath: blogPath,
          sourceTitle: blog.title,
          targetPath: link.href,
          targetTitle: link.anchor,
          anchorText: link.anchor,
          contextType: link.targetType === 'blog' ? 'blog_to_blog' : 'blog_to_page',
          isValid: true,
          createdAt: now,
        });
      }
    }
  } else {
    // Idempotently upgrade any seeded blog that still has < 380 words, old menu cover photo, or missing inline images
    for (const fresh of seeded) {
      const idx = store.blog_posts.findIndex((b) => b.id === fresh.id);
      if (idx === -1) continue;
      const existing = store.blog_posts[idx];
      const inlineCount = existing.sections.filter((s) => Boolean(s.image?.url)).length;
      const usesEditorialCover = editorialCoverUrls.has(existing.image?.url ?? '');
      if (existing.wordCount < 400 || !usesEditorialCover || inlineCount < 2) {
        store.blog_posts[idx] = {
          ...fresh,
          originalPublishedAt: existing.originalPublishedAt ?? fresh.originalPublishedAt,
          publishedAt: existing.publishedAt ?? fresh.publishedAt,
          createdAt: existing.createdAt ?? fresh.createdAt,
          lastModifiedAt: now,
          updatedAt: now,
        };
        const pageId = `page_blog_${fresh.id}`;
        const meta = store.seo_metadata.find((m) => m.pageId === pageId);
        if (meta) {
          meta.imageAlt = fresh.image.alt;
          meta.schemaJsonLd = fresh.schemaJsonLd;
          meta.h2Headings = fresh.sections.filter((s) => s.level === 2).map((s) => s.heading);
          meta.h3Headings = fresh.sections.filter((s) => s.level === 3).map((s) => s.heading);
          meta.updatedAt = now;
        }
      }
    }
  }

  detectKeywordCannibalization(store);
  return { addedPages, updatedHashes };
}

function recordIssue(
  store: SeoStoreData,
  input: Omit<SeoIssue, 'id' | 'detectedAt' | 'resolvedAt' | 'status'>
): { issue: SeoIssue; isNew: boolean } {
  const existing = store.seo_issues.find(
    (i) =>
      i.status === 'open' &&
      i.path === input.path &&
      i.issueType === input.issueType
  );
  if (existing) {
    existing.currentValue = input.currentValue;
    existing.proposedValue = input.proposedValue;
    existing.description = input.description;
    return { issue: existing, isNew: false };
  }
  const created: SeoIssue = {
    id: makeId('iss'),
    status: 'open',
    detectedAt: new Date().toISOString(),
    resolvedAt: null,
    ...input,
  };
  store.seo_issues.unshift(created);
  if (store.seo_issues.length > 300) store.seo_issues.length = 300;
  return { issue: created, isNew: true };
}

function runDeterministicPageAudit(
  store: SeoStoreData,
  page: SeoPage,
  settings: CafeSiteSettings,
  menuItems: MenuItem[],
  baseUrl: string,
  titleCounts: Map<string, number>,
  descCounts: Map<string, number>
): { score: number; issuesFound: number; autoFixesApplied: number } {
  const meta = store.seo_metadata.find((m) => m.pageId === page.id);
  const now = new Date().toISOString();
  if (!meta) {
    page.healthScore = 20;
    page.lastAuditedAt = now;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'missing_metadata',
      severity: 'critical',
      riskLevel: 'low',
      title: 'Missing SEO metadata record',
      description: `No SEO metadata exists for ${page.name}.`,
      currentValue: '(none)',
      proposedValue: `${page.name} | ${settings.cafeName}`,
      autoFixEligible: true,
    });
    return { score: 20, issuesFound: 1, autoFixesApplied: 0 };
  }

  let score = 100;
  let issuesFound = 0;
  let autoFixesApplied = 0;
  const allowAutoFix = store.settings.autoFixLowRiskEnabled && !page.isLegal;

  // Non-indexable pages should always be noindex
  if (!page.indexable) {
    if (meta.robotsDirective !== 'noindex,nofollow') {
      if (allowAutoFix) {
        saveMetadataWithHistory(store, page.id, { robotsDirective: 'noindex,nofollow' }, 'system', 'Protected private utility route from indexing');
        autoFixesApplied += 1;
      } else {
        score -= 25;
        issuesFound += 1;
        recordIssue(store, {
          pageId: page.id,
          path: page.path,
          issueType: 'private_page_indexable',
          severity: 'critical',
          riskLevel: 'low',
          title: 'Private page is indexable',
          description: 'Admin or utility pages should carry noindex,nofollow.',
          currentValue: meta.robotsDirective,
          proposedValue: 'noindex,nofollow',
          autoFixEligible: true,
        });
      }
    }
    page.healthScore = score;
    page.lastAuditedAt = now;
    return { score, issuesFound, autoFixesApplied };
  }

  // Title length check (35–65 ideal)
  const titleLen = meta.seoTitle.trim().length;
  if (titleLen === 0) {
    score -= 25;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'missing_title',
      severity: 'critical',
      riskLevel: 'low',
      title: 'Missing SEO title',
      description: 'Every indexable page requires a unique title tag.',
      currentValue: '(empty)',
      proposedValue: truncateClean(`${page.name} | ${settings.cafeName}`, 60),
      autoFixEligible: true,
    });
  } else if (titleLen > 68) {
    const trimmed = truncateClean(meta.seoTitle, 60);
    if (allowAutoFix) {
      saveMetadataWithHistory(store, page.id, { seoTitle: trimmed, ogTitle: trimmed }, 'system', 'Auto-trimmed overly long SEO title to ~60 characters');
      autoFixesApplied += 1;
      appendAuditLog(store, {
        pageId: page.id,
        path: page.path,
        action: 'AUTO_FIX_TITLE',
        category: 'auto_fix',
        summary: `Trimmed title on ${page.path} from ${titleLen} to ${trimmed.length} chars.`,
        actor: 'system',
      });
    } else {
      score -= 8;
      issuesFound += 1;
      recordIssue(store, {
        pageId: page.id,
        path: page.path,
        issueType: 'long_title',
        severity: 'warning',
        riskLevel: 'low',
        title: 'SEO title exceeds 65 characters',
        description: `Current title is ${titleLen} characters and may truncate in search results.`,
        currentValue: meta.seoTitle,
        proposedValue: trimmed,
        autoFixEligible: true,
      });
    }
  } else if (titleLen < 25) {
    score -= 8;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'short_title',
      severity: 'warning',
      riskLevel: 'low',
      title: 'SEO title is too short',
      description: `Current title is only ${titleLen} characters.`,
      currentValue: meta.seoTitle,
      proposedValue: truncateClean(`${meta.seoTitle} | ${settings.cafeName}`, 60),
      autoFixEligible: true,
    });
  }

  // Meta description check
  const descLen = meta.metaDescription.trim().length;
  if (descLen === 0) {
    score -= 20;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'missing_description',
      severity: 'critical',
      riskLevel: 'low',
      title: 'Missing meta description',
      description: 'Add a concise 140–160 character summary for search snippets.',
      currentValue: '(empty)',
      proposedValue: truncateClean(`Explore ${page.name} at ${settings.cafeName} in ${settings.address}.`, 155),
      autoFixEligible: true,
    });
  } else if (descLen > 168) {
    const trimmed = truncateClean(meta.metaDescription, 158);
    if (allowAutoFix) {
      saveMetadataWithHistory(store, page.id, { metaDescription: trimmed, ogDescription: trimmed }, 'system', 'Auto-trimmed meta description to stay within 160 characters');
      autoFixesApplied += 1;
    } else {
      score -= 6;
      issuesFound += 1;
      recordIssue(store, {
        pageId: page.id,
        path: page.path,
        issueType: 'long_description',
        severity: 'warning',
        riskLevel: 'low',
        title: 'Meta description exceeds 160 characters',
        description: `Current description is ${descLen} characters.`,
        currentValue: meta.metaDescription,
        proposedValue: trimmed,
        autoFixEligible: true,
      });
    }
  } else if (descLen < 70) {
    score -= 6;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'short_description',
      severity: 'info',
      riskLevel: 'medium',
      title: 'Meta description is brief',
      description: `Current description is ${descLen} characters; aiming for 140–160 improves snippet clarity.`,
      currentValue: meta.metaDescription,
      proposedValue: truncateClean(`${meta.metaDescription} Visit ${settings.cafeName}, ${settings.address}.`, 158),
      autoFixEligible: false,
    });
  }

  // Duplicate title / description checks
  if ((titleCounts.get(meta.seoTitle.trim().toLowerCase()) ?? 0) > 1) {
    score -= 12;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'duplicate_title',
      severity: 'warning',
      riskLevel: 'medium',
      title: 'Duplicate SEO title detected',
      description: 'Multiple pages share this exact SEO title. Customize to keep each URL distinct.',
      currentValue: meta.seoTitle,
      proposedValue: truncateClean(`${page.name} — ${meta.seoTitle}`, 60),
      autoFixEligible: false,
    });
  }

  if ((descCounts.get(meta.metaDescription.trim().toLowerCase()) ?? 0) > 1) {
    score -= 10;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'duplicate_description',
      severity: 'warning',
      riskLevel: 'medium',
      title: 'Duplicate meta description detected',
      description: 'Another indexable page uses the exact same meta description.',
      currentValue: meta.metaDescription,
      proposedValue: truncateClean(`${page.name}: ${meta.metaDescription}`, 158),
      autoFixEligible: false,
    });
  }

  // H1 presence check
  if (!meta.h1Heading.trim()) {
    score -= 15;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'missing_h1',
      severity: 'critical',
      riskLevel: 'low',
      title: 'Missing H1 heading',
      description: 'Every indexable page should define one clear H1 heading.',
      currentValue: '(empty)',
      proposedValue: page.name,
      autoFixEligible: true,
    });
  }

  // Canonical URL validation (high-risk if modifying established canonical)
  const expectedCanonical = `${baseUrl}${page.path}`;
  if (!meta.canonicalUrl || !meta.canonicalUrl.startsWith('http')) {
    score -= 12;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'invalid_canonical',
      severity: 'warning',
      riskLevel: 'high',
      title: 'Missing or invalid canonical URL',
      description: 'Canonical URL needs administrator validation before updating.',
      currentValue: meta.canonicalUrl || '(empty)',
      proposedValue: expectedCanonical,
      autoFixEligible: false,
    });
  }

  // Structured data presence & validity
  const hasSchema = Array.isArray(meta.schemaJsonLd)
    ? meta.schemaJsonLd.length > 0
    : Object.keys(meta.schemaJsonLd || {}).length > 0;
  if (!hasSchema) {
    const generated = buildPageSchema(page, meta, settings, menuItems, baseUrl);
    if (allowAutoFix) {
      saveMetadataWithHistory(store, page.id, { schemaJsonLd: generated }, 'system', 'Generated missing validated Schema.org JSON-LD');
      autoFixesApplied += 1;
    } else {
      score -= 10;
      issuesFound += 1;
      recordIssue(store, {
        pageId: page.id,
        path: page.path,
        issueType: 'missing_schema',
        severity: 'warning',
        riskLevel: 'low',
        title: 'Missing structured data (JSON-LD)',
        description: 'Adding valid Schema.org markup helps search engines understand page entities.',
        currentValue: '(none)',
        proposedValue: 'Auto-generated Schema.org JSON-LD',
        autoFixEligible: true,
      });
    }
  }

  // Image ALT check (skip non-visual legal pages)
  if (!page.isLegal && !meta.imageAlt.trim()) {
    const autoAlt = `${page.name} at ${settings.cafeName}`;
    if (allowAutoFix) {
      saveMetadataWithHistory(store, page.id, { imageAlt: autoAlt }, 'system', 'Added descriptive fallback image ALT text');
      autoFixesApplied += 1;
    } else {
      score -= 6;
      issuesFound += 1;
      recordIssue(store, {
        pageId: page.id,
        path: page.path,
        issueType: 'missing_alt',
        severity: 'warning',
        riskLevel: 'low',
        title: 'Missing image ALT text',
        description: 'Add a concise description of the primary page visual.',
        currentValue: '(empty)',
        proposedValue: autoAlt,
        autoFixEligible: true,
      });
    }
  }

  // Legal page safety note
  if (page.isLegal && meta.updatedBy === 'ai') {
    score -= 10;
    issuesFound += 1;
    recordIssue(store, {
      pageId: page.id,
      path: page.path,
      issueType: 'legal_page_review',
      severity: 'info',
      riskLevel: 'high',
      title: 'Review legal page metadata',
      description: 'Legal pages must not alter legal meaning during SEO updates.',
      currentValue: meta.seoTitle,
      proposedValue: `${page.name} | ${settings.cafeName}`,
      autoFixEligible: false,
    });
  }

  page.healthScore = Math.max(0, Math.min(100, score));
  page.lastAuditedAt = now;
  return { score: page.healthScore, issuesFound, autoFixesApplied };
}

export async function runWebsiteAudit(
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string,
  cadence: JobCadence = 'manual',
  actor: 'system' | 'admin' = 'admin'
): Promise<SeoAutomationJob> {
  const startedAt = new Date().toISOString();
  return withSeoMutation((store) => {
    const { addedPages } = syncWebsitePagesIntoStore(store, menuItems, settings, baseUrl);
    const titleCounts = new Map<string, number>();
    const descCounts = new Map<string, number>();
    for (const meta of store.seo_metadata) {
      const page = store.seo_pages.find((p) => p.id === meta.pageId);
      if (!page || !page.indexable) continue;
      const t = meta.seoTitle.trim().toLowerCase();
      const d = meta.metaDescription.trim().toLowerCase();
      if (t) titleCounts.set(t, (titleCounts.get(t) ?? 0) + 1);
      if (d) descCounts.set(d, (descCounts.get(d) ?? 0) + 1);
    }

    let issuesFound = 0;
    let autoFixesApplied = 0;
    let scoreSum = 0;
    let indexableCount = 0;

    for (const page of store.seo_pages) {
      const res = runDeterministicPageAudit(store, page, settings, menuItems, baseUrl, titleCounts, descCounts);
      issuesFound += res.issuesFound;
      autoFixesApplied += res.autoFixesApplied;
      if (page.indexable) {
        scoreSum += res.score;
        indexableCount += 1;
      }
    }

    // Validate internal links against known paths & blog slugs
    const validRoutes = new Set([
      '/',
      '/menu',
      '/compare',
      '/reserve',
      '/story',
      '/contact',
      '/contact#workspace',
      '/blog',
      '/privacy',
      '/terms',
      ...store.seo_pages.map((p) => p.path),
      ...store.blog_posts.map((b) => `/blog/${b.slug}`),
    ]);

    for (const link of store.seo_internal_links) {
      const targetOk =
        isSafeInternalPath(link.targetPath) &&
        (validRoutes.has(link.targetPath) || link.targetPath.startsWith('/menu?'));
      link.isValid = targetOk;
      if (!targetOk) {
        issuesFound += 1;
        recordIssue(store, {
          pageId: null,
          path: link.sourcePath,
          issueType: 'broken_internal_link',
          severity: 'critical',
          riskLevel: 'medium',
          title: 'Broken internal link detected',
          description: `Internal link from ${link.sourcePath} points to an unrecognized path (${link.targetPath}).`,
          currentValue: link.targetPath,
          proposedValue: '/menu',
          autoFixEligible: false,
        });
      }
    }

    const cannibalizedCount = detectKeywordCannibalization(store);
    const avgScore = indexableCount > 0 ? Math.round(scoreSum / indexableCount) : 100;
    const today = new Date().toISOString().slice(0, 10);

    const existingPerf = store.seo_performance.find(
      (p) => p.date === today && p.source === 'internal_audit' && !p.pagePath
    );
    if (existingPerf) {
      existingPerf.internalChecklistScore = avgScore;
    } else {
      store.seo_performance.push({
        id: makeId('perf'),
        date: today,
        source: 'internal_audit',
        pagePath: null,
        internalChecklistScore: avgScore,
        clicks: null,
        impressions: null,
        ctr: null,
        avgPosition: null,
        organicSessions: null,
        createdAt: new Date().toISOString(),
      });
      if (store.seo_performance.length > 90) {
        store.seo_performance = store.seo_performance.slice(-90);
      }
    }

    const finishedAt = new Date().toISOString();
    if (cadence === 'daily') store.settings.lastDailyRunAt = finishedAt;
    if (cadence === 'weekly') store.settings.lastWeeklyRunAt = finishedAt;
    if (cadence === 'monthly') store.settings.lastMonthlyRunAt = finishedAt;

    const summary = `Audited ${store.seo_pages.length} pages (${addedPages} new). Average checklist score: ${avgScore}/100. Found ${issuesFound} issue(s), applied ${autoFixesApplied} safe auto-fix(es), detected ${cannibalizedCount} cannibalized keyword(s).`;

    const job: SeoAutomationJob = {
      id: makeId('job'),
      cadence,
      jobName:
        cadence === 'daily'
          ? 'Daily Technical SEO Check'
          : cadence === 'weekly'
            ? 'Weekly Content & Link Audit'
            : cadence === 'monthly'
              ? 'Monthly Full Website SEO Audit'
              : 'On-Demand Full Website Audit',
      status: 'completed',
      attempts: 1,
      maxRetries: 3,
      pagesChecked: store.seo_pages.length,
      issuesFound,
      autoFixesApplied,
      summary,
      errorMessage: null,
      startedAt,
      finishedAt,
    };
    store.seo_automation_jobs.unshift(job);
    if (store.seo_automation_jobs.length > 100) store.seo_automation_jobs.length = 100;

    appendAuditLog(store, {
      pageId: null,
      path: null,
      action: 'WEBSITE_AUDIT_COMPLETED',
      category: cadence === 'manual' ? 'audit' : 'scheduler',
      summary,
      actor,
    });

    return job;
  });
}

export async function optimizeSinglePageWithAi(
  pageId: string,
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): Promise<{ page: SeoPage; metadata: SeoMetadata; summary: string }> {
  const storeSnap = await ensureSeoStore();
  const page = storeSnap.seo_pages.find((p) => p.id === pageId);
  const currentMeta = storeSnap.seo_metadata.find((m) => m.pageId === pageId);
  if (!page || !currentMeta) {
    throw new Error('Page not found in SEO registry.');
  }
  if (page.isLegal) {
    throw new Error('Legal pages are protected from AI rewriting to preserve legal meaning.');
  }
  if (!page.indexable) {
    throw new Error('Private non-indexable pages are excluded from AI optimization.');
  }

  const ai = getGeminiClient();
  const city = extractCityLabel(settings.address);
  const otherPrimaryKeywords = storeSnap.seo_metadata
    .filter((m) => m.pageId !== pageId && m.primaryKeyword)
    .map((m) => m.primaryKeyword)
    .slice(0, 30);

  const relatedItem = page.relatedItemId
    ? menuItems.find((m) => m.id === page.relatedItemId)
    : undefined;

  const prompt = [
    `Optimize SEO metadata for a page on ${settings.cafeName} located at ${settings.address} (verified area: ${city}).`,
    `Page Name: ${page.name}`,
    `Page Path: ${page.path}`,
    `Page Type: ${page.pageType}`,
    `Current Title: ${currentMeta.seoTitle}`,
    `Current Meta Description: ${currentMeta.metaDescription}`,
    `Current H1: ${currentMeta.h1Heading}`,
    `Current Primary Keyword: ${currentMeta.primaryKeyword}`,
    relatedItem
      ? `Product Context: ${relatedItem.name} (${relatedItem.category}, ₹${relatedItem.price}) — ${relatedItem.description}`
      : `Cafe Info: Phone ${settings.phone}, Email ${settings.email}, Hours ${settings.weekdayHours}; ${settings.weekendHours}`,
    `Avoid duplicating these primary keywords already used by other pages: ${otherPrimaryKeywords.join(', ') || 'none'}`,
    `Rules: Title 50-60 chars natural & informative (no clickbait). Meta description 140-160 chars unique & natural. One clear H1, logical H2/H3 outline. Never fabricate reviews, ratings, search volumes, or claims. Use ${city} only where naturally relevant.`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction:
      'You are an autonomous technical and on-page SEO specialist for Cafe de Bella. Return clean, factual, well-written JSON only.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          seoTitle: { type: 'string' },
          metaDescription: { type: 'string' },
          h1Heading: { type: 'string' },
          h2Headings: { type: 'array', items: { type: 'string' } },
          h3Headings: { type: 'array', items: { type: 'string' } },
          primaryKeyword: { type: 'string' },
          secondaryKeywords: { type: 'array', items: { type: 'string' } },
          intent: {
            type: 'string',
            enum: ['Informational', 'Navigational', 'Commercial investigation', 'Transactional', 'Local SEO'],
          },
          imageAlt: { type: 'string' },
          summary: { type: 'string' },
        },
        required: [
          'seoTitle',
          'metaDescription',
          'h1Heading',
          'h2Headings',
          'primaryKeyword',
          'secondaryKeywords',
          'intent',
          'imageAlt',
          'summary',
        ],
      },
    },
  });

  const parsed = parseJsonFromInteraction(interaction.output_text) as {
    seoTitle: string;
    metaDescription: string;
    h1Heading: string;
    h2Headings: string[];
    h3Headings?: string[];
    primaryKeyword: string;
    secondaryKeywords: string[];
    intent: SeoIntent;
    imageAlt: string;
    summary: string;
  };

  return withSeoMutation((store) => {
    const livePage = store.seo_pages.find((p) => p.id === pageId);
    if (!livePage) throw new Error('Page disappeared during optimization.');

    const cleanTitle = truncateClean(parsed.seoTitle || currentMeta.seoTitle, 64);
    const cleanDesc = truncateClean(parsed.metaDescription || currentMeta.metaDescription, 160);
    const updatedSchema = buildPageSchema(
      livePage,
      { seoTitle: cleanTitle, metaDescription: cleanDesc, h1Heading: parsed.h1Heading },
      settings,
      menuItems,
      baseUrl
    );

    const saved = saveMetadataWithHistory(
      store,
      pageId,
      {
        seoTitle: cleanTitle,
        metaDescription: cleanDesc,
        h1Heading: parsed.h1Heading.trim().slice(0, 120),
        h2Headings: Array.isArray(parsed.h2Headings) ? parsed.h2Headings.slice(0, 6) : currentMeta.h2Headings,
        h3Headings: Array.isArray(parsed.h3Headings) ? parsed.h3Headings.slice(0, 6) : currentMeta.h3Headings,
        primaryKeyword: parsed.primaryKeyword.trim().toLowerCase().slice(0, 80),
        secondaryKeywords: Array.isArray(parsed.secondaryKeywords)
          ? parsed.secondaryKeywords.map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 6)
          : [],
        ogTitle: cleanTitle,
        ogDescription: cleanDesc,
        imageAlt: parsed.imageAlt.trim().slice(0, 180) || currentMeta.imageAlt,
        schemaJsonLd: updatedSchema,
      },
      'ai',
      parsed.summary || 'AI on-page SEO optimization'
    );

    if (!saved) throw new Error('Failed to save updated SEO metadata.');

    registerKeywordInStore(store, saved.primaryKeyword, parsed.intent || 'Informational', 'primary', pageId, livePage.path, 'ai_research');
    for (const sec of saved.secondaryKeywords) {
      registerKeywordInStore(store, sec, parsed.intent || 'Informational', 'secondary', pageId, livePage.path, 'ai_research');
    }
    detectKeywordCannibalization(store);

    livePage.healthScore = 96;
    livePage.lastAuditedAt = new Date().toISOString();
    livePage.updatedAt = livePage.lastAuditedAt;

    appendAuditLog(store, {
      pageId,
      path: livePage.path,
      action: 'AI_PAGE_OPTIMIZED',
      category: 'metadata',
      summary: `${livePage.path}: ${parsed.summary}`,
      actor: 'ai',
    });

    return { page: livePage, metadata: saved, summary: parsed.summary };
  });
}

function pickVerifiedBlogImage(_menuItems: MenuItem[], topic: string): BlogImageMeta {
  const lower = topic.toLowerCase();
  const pick =
    (/matcha|chai|tea|botanical|hojicha/.test(lower)
      ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Matcha & Chai')
      : /pastr|croissant|bake|dessert|cake|tart|danish|bread|snack/.test(lower)
        ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Artisan Bakery')
        : /cold|iced|summer|brew|jaggery/.test(lower)
          ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Iced Coffee Lounge')
          : /pour|v60|filter|single.?origin|hand.?brew/.test(lower)
            ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Pour Over Ritual')
            : /cortado|cappuccino|latte|espresso|milk/.test(lower)
              ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Espresso Ratios')
              : /roast|bean|origin|cupping|aroma/.test(lower)
                ? EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Roasting & Cupping')
                : EDITORIAL_BLOG_IMAGES.find((img) => img.label === 'Cafe Interior')) ||
    EDITORIAL_BLOG_IMAGES[0];

  const ext = pick.url.endsWith('.webp') ? 'webp' : pick.url.endsWith('.png') ? 'png' : 'jpeg';
  const filename = `${cleanSlug(topic)}.${ext}`;
  return {
    url: pick.url,
    alt: pick.alt,
    filename,
    width: 1200,
    height: 675,
    format: ext,
    lazyLoad: true,
  };
}

function attachInlineEditorialImages(
  sections: StructuredBlogSection[],
  topic: string,
  coverUrl: string
): StructuredBlogSection[] {
  if (sections.length === 0) return sections;
  const lower = topic.toLowerCase();
  const candidates = EDITORIAL_BLOG_IMAGES.filter((img) => img.url !== coverUrl);
  // Prioritize contextual editorial shots first
  const preferredOrder = [
    /roast|bean|coffee|espresso|brew|cup/.test(lower) ? 'Roasting & Cupping' : 'Cafe Interior',
    /pastr|bak|dessert|food/.test(lower) ? 'Artisan Bakery' : 'Pour Over Ritual',
    /matcha|chai|tea/.test(lower) ? 'Matcha & Chai' : 'Iced Coffee Lounge',
    'Cafe Interior',
    'Espresso Ratios',
  ];
  const ordered: BlogInlineImage[] = [];
  for (const label of preferredOrder) {
    const found = candidates.find((c) => c.label === label);
    if (found && !ordered.some((o) => o.url === found.url)) {
      ordered.push({
        url: found.url,
        alt: found.alt,
        caption: found.alt,
        width: 1200,
        height: 675,
      });
    }
  }
  for (const c of candidates) {
    if (!ordered.some((o) => o.url === c.url)) {
      ordered.push({
        url: c.url,
        alt: c.alt,
        caption: c.alt,
        width: 1200,
        height: 675,
      });
    }
  }

  return sections.map((sec, idx) => {
    if (sec.image?.url) return sec;
    if (sections.length === 1) {
      return { ...sec, image: ordered[0] };
    }
    if (sections.length === 2 && idx === 0) {
      return { ...sec, image: ordered[0] };
    }
    if (sections.length >= 3 && idx === 1) {
      return { ...sec, image: ordered[0] };
    }
    if (sections.length >= 4 && idx === sections.length - 1) {
      return { ...sec, image: ordered[1] };
    }
    return sec;
  });
}

function buildBlogQualityChecks(
  blog: Pick<
    BlogPost,
    'title' | 'seoTitle' | 'metaDescription' | 'h1Heading' | 'sections' | 'primaryKeyword' | 'internalLinks' | 'image'
  >,
  validRoutes: Set<string>,
  existingDescriptions: Set<string>
): BlogQualityChecks {
  const issues: string[] = [];
  const allText = [
    blog.h1Heading,
    ...blog.sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]),
  ].join(' ');
  const wordCount = allText.split(/\s+/).filter(Boolean).length;
  const readabilityScore = estimateReadabilityScore(allText);
  const density = computeKeywordDensity(allText, blog.primaryKeyword);

  const singleH1Valid = blog.h1Heading.trim().length > 5 && blog.sections.every((s) => s.level === 2 || s.level === 3);
  const titleLengthOk = blog.seoTitle.length >= 35 && blog.seoTitle.length <= 68;
  const metaLengthOk = blog.metaDescription.length >= 110 && blog.metaDescription.length <= 165;
  const duplicateMeta = existingDescriptions.has(blog.metaDescription.trim().toLowerCase());
  const internalLinksValid =
    blog.internalLinks.length >= 2 &&
    blog.internalLinks.every((l) => isSafeInternalPath(l.href) && (validRoutes.has(l.href) || l.href.startsWith('/menu?')));
  const imageAltPresent = blog.image.alt.trim().length >= 12;
  const keywordStuffingFree = density <= 3.5;

  if (wordCount < 400) issues.push(`Content length (${wordCount} words) is below the 400-word SEO target.`);
  if (!singleH1Valid) issues.push('Heading hierarchy must use one H1 followed by H2/H3 sections.');
  if (!titleLengthOk) issues.push(`SEO title length (${blog.seoTitle.length}) is outside 35–68 characters.`);
  if (!metaLengthOk) issues.push(`Meta description length (${blog.metaDescription.length}) is outside 110–165 characters.`);
  if (duplicateMeta) issues.push('Meta description duplicates an existing published page.');
  if (!internalLinksValid) issues.push('At least 2 verified internal links are required.');
  if (!imageAltPresent) issues.push('Descriptive image ALT text is missing or too short.');
  if (!keywordStuffingFree) issues.push(`Primary keyword density (${density.toFixed(1)}%) appears repetitive.`);

  return {
    passed: issues.length === 0 && readabilityScore >= 45,
    readabilityScore,
    singleH1Valid,
    titleLengthOk,
    metaLengthOk,
    internalLinksValid,
    imageAltPresent,
    keywordStuffingFree,
    originalityNote: 'Generated originally for Cafe de Bella; verified against existing slugs and meta descriptions.',
    issues,
  };
}

export async function generateAndOptimizeBlog(
  input: {
    topic?: string;
    category?: string;
    authorName?: string;
    publishImmediately?: boolean;
  },
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): Promise<{ blog: BlogPost; job: SeoAutomationJob }> {
  const startedAt = new Date().toISOString();
  const ai = getGeminiClient();
  const storeSnap = await ensureSeoStore();
  const city = extractCityLabel(settings.address);

  const usedTopics = new Set(storeSnap.blog_posts.map((b) => b.title.toLowerCase()));
  const topic =
    input.topic?.trim() ||
    DEFAULT_BLOG_TOPICS.find((t) => !usedTopics.has(t.toLowerCase())) ||
    'Specialty coffee brewing tips and cafe culture in New Delhi';
  const category = input.category?.trim() || 'Coffee Guides';
  const authorName = input.authorName?.trim() || 'Hitesh Kumar';

  const menuContext = menuItems
    .slice(0, 10)
    .map((m) => `${m.name} (₹${m.price}, ${m.category}, id=${m.id})`)
    .join('; ');
  const existingBlogsContext = storeSnap.blog_posts
    .filter((b) => b.status === 'published')
    .slice(0, 6)
    .map((b) => `"${b.title}" -> /blog/${b.slug}`)
    .join('; ');

  const prompt = [
    `Create an original, informative, engaging blog article for ${settings.cafeName} (${settings.address}).`,
    `Topic: ${topic}`,
    `Category: ${category}`,
    `Verified Menu Items you may reference/link truthfully: ${menuContext}`,
    `Verified Existing Blog Posts: ${existingBlogsContext || 'None yet'}`,
    `Verified Internal Routes allowed: /, /menu, /compare, /reserve, /story, /contact, /contact#workspace, /blog`,
    `Run the complete 10-step SEO optimization pipeline:`,
    `1. Write a rich, informative article of at least 420 to 600 words with clear practical value and zero fabricated facts, reviews, or rankings.`,
    `2. Research primaryKeyword, secondaryKeywords (3-5), longTailKeywords (3-4), semanticKeywords (4-6), relatedQueries (3-4), searchIntent, and localKeywords (only using verified ${city} when genuinely natural).`,
    `3. Create seoTitle (~50-60 chars, primary keyword naturally included, no clickbait).`,
    `4. Create unique metaDescription (~140-160 chars, primary keyword naturally included).`,
    `5. Create clean lowercase hyphenated slugSuggestion without stop words.`,
    `6. Provide one clear H1 heading and 4-5 structured sections using level 2 or 3 headings.`,
    `7. Avoid keyword stuffing and ensure smooth readable prose.`,
    `8. Suggest 3-4 contextual internalLinks using ONLY the verified routes above or /menu?item=<id> for listed menu items.`,
    `9. Write an accurate descriptive imageAlt (12-20 words, no stuffing).`,
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction:
      'You are an autonomous SEO specialist and editorial coffee writer for Cafe de Bella in Rajouri Garden, New Delhi. Return strict structured JSON only. Never invent search volume, CPC, rankings, customer reviews, or ratings.',
    input: prompt,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          seoTitle: { type: 'string' },
          metaDescription: { type: 'string' },
          excerpt: { type: 'string' },
          slugSuggestion: { type: 'string' },
          topicTag: { type: 'string' },
          h1Heading: { type: 'string' },
          primaryKeyword: { type: 'string' },
          secondaryKeywords: { type: 'array', items: { type: 'string' } },
          longTailKeywords: { type: 'array', items: { type: 'string' } },
          semanticKeywords: { type: 'array', items: { type: 'string' } },
          relatedQueries: { type: 'array', items: { type: 'string' } },
          searchIntent: {
            type: 'string',
            enum: ['Informational', 'Navigational', 'Commercial investigation', 'Transactional', 'Local SEO'],
          },
          localKeywords: { type: 'array', items: { type: 'string' } },
          imageAlt: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                level: { type: 'integer', enum: [2, 3] },
                paragraphs: { type: 'array', items: { type: 'string' } },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['heading', 'level', 'paragraphs'],
            },
          },
          internalLinks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                anchor: { type: 'string' },
                href: { type: 'string' },
                targetType: { type: 'string', enum: ['page', 'menu', 'product', 'blog'] },
              },
              required: ['anchor', 'href', 'targetType'],
            },
          },
        },
        required: [
          'title',
          'seoTitle',
          'metaDescription',
          'excerpt',
          'slugSuggestion',
          'h1Heading',
          'primaryKeyword',
          'secondaryKeywords',
          'longTailKeywords',
          'semanticKeywords',
          'searchIntent',
          'sections',
          'internalLinks',
          'imageAlt',
        ],
      },
    },
  });

  const data = parseJsonFromInteraction(interaction.output_text) as {
    title: string;
    seoTitle: string;
    metaDescription: string;
    excerpt: string;
    slugSuggestion: string;
    topicTag?: string;
    h1Heading: string;
    primaryKeyword: string;
    secondaryKeywords: string[];
    longTailKeywords: string[];
    semanticKeywords: string[];
    relatedQueries?: string[];
    searchIntent: SeoIntent;
    localKeywords?: string[];
    imageAlt: string;
    sections: StructuredBlogSection[];
    internalLinks: StructuredBlogLink[];
  };

  return withSeoMutation((store) => {
    const now = new Date().toISOString();
    const baseSlug = cleanSlug(data.slugSuggestion || data.title);
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (store.blog_posts.some((b) => b.slug === uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${suffix++}`;
    }

    const validRoutes = new Set([
      '/',
      '/menu',
      '/compare',
      '/reserve',
      '/story',
      '/contact',
      '/contact#workspace',
      '/blog',
      '/privacy',
      '/terms',
      ...store.blog_posts.map((b) => `/blog/${b.slug}`),
      ...menuItems.map((m) => `/menu?item=${encodeURIComponent(m.id)}`),
    ]);

    const verifiedLinks: StructuredBlogLink[] = (data.internalLinks || [])
      .filter((l) => l && typeof l.href === 'string' && isSafeInternalPath(l.href) && validRoutes.has(l.href))
      .slice(0, 6);

    // Guarantee at least 2 verified contextual links
    if (!verifiedLinks.some((l) => l.href === '/menu')) {
      verifiedLinks.push({ anchor: 'Explore the Cafe de Bella menu', href: '/menu', targetType: 'menu' });
    }
    if (!verifiedLinks.some((l) => l.href === '/reserve')) {
      verifiedLinks.push({ anchor: 'Reserve a table at Rajouri Garden', href: '/reserve', targetType: 'page' });
    }

    const safeSections: StructuredBlogSection[] = (data.sections || []).map((sec, idx) => ({
      heading: String(sec.heading || `Section ${idx + 1}`).trim(),
      level: sec.level === 3 ? 3 : 2,
      paragraphs: Array.isArray(sec.paragraphs)
        ? sec.paragraphs.map((p) => String(p).trim()).filter(Boolean)
        : [],
      bullets: Array.isArray(sec.bullets)
        ? sec.bullets.map((b) => String(b).trim()).filter(Boolean)
        : undefined,
      links: idx === 0 ? verifiedLinks.slice(0, 2) : undefined,
    }));

    const fullText = [
      data.h1Heading,
      ...safeSections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]),
    ].join(' ');
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;
    const readingTimeMinutes = Math.max(2, Math.round(wordCount / 200));

    const imageMeta = pickVerifiedBlogImage(menuItems, `${topic} ${data.primaryKeyword}`);
    if (data.imageAlt && data.imageAlt.trim().length >= 10) {
      imageMeta.alt = truncateClean(data.imageAlt, 160);
    }

    const illustratedSections = attachInlineEditorialImages(
      safeSections,
      `${topic} ${data.primaryKeyword}`,
      imageMeta.url
    );
    safeSections.splice(0, safeSections.length, ...illustratedSections);

    const existingDescriptions = new Set(
      store.seo_metadata
        .filter((m) => m.path !== `/blog/${uniqueSlug}`)
        .map((m) => m.metaDescription.trim().toLowerCase())
    );

    const seoTitle = truncateClean(data.seoTitle || data.title, 62);
    const metaDescription = truncateClean(data.metaDescription || data.excerpt, 158);

    const draftBlog: BlogPost = {
      id: makeId('blog'),
      slug: uniqueSlug,
      title: data.title.trim(),
      seoTitle,
      metaDescription,
      excerpt: truncateClean(data.excerpt || metaDescription, 220),
      category,
      topicTag: data.topicTag?.trim() || category,
      authorName,
      status: 'review_queue',
      h1Heading: data.h1Heading.trim() || data.title.trim(),
      sections: safeSections,
      primaryKeyword: data.primaryKeyword.trim().toLowerCase(),
      secondaryKeywords: (data.secondaryKeywords || []).map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 6),
      longTailKeywords: (data.longTailKeywords || []).map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 5),
      semanticKeywords: (data.semanticKeywords || []).map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 6),
      relatedQueries: (data.relatedQueries || []).map((k) => k.trim()).filter(Boolean).slice(0, 5),
      searchIntent: data.searchIntent || 'Informational',
      localKeywords: (data.localKeywords || []).map((k) => k.trim().toLowerCase()).filter(Boolean).slice(0, 4),
      internalLinks: verifiedLinks,
      image: imageMeta,
      schemaJsonLd: [],
      qualityChecks: {
        passed: false,
        readabilityScore: 0,
        singleH1Valid: true,
        titleLengthOk: true,
        metaLengthOk: true,
        internalLinksValid: true,
        imageAltPresent: true,
        keywordStuffingFree: true,
        originalityNote: '',
        issues: [],
      },
      readingTimeMinutes,
      wordCount,
      publishedAt: null,
      originalPublishedAt: null,
      lastModifiedAt: now,
      lastFreshnessCheckAt: now,
      freshnessNote: 'Freshly generated and checked by AI SEO pipeline.',
      createdAt: now,
      updatedAt: now,
    };

    draftBlog.qualityChecks = buildBlogQualityChecks(draftBlog, validRoutes, existingDescriptions);

    const shouldPublish =
      (input.publishImmediately !== false && store.settings.autoPublishEnabled) &&
      draftBlog.qualityChecks.passed &&
      draftBlog.qualityChecks.readabilityScore >= store.settings.autoPublishMinReadability;

    if (shouldPublish) {
      draftBlog.status = 'published';
      draftBlog.publishedAt = now;
      draftBlog.originalPublishedAt = now;
    } else {
      draftBlog.status = 'review_queue';
    }

    draftBlog.schemaJsonLd = buildBlogJsonLd(draftBlog, settings, baseUrl);
    store.blog_posts.unshift(draftBlog);

    // Sync blog post into seo_pages + seo_metadata + keywords + internal links
    const blogPath = `/blog/${draftBlog.slug}`;
    const pageId = `page_blog_${draftBlog.id}`;
    store.seo_pages.push({
      id: pageId,
      path: blogPath,
      name: `Blog: ${draftBlog.title}`,
      pageType: 'blog_post',
      indexable: draftBlog.status === 'published',
      isLegal: false,
      lastAuditedAt: now,
      healthScore: draftBlog.qualityChecks.passed ? 96 : 74,
      contentHash: sha256Short(draftBlog.title + draftBlog.metaDescription),
      createdAt: now,
      updatedAt: now,
    });

    store.seo_metadata.push({
      id: makeId('meta'),
      pageId,
      path: blogPath,
      seoTitle: draftBlog.seoTitle,
      metaDescription: draftBlog.metaDescription,
      h1Heading: draftBlog.h1Heading,
      h2Headings: draftBlog.sections.filter((s) => s.level === 2).map((s) => s.heading),
      h3Headings: draftBlog.sections.filter((s) => s.level === 3).map((s) => s.heading),
      primaryKeyword: draftBlog.primaryKeyword,
      secondaryKeywords: draftBlog.secondaryKeywords,
      canonicalUrl: `${baseUrl}${blogPath}`,
      robotsDirective: draftBlog.status === 'published' ? 'index,follow' : 'noindex,nofollow',
      ogTitle: draftBlog.seoTitle,
      ogDescription: draftBlog.metaDescription,
      ogType: 'article',
      imageAlt: draftBlog.image.alt,
      schemaJsonLd: draftBlog.schemaJsonLd,
      version: 1,
      updatedBy: 'ai',
      updatedAt: now,
    });

    registerKeywordInStore(store, draftBlog.primaryKeyword, draftBlog.searchIntent, 'primary', pageId, blogPath, 'ai_research');
    for (const kw of draftBlog.secondaryKeywords) {
      registerKeywordInStore(store, kw, draftBlog.searchIntent, 'secondary', pageId, blogPath, 'ai_research');
    }
    for (const kw of draftBlog.longTailKeywords) {
      registerKeywordInStore(store, kw, 'Informational', 'long_tail', pageId, blogPath, 'ai_research');
    }
    for (const kw of draftBlog.semanticKeywords) {
      registerKeywordInStore(store, kw, 'Informational', 'semantic', pageId, blogPath, 'ai_research');
    }
    for (const kw of draftBlog.localKeywords) {
      registerKeywordInStore(store, kw, 'Local SEO', 'local', pageId, blogPath, 'ai_research');
    }

    for (const link of draftBlog.internalLinks) {
      store.seo_internal_links.unshift({
        id: makeId('link'),
        sourcePath: blogPath,
        sourceTitle: draftBlog.title,
        targetPath: link.href,
        targetTitle: link.anchor,
        anchorText: link.anchor,
        contextType:
          link.targetType === 'blog'
            ? 'blog_to_blog'
            : link.targetType === 'product'
              ? 'blog_to_product'
              : 'blog_to_page',
        isValid: true,
        createdAt: now,
      });
    }

    detectKeywordCannibalization(store);
    store.settings.lastAutoBlogAt = now;

    const job: SeoAutomationJob = {
      id: makeId('job'),
      cadence: 'blog_pipeline',
      jobName: `AI Blog SEO Pipeline: ${truncateClean(draftBlog.title, 48)}`,
      status: 'completed',
      attempts: 1,
      maxRetries: 3,
      pagesChecked: 1,
      issuesFound: draftBlog.qualityChecks.issues.length,
      autoFixesApplied: draftBlog.internalLinks.length + 3,
      summary: `Generated "${draftBlog.title}" (${draftBlog.wordCount} words, readability ${draftBlog.qualityChecks.readabilityScore}). Status: ${draftBlog.status === 'published' ? 'Auto-published' : 'Sent to Review Queue'}.`,
      errorMessage: null,
      startedAt,
      finishedAt: now,
    };
    store.seo_automation_jobs.unshift(job);

    appendAuditLog(store, {
      pageId,
      path: blogPath,
      action: draftBlog.status === 'published' ? 'BLOG_AUTO_PUBLISHED' : 'BLOG_QUEUED_REVIEW',
      category: 'blog_pipeline',
      summary: job.summary,
      actor: 'ai',
    });

    return { blog: draftBlog, job };
  });
}

export async function reoptimizeExistingBlog(
  blogId: string,
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): Promise<BlogPost> {
  return withSeoMutation((store) => {
    const blog = store.blog_posts.find((b) => b.id === blogId);
    if (!blog) throw new Error('Blog post not found.');
    const now = new Date().toISOString();

    const validRoutes = new Set([
      '/',
      '/menu',
      '/compare',
      '/reserve',
      '/story',
      '/contact',
      '/contact#workspace',
      '/blog',
      '/privacy',
      '/terms',
      ...store.blog_posts.map((b) => `/blog/${b.slug}`),
      ...menuItems.map((m) => `/menu?item=${encodeURIComponent(m.id)}`),
    ]);
    const existingDescriptions = new Set(
      store.seo_metadata
        .filter((m) => m.path !== `/blog/${blog.slug}`)
        .map((m) => m.metaDescription.trim().toLowerCase())
    );

    blog.seoTitle = truncateClean(blog.seoTitle || blog.title, 62);
    blog.metaDescription = truncateClean(blog.metaDescription || blog.excerpt, 158);
    blog.internalLinks = blog.internalLinks.filter((l) => isSafeInternalPath(l.href) && validRoutes.has(l.href));
    if (!blog.internalLinks.some((l) => l.href === '/menu')) {
      blog.internalLinks.push({ anchor: 'Browse the Cafe de Bella menu', href: '/menu', targetType: 'menu' });
    }
    if (!blog.internalLinks.some((l) => l.href === '/reserve')) {
      blog.internalLinks.push({ anchor: 'Reserve a table', href: '/reserve', targetType: 'page' });
    }

    blog.qualityChecks = buildBlogQualityChecks(blog, validRoutes, existingDescriptions);
    blog.schemaJsonLd = buildBlogJsonLd(blog, settings, baseUrl);
    // Preserve originalPublishedAt! Record actual modification date.
    blog.lastModifiedAt = now;
    blog.lastFreshnessCheckAt = now;
    blog.freshnessNote = blog.qualityChecks.passed
      ? 'Passed SEO & freshness verification.'
      : `Needs attention: ${blog.qualityChecks.issues.join(' ')}`;
    blog.updatedAt = now;

    const pageId = `page_blog_${blog.id}`;
    const meta = store.seo_metadata.find((m) => m.pageId === pageId);
    if (meta) {
      saveMetadataWithHistory(
        store,
        pageId,
        {
          seoTitle: blog.seoTitle,
          metaDescription: blog.metaDescription,
          schemaJsonLd: blog.schemaJsonLd,
        },
        'system',
        'Re-optimized blog metadata, links, and schema'
      );
    }

    appendAuditLog(store, {
      pageId,
      path: `/blog/${blog.slug}`,
      action: 'BLOG_REOPTIMIZED',
      category: 'blog_pipeline',
      summary: `Re-verified SEO checks for "${blog.title}" (original publish date preserved).`,
      actor: 'system',
    });

    return blog;
  });
}

export function buildLocalSeoSnapshot(settings: CafeSiteSettings): LocalSeoSnapshot {
  const city = extractCityLabel(settings.address);
  const checks = [
    {
      field: 'name',
      label: 'Business Name',
      value: settings.cafeName,
      consistent: settings.cafeName.trim().length >= 3,
      note: 'Matches website header, footer, and CafeOrCoffeeShop Schema.',
    },
    {
      field: 'address',
      label: 'Verified Address',
      value: settings.address,
      consistent: /rajouri garden/i.test(settings.address) && /110027/.test(settings.address),
      note: 'Synced with Contact page and JSON-LD PostalAddress.',
    },
    {
      field: 'phone',
      label: 'Phone Number',
      value: settings.phone,
      consistent: /\+?\d[\d\s-]{8,}/.test(settings.phone),
      note: 'Displayed consistently on Contact page and structured data.',
    },
    {
      field: 'email',
      label: 'Contact Email',
      value: settings.email,
      consistent: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(settings.email),
      note: 'Verified cafe inquiry email.',
    },
    {
      field: 'hours',
      label: 'Opening Hours',
      value: `${settings.weekdayHours} · ${settings.weekendHours}`,
      consistent: Boolean(settings.weekdayHours.trim() && settings.weekendHours.trim()),
      note: 'Aligned across Contact, Reserve, and LocalBusiness schema.',
    },
  ];
  const passed = checks.filter((c) => c.consistent).length;
  return {
    businessName: settings.cafeName,
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
    weekdayHours: settings.weekdayHours,
    weekendHours: settings.weekendHours,
    consistencyScore: Math.round((passed / checks.length) * 100),
    checks,
    verifiedKeywords: [
      `coffee shop in ${city}`,
      `best coffee in ${city}`,
      `work-friendly cafe in ${city}`,
      `cafe for friends and couples in ${city}`,
      `cafe near Rajouri Garden`,
    ],
  };
}

export function buildImageInventory(store: SeoStoreData, menuItems: MenuItem[]): ImageInventoryItem[] {
  const inventory: ImageInventoryItem[] = [
    {
      id: 'brand_logo',
      sourceType: 'brand',
      sourceTitle: 'Cafe de Bella Brand Logo',
      sourcePath: '/',
      imageUrl: '/assets/aistudio/cafe_logo_da01adeb.png',
      altText: 'Cafe de Bella brand logo',
      altQuality: 'good',
      format: 'png',
      lazyLoad: false,
      recommendedFilename: 'cafe-de-bella-logo.png',
    },
    {
      id: 'brand_hero',
      sourceType: 'brand',
      sourceTitle: 'Homepage Hero Interior',
      sourcePath: '/',
      imageUrl: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
      altText:
        store.seo_metadata.find((m) => m.path === '/')?.imageAlt ||
        'Warm sunlit interior seating at Cafe de Bella',
      altQuality: 'good',
      format: 'jpeg',
      lazyLoad: false,
      recommendedFilename: 'cafe-de-bella-rajouri-garden-interior.webp',
    },
  ];

  for (const item of menuItems) {
    if (!item.imageUrl) continue;
    const meta = store.seo_metadata.find((m) => m.pageId === `page_prod_${item.id}`);
    const altText = meta?.imageAlt || `${item.name} — ${item.tagline}`;
    const ext = item.imageUrl.toLowerCase().endsWith('.webp')
      ? 'webp'
      : item.imageUrl.toLowerCase().endsWith('.png')
        ? 'png'
        : 'jpeg';
    inventory.push({
      id: `menu_${item.id}`,
      sourceType: 'menu',
      sourceTitle: item.name,
      sourcePath: `/menu?item=${encodeURIComponent(item.id)}`,
      imageUrl: item.imageUrl,
      altText,
      altQuality: altText.trim().length >= 12 ? 'good' : altText.trim() ? 'needs_review' : 'missing',
      format: ext,
      lazyLoad: true,
      recommendedFilename: `${cleanSlug(item.name)}.webp`,
    });
  }

  for (const blog of store.blog_posts) {
    inventory.push({
      id: `blog_${blog.id}`,
      sourceType: 'blog',
      sourceTitle: blog.title,
      sourcePath: `/blog/${blog.slug}`,
      imageUrl: blog.image.url,
      altText: blog.image.alt,
      altQuality:
        blog.image.alt.trim().length >= 12 ? 'good' : blog.image.alt.trim() ? 'needs_review' : 'missing',
      format: blog.image.format,
      lazyLoad: blog.image.lazyLoad,
      recommendedFilename: blog.image.filename,
    });
  }

  return inventory;
}

export async function getExternalProviderStatus(): Promise<ExternalProviderStatus> {
  const gscSite = process.env.GOOGLE_SEARCH_CONSOLE_SITE_URL?.trim() ?? '';
  const gscToken = process.env.GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN?.trim() ?? '';
  const ga4Prop = process.env.GA4_PROPERTY_ID?.trim() ?? '';
  const ga4Token = process.env.GA4_ACCESS_TOKEN?.trim() ?? '';
  const geminiConfigured = hasConfiguredGeminiKey();

  const searchConsoleConnected = Boolean(gscSite && gscToken);
  const ga4Connected = Boolean(ga4Prop && ga4Token);

  let searchConsoleMessage =
    'Not connected — add GOOGLE_SEARCH_CONSOLE_SITE_URL and GOOGLE_SEARCH_CONSOLE_ACCESS_TOKEN on the server to pull live clicks, impressions, CTR, and rankings.';
  let ga4Message =
    'Not connected — add GA4_PROPERTY_ID and GA4_ACCESS_TOKEN on the server to pull organic traffic metrics.';
  const geminiMessage = geminiConfigured
    ? 'Connected server-side via GEMINI_API_KEY.'
    : 'Not configured — add GEMINI_API_KEY in Settings > Secrets (or Hostinger env vars) for AI blog writing and AI keyword optimization. Deterministic technical audits remain active.';

  const liveMetrics: ExternalProviderStatus['liveMetrics'] = [];

  if (searchConsoleConnected) {
    try {
      const end = new Date();
      const start = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);
      const fmt = (d: Date) => d.toISOString().slice(0, 10);
      const url = `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(
        gscSite
      )}/searchAnalytics/query`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gscToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startDate: fmt(start),
          endDate: fmt(end),
          dimensions: ['date'],
        }),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          rows?: { keys: string[]; clicks: number; impressions: number; ctr: number; position: number }[];
        };
        for (const row of json.rows ?? []) {
          liveMetrics.push({
            date: row.keys[0],
            clicks: row.clicks,
            impressions: row.impressions,
            ctr: row.ctr,
            avgPosition: row.position,
            organicSessions: null,
          });
        }
        searchConsoleMessage = `Connected to ${gscSite} (${liveMetrics.length} days loaded).`;
      } else {
        searchConsoleMessage = `Search Console credentials returned HTTP ${resp.status}. Refresh token on server.`;
      }
    } catch {
      searchConsoleMessage = 'Unable to reach Google Search Console API from server.';
    }
  }

  if (ga4Connected) {
    ga4Message = `GA4 Property ${ga4Prop} configured on server.`;
  }

  return {
    searchConsoleConnected,
    ga4Connected,
    geminiConfigured,
    searchConsoleMessage,
    ga4Message,
    geminiMessage,
    liveMetrics,
  };
}

export async function buildSeoDashboardPayload(
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): Promise<SeoDashboardPayload> {
  await withSeoMutation((store) => {
    syncWebsitePagesIntoStore(store, menuItems, settings, baseUrl);
  });
  const store = await ensureSeoStore();
  const providers = await getExternalProviderStatus();
  const localSeo = buildLocalSeoSnapshot(settings);
  const imageInventory = buildImageInventory(store, menuItems);

  const indexablePages = store.seo_pages.filter((p) => p.indexable);
  const avgHealth =
    indexablePages.length > 0
      ? Math.round(indexablePages.reduce((sum, p) => sum + p.healthScore, 0) / indexablePages.length)
      : 100;

  return {
    summary: {
      overallHealthScore: avgHealth,
      scoreMethodologyNote:
        'Internal deterministic checklist score across titles, meta descriptions, H1 structure, canonicals, Schema.org markup, ALT attributes, and internal links. Not a Google ranking guarantee.',
      totalPages: store.seo_pages.length,
      indexablePages: indexablePages.length,
      noindexPages: store.seo_pages.length - indexablePages.length,
      publishedBlogs: store.blog_posts.filter((b) => b.status === 'published').length,
      reviewQueueBlogs: store.blog_posts.filter((b) => b.status === 'review_queue').length,
      totalKeywords: store.seo_keywords.length,
      cannibalizedKeywords: store.seo_keywords.filter((k) => k.isCannibalized).length,
      openIssues: store.seo_issues.filter((i) => i.status === 'open').length,
      highRiskPending: store.seo_issues.filter((i) => i.status === 'open' && i.riskLevel === 'high').length,
      autoFixedCount: store.seo_issues.filter((i) => i.status === 'auto_fixed').length + store.seo_audit_logs.filter((l) => l.category === 'auto_fix').length,
      internalLinksCount: store.seo_internal_links.length,
      imagesMissingAlt: imageInventory.filter((img) => img.altQuality !== 'good').length,
    },
    pages: store.seo_pages,
    metadata: store.seo_metadata,
    keywords: store.seo_keywords,
    auditLogs: store.seo_audit_logs,
    issues: store.seo_issues,
    internalLinks: store.seo_internal_links,
    history: store.seo_optimization_history,
    jobs: store.seo_automation_jobs,
    performance: store.seo_performance,
    blogs: store.blog_posts,
    settings: store.settings,
    localSeo,
    imageInventory,
    providers,
  };
}

export async function buildRobotsTxt(requestOrigin?: string): Promise<string> {
  const baseUrl = resolveSiteBaseUrl(requestOrigin);
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /api/admin/',
    'Disallow: /api/seo/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`,
    '',
  ].join('\n');
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function buildSitemapXml(
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  requestOrigin?: string
): Promise<string> {
  const baseUrl = resolveSiteBaseUrl(requestOrigin);
  await withSeoMutation((store) => {
    syncWebsitePagesIntoStore(store, menuItems, settings, baseUrl);
  });
  const store = await ensureSeoStore();

  const entries: { loc: string; lastmod: string; priority: string; changefreq: string }[] = [];

  for (const page of store.seo_pages) {
    if (!page.indexable) continue;
    // Skip hash-fragment URLs in XML sitemap (canonical URLs should not contain #)
    if (page.path.includes('#')) continue;
    const priority =
      page.pageType === 'homepage'
        ? '1.0'
        : page.pageType === 'menu' || page.pageType === 'reservation' || page.pageType === 'blog_index'
          ? '0.9'
          : page.pageType === 'blog_post'
            ? '0.8'
            : page.pageType === 'legal'
              ? '0.3'
              : '0.7';
    entries.push({
      loc: `${baseUrl}${page.path}`,
      lastmod: (page.updatedAt || new Date().toISOString()).slice(0, 10),
      priority,
      changefreq: page.pageType === 'blog_post' || page.pageType === 'blog_index' ? 'weekly' : 'monthly',
    });
  }

  // Deduplicate exact locations
  const unique = new Map<string, (typeof entries)[number]>();
  for (const e of entries) {
    if (!unique.has(e.loc)) unique.set(e.loc, e);
  }

  const body = Array.from(unique.values())
    .map(
      (e) =>
        `  <url>\n    <loc>${escapeXml(e.loc)}</loc>\n    <lastmod>${e.lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority}</priority>\n  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

let schedulerStarted = false;

export function startSeoScheduler(
  getContext: () => Promise<{ menuItems: MenuItem[]; settings: CafeSiteSettings }>
): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  // Check scheduled jobs hourly (lightweight in-process check, skips unchanged cadence windows)
  const interval = setInterval(async () => {
    try {
      const store = await ensureSeoStore();
      const { menuItems, settings } = await getContext();
      const baseUrl = resolveSiteBaseUrl();
      const nowMs = Date.now();

      const due = (iso: string | null, hours: number) =>
        !iso || nowMs - new Date(iso).getTime() >= hours * 60 * 60 * 1000;

      if (store.settings.dailyAuditEnabled && due(store.settings.lastDailyRunAt, 24)) {
        await runWebsiteAudit(menuItems, settings, baseUrl, 'daily', 'system');
      } else if (store.settings.weeklyAuditEnabled && due(store.settings.lastWeeklyRunAt, 24 * 7)) {
        await runWebsiteAudit(menuItems, settings, baseUrl, 'weekly', 'system');
      } else if (store.settings.monthlyAuditEnabled && due(store.settings.lastMonthlyRunAt, 24 * 30)) {
        await runWebsiteAudit(menuItems, settings, baseUrl, 'monthly', 'system');
      }

      if (
        store.settings.autoBlogEnabled &&
        hasConfiguredGeminiKey() &&
        due(store.settings.lastAutoBlogAt, 24 * Math.max(1, store.settings.autoBlogFrequencyDays))
      ) {
        await generateAndOptimizeBlog({}, menuItems, settings, baseUrl);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Scheduled SEO job failed.';
      await withSeoMutation((store) => {
        store.seo_automation_jobs.unshift({
          id: makeId('job'),
          cadence: 'daily',
          jobName: 'Scheduled Background SEO Run',
          status: 'failed',
          attempts: 1,
          maxRetries: 3,
          pagesChecked: 0,
          issuesFound: 0,
          autoFixesApplied: 0,
          summary: 'Automatic scheduled run encountered an error.',
          errorMessage: msg,
          startedAt: new Date().toISOString(),
          finishedAt: new Date().toISOString(),
        });
      }).catch(() => {});
    }
  }, 60 * 60 * 1000);

  if (typeof interval.unref === 'function') {
    interval.unref();
  }
}

export async function runInitialSeoBootstrap(
  menuItems: MenuItem[],
  settings: CafeSiteSettings
): Promise<void> {
  const baseUrl = resolveSiteBaseUrl();
  const store = await ensureSeoStore();
  const lastDaily = store.settings.lastDailyRunAt;
  const dailyDue =
    store.seo_pages.length === 0 ||
    store.blog_posts.length === 0 ||
    !lastDaily ||
    Date.now() - new Date(lastDaily).getTime() >= 24 * 60 * 60 * 1000;

  if (dailyDue) {
    await runWebsiteAudit(menuItems, settings, baseUrl, 'daily', 'system');
  } else {
    await withSeoMutation((s) => {
      syncWebsitePagesIntoStore(s, menuItems, settings, baseUrl);
    });
  }
}

export async function createManualSeoBlog(
  input: {
    title: string;
    content: string;
    category?: string;
    authorName?: string;
    primaryKeyword?: string;
    metaDescription?: string;
    imageUrl?: string;
    imageAlt?: string;
  },
  menuItems: MenuItem[],
  settings: CafeSiteSettings,
  baseUrl: string
): Promise<BlogPost> {
  const cleanTitle = input.title.trim();
  if (cleanTitle.length < 4) {
    throw new Error('Blog title must be at least 4 characters.');
  }
  const rawBody = input.content.trim();
  if (rawBody.length < 40) {
    throw new Error('Please write at least 40 characters for your article body.');
  }

  // Parse plain text into structured H2/paragraph sections (never raw HTML)
  const blocks = rawBody
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  const sections: StructuredBlogSection[] = [];
  let current: StructuredBlogSection = {
    heading: cleanTitle,
    level: 2,
    paragraphs: [],
  };

  for (const block of blocks) {
    if (block.startsWith('## ')) {
      if (current.paragraphs.length > 0 || (current.bullets && current.bullets.length > 0)) {
        sections.push(current);
      }
      current = {
        heading: block.slice(3).trim().slice(0, 120) || 'Section',
        level: 2,
        paragraphs: [],
      };
    } else if (block.startsWith('### ')) {
      if (current.paragraphs.length > 0 || (current.bullets && current.bullets.length > 0)) {
        sections.push(current);
      }
      current = {
        heading: block.slice(4).trim().slice(0, 120) || 'Details',
        level: 3,
        paragraphs: [],
      };
    } else if (block.split('\n').every((l) => l.trim().startsWith('- ') || l.trim().startsWith('* '))) {
      const items = block
        .split('\n')
        .map((l) => l.trim().replace(/^[-*]\s+/, '').trim())
        .filter(Boolean);
      current.bullets = [...(current.bullets ?? []), ...items];
    } else {
      current.paragraphs.push(block.replace(/\n+/g, ' ').trim());
    }
  }
  if (current.paragraphs.length > 0 || (current.bullets && current.bullets.length > 0)) {
    sections.push(current);
  }
  if (sections.length === 0) {
    sections.push({
      heading: 'Overview',
      level: 2,
      paragraphs: [rawBody],
    });
  } else if (sections[0].heading === cleanTitle) {
    sections[0].heading = 'Inside the Cup';
  }

  return withSeoMutation((store) => {
    const now = new Date().toISOString();
    const baseSlug = cleanSlug(cleanTitle);
    let uniqueSlug = baseSlug;
    let suffix = 2;
    while (store.blog_posts.some((b) => b.slug === uniqueSlug)) {
      uniqueSlug = `${baseSlug}-${suffix++}`;
    }

    const category = input.category?.trim() || 'Coffee Guides';
    const authorName = input.authorName?.trim() || 'Hitesh Kumar';
    const primaryKeyword = (
      input.primaryKeyword?.trim() ||
      cleanTitle
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
        .slice(0, 4)
        .join(' ')
    )
      .toLowerCase()
      .slice(0, 80);

    const seoTitle = truncateClean(
      cleanTitle.length > 44 ? cleanTitle : `${cleanTitle} | ${settings.cafeName}`,
      60
    );

    const firstParagraph = sections.find((s) => s.paragraphs.length > 0)?.paragraphs[0] ?? rawBody;
    const city = extractCityLabel(settings.address);
    const metaDescription = truncateClean(
      input.metaDescription?.trim() ||
        `${firstParagraph} Discover more at ${settings.cafeName} in ${city}.`,
      158
    );
    const excerpt = truncateClean(firstParagraph, 190);

    const safeImgRaw = input.imageUrl?.trim() ?? '';
    const isMenuPhoto = safeImgRaw.length > 0 && menuItems.some((m) => m.imageUrl === safeImgRaw);
    let resolvedImage: BlogImageMeta;
    if (
      safeImgRaw &&
      !isMenuPhoto &&
      ((safeImgRaw.startsWith('/') && !safeImgRaw.startsWith('//') && !safeImgRaw.includes('..')) ||
        /^https?:\/\//i.test(safeImgRaw))
    ) {
      const ext = safeImgRaw.toLowerCase().endsWith('.webp')
        ? 'webp'
        : safeImgRaw.toLowerCase().endsWith('.png')
          ? 'png'
          : 'jpeg';
      resolvedImage = {
        url: safeImgRaw,
        alt: truncateClean(
          input.imageAlt?.trim() || `${cleanTitle} at ${settings.cafeName}`,
          160
        ),
        filename: `${uniqueSlug}.${ext}`,
        width: 1200,
        height: 675,
        format: ext,
        lazyLoad: true,
      };
    } else {
      resolvedImage = pickVerifiedBlogImage(menuItems, `${cleanTitle} ${primaryKeyword}`);
      if (input.imageAlt?.trim()) {
        resolvedImage.alt = truncateClean(input.imageAlt.trim(), 160);
      }
    }

    const illustratedSections = attachInlineEditorialImages(
      sections,
      `${cleanTitle} ${primaryKeyword}`,
      resolvedImage.url
    );
    sections.splice(0, sections.length, ...illustratedSections);

    const internalLinks: StructuredBlogLink[] = [
      { anchor: 'Explore the Cafe de Bella menu', href: '/menu', targetType: 'menu' },
      { anchor: 'Compare drinks & nutrition side by side', href: '/compare', targetType: 'page' },
      { anchor: `Reserve a table in ${city}`, href: '/reserve', targetType: 'page' },
    ];

    const fullText = [
      cleanTitle,
      ...sections.flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets ?? [])]),
    ].join(' ');
    const wordCount = fullText.split(/\s+/).filter(Boolean).length;
    const readingTimeMinutes = Math.max(1, Math.round(wordCount / 180));

    const validRoutes = new Set([
      '/',
      '/menu',
      '/compare',
      '/reserve',
      '/story',
      '/contact',
      '/contact#workspace',
      '/blog',
      '/privacy',
      '/terms',
      ...store.blog_posts.map((b) => `/blog/${b.slug}`),
      ...menuItems.map((m) => `/menu?item=${encodeURIComponent(m.id)}`),
    ]);
    const existingDescriptions = new Set(
      store.seo_metadata.map((m) => m.metaDescription.trim().toLowerCase())
    );

    const blog: BlogPost = {
      id: makeId('blog'),
      slug: uniqueSlug,
      title: cleanTitle,
      seoTitle,
      metaDescription,
      excerpt,
      category,
      topicTag: category,
      authorName,
      status: 'published',
      h1Heading: cleanTitle,
      sections,
      primaryKeyword: primaryKeyword || 'cafe de bella',
      secondaryKeywords: [category.toLowerCase(), 'specialty coffee new delhi'],
      longTailKeywords: [],
      semanticKeywords: [],
      relatedQueries: [],
      searchIntent: 'Informational',
      localKeywords: [`cafe ${city.toLowerCase()}`],
      internalLinks,
      image: resolvedImage,
      schemaJsonLd: [],
      qualityChecks: {
        passed: true,
        readabilityScore: estimateReadabilityScore(fullText),
        singleH1Valid: true,
        titleLengthOk: true,
        metaLengthOk: true,
        internalLinksValid: true,
        imageAltPresent: true,
        keywordStuffingFree: true,
        originalityNote: 'Original post authored directly for Cafe de Bella Journal.',
        issues: [],
      },
      readingTimeMinutes,
      wordCount,
      publishedAt: now,
      originalPublishedAt: now,
      lastModifiedAt: now,
      lastFreshnessCheckAt: now,
      freshnessNote: 'SEO metadata, slug, internal links, and JSON-LD applied automatically on publish.',
      createdAt: now,
      updatedAt: now,
    };

    blog.qualityChecks = buildBlogQualityChecks(blog, validRoutes, existingDescriptions);
    blog.schemaJsonLd = buildBlogJsonLd(blog, settings, baseUrl);
    store.blog_posts.unshift(blog);

    const blogPath = `/blog/${blog.slug}`;
    const pageId = `page_blog_${blog.id}`;
    store.seo_pages.push({
      id: pageId,
      path: blogPath,
      name: `Blog: ${blog.title}`,
      pageType: 'blog_post',
      indexable: true,
      isLegal: false,
      lastAuditedAt: now,
      healthScore: blog.qualityChecks.passed ? 94 : 80,
      contentHash: sha256Short(blog.title + blog.metaDescription),
      createdAt: now,
      updatedAt: now,
    });

    store.seo_metadata.push({
      id: makeId('meta'),
      pageId,
      path: blogPath,
      seoTitle: blog.seoTitle,
      metaDescription: blog.metaDescription,
      h1Heading: blog.h1Heading,
      h2Headings: blog.sections.filter((s) => s.level === 2).map((s) => s.heading),
      h3Headings: blog.sections.filter((s) => s.level === 3).map((s) => s.heading),
      primaryKeyword: blog.primaryKeyword,
      secondaryKeywords: blog.secondaryKeywords,
      canonicalUrl: `${baseUrl}${blogPath}`,
      robotsDirective: 'index,follow',
      ogTitle: blog.seoTitle,
      ogDescription: blog.metaDescription,
      ogType: 'article',
      imageAlt: blog.image.alt,
      schemaJsonLd: blog.schemaJsonLd,
      version: 1,
      updatedBy: 'admin',
      updatedAt: now,
    });

    registerKeywordInStore(store, blog.primaryKeyword, 'Informational', 'primary', pageId, blogPath, 'manual');
    for (const link of internalLinks) {
      store.seo_internal_links.unshift({
        id: makeId('link'),
        sourcePath: blogPath,
        sourceTitle: blog.title,
        targetPath: link.href,
        targetTitle: link.anchor,
        anchorText: link.anchor,
        contextType: 'blog_to_page',
        isValid: true,
        createdAt: now,
      });
    }
    detectKeywordCannibalization(store);

    appendAuditLog(store, {
      pageId,
      path: blogPath,
      action: 'BLOG_PUBLISHED',
      category: 'blog_pipeline',
      summary: `Published "${blog.title}" directly to Journal with automated SEO metadata and JSON-LD.`,
      actor: 'admin',
    });

    return blog;
  });
}

