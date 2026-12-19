import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type {
  BlogPost,
  SeoAuditLog,
  SeoAutomationJob,
  SeoAutomationSettings,
  SeoInternalLink,
  SeoIssue,
  SeoKeyword,
  SeoMetadata,
  SeoOptimizationHistory,
  SeoPage,
  SeoPerformance,
} from '../src/types/seo.ts';

export interface SeoStoreData {
  seo_pages: SeoPage[];
  seo_metadata: SeoMetadata[];
  seo_keywords: SeoKeyword[];
  seo_audit_logs: SeoAuditLog[];
  seo_issues: SeoIssue[];
  seo_internal_links: SeoInternalLink[];
  seo_optimization_history: SeoOptimizationHistory[];
  seo_automation_jobs: SeoAutomationJob[];
  seo_performance: SeoPerformance[];
  blog_posts: BlogPost[];
  settings: SeoAutomationSettings;
}

export const DEFAULT_AUTOMATION_SETTINGS: SeoAutomationSettings = {
  dailyAuditEnabled: true,
  weeklyAuditEnabled: true,
  monthlyAuditEnabled: true,
  autoBlogEnabled: true,
  autoBlogFrequencyDays: 1,
  autoPublishEnabled: true,
  autoPublishMinReadability: 60,
  autoFixLowRiskEnabled: true,
  lastDailyRunAt: null,
  lastWeeklyRunAt: null,
  lastMonthlyRunAt: null,
  lastAutoBlogAt: null,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SEO_STORE_PATH = path.join(DATA_DIR, 'seo-store.json');

const EMPTY_STORE: SeoStoreData = {
  seo_pages: [],
  seo_metadata: [],
  seo_keywords: [],
  seo_audit_logs: [],
  seo_issues: [],
  seo_internal_links: [],
  seo_optimization_history: [],
  seo_automation_jobs: [],
  seo_performance: [],
  blog_posts: [],
  settings: { ...DEFAULT_AUTOMATION_SETTINGS },
};

let seoWriteLock: Promise<void> = Promise.resolve();

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function sha256Short(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex').slice(0, 16);
}

export function resolveSiteBaseUrl(requestOrigin?: string): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      return parsed.origin;
    } catch {
      // ignore invalid env URL
    }
  }
  if (requestOrigin) {
    try {
      const parsed = new URL(requestOrigin);
      return parsed.origin;
    } catch {
      // ignore invalid origin
    }
  }
  return 'https://cafedebella.com';
}

export async function ensureSeoStore(): Promise<SeoStoreData> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(SEO_STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SeoStoreData>;
    return {
      seo_pages: Array.isArray(parsed.seo_pages) ? parsed.seo_pages : [],
      seo_metadata: Array.isArray(parsed.seo_metadata) ? parsed.seo_metadata : [],
      seo_keywords: Array.isArray(parsed.seo_keywords) ? parsed.seo_keywords : [],
      seo_audit_logs: Array.isArray(parsed.seo_audit_logs) ? parsed.seo_audit_logs : [],
      seo_issues: Array.isArray(parsed.seo_issues) ? parsed.seo_issues : [],
      seo_internal_links: Array.isArray(parsed.seo_internal_links) ? parsed.seo_internal_links : [],
      seo_optimization_history: Array.isArray(parsed.seo_optimization_history)
        ? parsed.seo_optimization_history
        : [],
      seo_automation_jobs: Array.isArray(parsed.seo_automation_jobs)
        ? parsed.seo_automation_jobs
        : [],
      seo_performance: Array.isArray(parsed.seo_performance) ? parsed.seo_performance : [],
      blog_posts: Array.isArray(parsed.blog_posts) ? parsed.blog_posts : [],
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? { ...DEFAULT_AUTOMATION_SETTINGS, ...parsed.settings }
          : { ...DEFAULT_AUTOMATION_SETTINGS },
    };
  } catch {
    const initial: SeoStoreData = {
      ...EMPTY_STORE,
      settings: { ...DEFAULT_AUTOMATION_SETTINGS },
    };
    await fs.writeFile(SEO_STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

export async function withSeoMutation<T>(
  mutator: (store: SeoStoreData) => Promise<T> | T
): Promise<T> {
  let result!: T;
  const run = seoWriteLock.then(async () => {
    const store = await ensureSeoStore();
    result = await mutator(store);
    const tmpPath = path.join(DATA_DIR, `seo-store.${Date.now()}.${process.pid}.tmp`);
    await fs.writeFile(tmpPath, JSON.stringify(store, null, 2), 'utf8');
    await fs.rename(tmpPath, SEO_STORE_PATH);
  });
  seoWriteLock = run.catch(() => {});
  await run;
  return result;
}

export function appendAuditLog(
  store: SeoStoreData,
  entry: Omit<SeoAuditLog, 'id' | 'createdAt'>
): SeoAuditLog {
  const record: SeoAuditLog = {
    id: makeId('log'),
    createdAt: new Date().toISOString(),
    ...entry,
  };
  store.seo_audit_logs.unshift(record);
  if (store.seo_audit_logs.length > 400) {
    store.seo_audit_logs.length = 400;
  }
  return record;
}

export function saveMetadataWithHistory(
  store: SeoStoreData,
  pageId: string,
  nextMeta: Partial<SeoMetadata>,
  actor: 'ai' | 'system' | 'admin',
  reason: string
): SeoMetadata | null {
  const idx = store.seo_metadata.findIndex((m) => m.pageId === pageId);
  if (idx === -1) return null;
  const previousSnapshot: SeoMetadata = structuredClone(store.seo_metadata[idx]);
  const updated: SeoMetadata = {
    ...previousSnapshot,
    ...nextMeta,
    id: previousSnapshot.id,
    pageId: previousSnapshot.pageId,
    version: previousSnapshot.version + 1,
    updatedBy: actor,
    updatedAt: new Date().toISOString(),
  };
  store.seo_metadata[idx] = updated;

  const historyEntry: SeoOptimizationHistory = {
    id: makeId('hist'),
    pageId,
    path: updated.path,
    version: updated.version,
    actor,
    reason,
    previousSnapshot,
    newSnapshot: structuredClone(updated),
    createdAt: updated.updatedAt,
  };
  store.seo_optimization_history.unshift(historyEntry);
  if (store.seo_optimization_history.length > 250) {
    store.seo_optimization_history.length = 250;
  }
  return updated;
}

export function restoreMetadataFromHistory(
  store: SeoStoreData,
  historyId: string
): { ok: true; metadata: SeoMetadata } | { ok: false; error: string } {
  const entry = store.seo_optimization_history.find((h) => h.id === historyId);
  if (!entry) {
    return { ok: false, error: 'Version snapshot not found.' };
  }
  const idx = store.seo_metadata.findIndex((m) => m.pageId === entry.pageId);
  if (idx === -1) {
    return { ok: false, error: 'Target page metadata no longer exists.' };
  }
  const currentSnapshot = structuredClone(store.seo_metadata[idx]);
  const restored: SeoMetadata = {
    ...structuredClone(entry.previousSnapshot),
    version: currentSnapshot.version + 1,
    updatedBy: 'admin',
    updatedAt: new Date().toISOString(),
  };
  store.seo_metadata[idx] = restored;

  store.seo_optimization_history.unshift({
    id: makeId('hist'),
    pageId: restored.pageId,
    path: restored.path,
    version: restored.version,
    actor: 'admin',
    reason: `Restored from snapshot before v${entry.version}`,
    previousSnapshot: currentSnapshot,
    newSnapshot: structuredClone(restored),
    createdAt: restored.updatedAt,
  });

  appendAuditLog(store, {
    pageId: restored.pageId,
    path: restored.path,
    action: 'METADATA_RESTORED',
    category: 'restore',
    summary: `Restored SEO metadata for ${restored.path} from version v${entry.version}.`,
    actor: 'admin',
  });

  return { ok: true, metadata: restored };
}
