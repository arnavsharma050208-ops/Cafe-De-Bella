export type SeoPageType =
  | 'homepage'
  | 'about'
  | 'experience'
  | 'menu'
  | 'category_coffee'
  | 'category_non_coffee'
  | 'category_desserts'
  | 'category_snacks'
  | 'product'
  | 'blog_index'
  | 'blog_post'
  | 'contact'
  | 'reservation'
  | 'workspace'
  | 'legal'
  | 'utility';

export type SeoIntent =
  | 'Informational'
  | 'Navigational'
  | 'Commercial investigation'
  | 'Transactional'
  | 'Local SEO';

export type SeoRiskLevel = 'low' | 'medium' | 'high';

export type SeoIssueStatus = 'open' | 'auto_fixed' | 'applied' | 'dismissed';

export type BlogStatus = 'published' | 'review_queue' | 'draft';

export type JobCadence = 'manual' | 'daily' | 'weekly' | 'monthly' | 'blog_pipeline';

export type JobStatus = 'completed' | 'running' | 'failed';

export interface StructuredBlogLink {
  anchor: string;
  href: string;
  targetType: 'page' | 'menu' | 'product' | 'blog';
}

export interface BlogInlineImage {
  url: string;
  alt: string;
  caption?: string;
  width?: number;
  height?: number;
}

export interface StructuredBlogSection {
  heading: string;
  level: 2 | 3;
  paragraphs: string[];
  bullets?: string[];
  links?: StructuredBlogLink[];
  image?: BlogInlineImage;
}

export interface BlogImageMeta {
  url: string;
  alt: string;
  filename: string;
  width: number;
  height: number;
  format: 'webp' | 'jpeg' | 'png';
  lazyLoad: boolean;
}

export interface BlogQualityChecks {
  passed: boolean;
  readabilityScore: number;
  singleH1Valid: boolean;
  titleLengthOk: boolean;
  metaLengthOk: boolean;
  internalLinksValid: boolean;
  imageAltPresent: boolean;
  keywordStuffingFree: boolean;
  originalityNote: string;
  issues: string[];
}

/** Table 1: seo_pages */
export interface SeoPage {
  id: string;
  path: string;
  name: string;
  pageType: SeoPageType;
  indexable: boolean;
  isLegal: boolean;
  relatedItemId?: string;
  lastAuditedAt: string | null;
  healthScore: number;
  contentHash: string;
  createdAt: string;
  updatedAt: string;
}

/** Table 2: seo_metadata */
export interface SeoMetadata {
  id: string;
  pageId: string;
  path: string;
  seoTitle: string;
  metaDescription: string;
  h1Heading: string;
  h2Headings: string[];
  h3Headings: string[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  canonicalUrl: string;
  robotsDirective: 'index,follow' | 'noindex,nofollow';
  ogTitle: string;
  ogDescription: string;
  ogType: 'website' | 'article' | 'product';
  imageAlt: string;
  schemaJsonLd: Record<string, unknown> | Record<string, unknown>[];
  version: number;
  updatedBy: 'system' | 'ai' | 'admin';
  updatedAt: string;
}

/** Table 3: seo_keywords */
export interface SeoKeyword {
  id: string;
  keyword: string;
  intent: SeoIntent;
  role: 'primary' | 'secondary' | 'long_tail' | 'semantic' | 'local';
  assignedPageId: string | null;
  assignedPath: string | null;
  source: 'ai_research' | 'manual' | 'search_console';
  isCannibalized: boolean;
  cannibalizedPageIds: string[];
  /** Real provider metrics only — always null when unconfigured */
  searchVolume: number | null;
  keywordDifficulty: number | null;
  cpc: number | null;
  currentPosition: number | null;
  createdAt: string;
  updatedAt: string;
}

/** Table 4: seo_audit_logs */
export interface SeoAuditLog {
  id: string;
  pageId: string | null;
  path: string | null;
  action: string;
  category: 'audit' | 'blog_pipeline' | 'auto_fix' | 'metadata' | 'schema' | 'scheduler' | 'restore' | 'local_seo';
  summary: string;
  actor: 'ai' | 'system' | 'admin';
  createdAt: string;
}

/** Table 5: seo_issues */
export interface SeoIssue {
  id: string;
  pageId: string | null;
  path: string;
  issueType: string;
  severity: 'info' | 'warning' | 'critical';
  riskLevel: SeoRiskLevel;
  title: string;
  description: string;
  currentValue: string;
  proposedValue: string;
  autoFixEligible: boolean;
  status: SeoIssueStatus;
  detectedAt: string;
  resolvedAt: string | null;
}

/** Table 6: seo_internal_links */
export interface SeoInternalLink {
  id: string;
  sourcePath: string;
  sourceTitle: string;
  targetPath: string;
  targetTitle: string;
  anchorText: string;
  contextType: 'blog_to_page' | 'blog_to_product' | 'blog_to_blog' | 'page_to_page';
  isValid: boolean;
  createdAt: string;
}

/** Table 7: seo_optimization_history */
export interface SeoOptimizationHistory {
  id: string;
  pageId: string;
  path: string;
  version: number;
  actor: 'ai' | 'system' | 'admin';
  reason: string;
  previousSnapshot: SeoMetadata;
  newSnapshot: SeoMetadata;
  createdAt: string;
}

/** Table 8: seo_automation_jobs */
export interface SeoAutomationJob {
  id: string;
  cadence: JobCadence;
  jobName: string;
  status: JobStatus;
  attempts: number;
  maxRetries: number;
  pagesChecked: number;
  issuesFound: number;
  autoFixesApplied: number;
  summary: string;
  errorMessage: string | null;
  startedAt: string;
  finishedAt: string | null;
}

/** Table 9: seo_performance */
export interface SeoPerformance {
  id: string;
  date: string;
  source: 'internal_audit' | 'google_search_console' | 'ga4';
  pagePath: string | null;
  /** Internal deterministic checklist average (0–100), NOT a Google ranking score */
  internalChecklistScore: number | null;
  /** Live Search Console / GA4 metrics — strictly null when disconnected */
  clicks: number | null;
  impressions: number | null;
  ctr: number | null;
  avgPosition: number | null;
  organicSessions: number | null;
  createdAt: string;
}

/** Table 10: blog_posts */
export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  excerpt: string;
  category: string;
  topicTag: string;
  authorName: string;
  status: BlogStatus;
  h1Heading: string;
  sections: StructuredBlogSection[];
  primaryKeyword: string;
  secondaryKeywords: string[];
  longTailKeywords: string[];
  semanticKeywords: string[];
  relatedQueries: string[];
  searchIntent: SeoIntent;
  localKeywords: string[];
  internalLinks: StructuredBlogLink[];
  image: BlogImageMeta;
  schemaJsonLd: Record<string, unknown>[];
  qualityChecks: BlogQualityChecks;
  readingTimeMinutes: number;
  wordCount: number;
  publishedAt: string | null;
  originalPublishedAt: string | null;
  lastModifiedAt: string;
  lastFreshnessCheckAt: string | null;
  freshnessNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SeoAutomationSettings {
  dailyAuditEnabled: boolean;
  weeklyAuditEnabled: boolean;
  monthlyAuditEnabled: boolean;
  autoBlogEnabled: boolean;
  autoBlogFrequencyDays: number;
  autoPublishEnabled: boolean;
  autoPublishMinReadability: number;
  autoFixLowRiskEnabled: boolean;
  lastDailyRunAt: string | null;
  lastWeeklyRunAt: string | null;
  lastMonthlyRunAt: string | null;
  lastAutoBlogAt: string | null;
}

export interface LocalSeoSnapshot {
  businessName: string;
  address: string;
  phone: string;
  email: string;
  weekdayHours: string;
  weekendHours: string;
  consistencyScore: number;
  checks: {
    field: string;
    label: string;
    value: string;
    consistent: boolean;
    note: string;
  }[];
  verifiedKeywords: string[];
}

export interface ImageInventoryItem {
  id: string;
  sourceType: 'menu' | 'blog' | 'brand';
  sourceTitle: string;
  sourcePath: string;
  imageUrl: string;
  altText: string;
  altQuality: 'good' | 'needs_review' | 'missing';
  format: string;
  lazyLoad: boolean;
  recommendedFilename: string;
}

export interface ExternalProviderStatus {
  searchConsoleConnected: boolean;
  ga4Connected: boolean;
  geminiConfigured: boolean;
  searchConsoleMessage: string;
  ga4Message: string;
  geminiMessage: string;
  liveMetrics: {
    date: string;
    clicks: number | null;
    impressions: number | null;
    ctr: number | null;
    avgPosition: number | null;
    organicSessions: number | null;
  }[];
}

export interface SeoDashboardPayload {
  summary: {
    overallHealthScore: number;
    scoreMethodologyNote: string;
    totalPages: number;
    indexablePages: number;
    noindexPages: number;
    publishedBlogs: number;
    reviewQueueBlogs: number;
    totalKeywords: number;
    cannibalizedKeywords: number;
    openIssues: number;
    highRiskPending: number;
    autoFixedCount: number;
    internalLinksCount: number;
    imagesMissingAlt: number;
  };
  pages: SeoPage[];
  metadata: SeoMetadata[];
  keywords: SeoKeyword[];
  auditLogs: SeoAuditLog[];
  issues: SeoIssue[];
  internalLinks: SeoInternalLink[];
  history: SeoOptimizationHistory[];
  jobs: SeoAutomationJob[];
  performance: SeoPerformance[];
  blogs: BlogPost[];
  settings: SeoAutomationSettings;
  localSeo: LocalSeoSnapshot;
  imageInventory: ImageInventoryItem[];
  providers: ExternalProviderStatus;
}

export interface PublicPageSeoMeta {
  path: string;
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  robotsDirective: 'index,follow' | 'noindex,nofollow';
  ogTitle: string;
  ogDescription: string;
  ogType: 'website' | 'article' | 'product';
  schemaJsonLd: Record<string, unknown> | Record<string, unknown>[];
}
