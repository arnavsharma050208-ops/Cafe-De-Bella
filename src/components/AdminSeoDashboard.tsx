import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  Globe,
  History,
  Image as ImageIcon,
  KeyRound,
  Link2,
  MapPin,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  JobCadence,
  SeoDashboardPayload,
  SeoIntent,
  SeoKeyword,
  SeoMetadata,
  SeoPage,
} from '../types/seo';
import {
  addSeoKeyword,
  applySeoIssue,
  dismissSeoIssue,
  exportSeoPerformanceCsv,
  fetchSeoDashboard,
  optimizePageWithAi,
  restoreSeoHistory,
  runSeoWebsiteAudit,
  savePageMetadata,
  updateSeoAutomationSettings,
} from '../utils/seoApi';
import type { AppPage } from '../utils/navigation';

type SeoSubTab =
  | 'overview'
  | 'pages'
  | 'keywords'
  | 'technical'
  | 'links'
  | 'images'
  | 'local'
  | 'issues'
  | 'automation'
  | 'logs';

interface AdminSeoDashboardProps {
  token: string | null;
  mode: 'server' | 'static';
  onNavigate: (page: AppPage, blogSlug?: string) => void;
}

const SEO_TABS: { id: SeoSubTab; label: string; icon: typeof Activity }[] = [
  { id: 'overview', label: 'SEO Overview', icon: Activity },
  { id: 'pages', label: 'Website SEO', icon: Globe },
  { id: 'keywords', label: 'Keyword Research', icon: KeyRound },
  { id: 'technical', label: 'Technical SEO', icon: Wrench },
  { id: 'links', label: 'Internal Linking', icon: Link2 },
  { id: 'images', label: 'Image Optimization', icon: ImageIcon },
  { id: 'local', label: 'Local SEO', icon: MapPin },
  { id: 'issues', label: 'SEO Issues', icon: ShieldAlert },
  { id: 'automation', label: 'Automation Settings', icon: Settings2 },
  { id: 'logs', label: 'SEO Activity Logs', icon: History },
];

export function AdminSeoDashboard({ token, mode, onNavigate }: AdminSeoDashboardProps) {
  const [subTab, setSubTab] = useState<SeoSubTab>('overview');
  const [data, setData] = useState<SeoDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  // Filters
  const [pageSearch, setPageSearch] = useState('');
  const [keywordSearch, setKeywordSearch] = useState('');
  const [keywordIntentFilter, setKeywordIntentFilter] = useState<'All' | SeoIntent>('All');
  const [issueFilter, setIssueFilter] = useState<'open' | 'applied' | 'dismissed' | 'all'>('open');

  // Manual keyword form
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordIntent, setNewKeywordIntent] = useState<SeoIntent>('Local SEO');
  const [newKeywordRole, setNewKeywordRole] = useState<SeoKeyword['role']>('secondary');

  // Page Metadata editor
  const [editingMeta, setEditingMeta] = useState<{ page: SeoPage; meta: SeoMetadata } | null>(null);

  const notify = useCallback((kind: 'success' | 'error', text: string) => {
    setBanner({ kind, text });
    window.setTimeout(() => {
      setBanner((curr) => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadData = useCallback(async () => {
    if (mode !== 'server') {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchSeoDashboard(token);
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [mode, notify, token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const metaByPageId = useMemo(() => {
    const map = new Map<string, SeoMetadata>();
    if (!data) return map;
    for (const m of data.metadata) map.set(m.pageId, m);
    return map;
  }, [data]);

  const filteredPages = useMemo(() => {
    if (!data) return [];
    const q = pageSearch.trim().toLowerCase();
    return data.pages.filter((p) => {
      if (!q) return true;
      const meta = metaByPageId.get(p.id);
      return [p.name, p.path, p.pageType, meta?.seoTitle ?? '', meta?.primaryKeyword ?? '']
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [data, metaByPageId, pageSearch]);

  const filteredKeywords = useMemo(() => {
    if (!data) return [];
    const q = keywordSearch.trim().toLowerCase();
    return data.keywords.filter((k) => {
      if (keywordIntentFilter !== 'All' && k.intent !== keywordIntentFilter) return false;
      if (q && !k.keyword.includes(q) && !(k.assignedPath ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, keywordIntentFilter, keywordSearch]);

  const filteredIssues = useMemo(() => {
    if (!data) return [];
    if (issueFilter === 'all') return data.issues;
    return data.issues.filter((i) => i.status === issueFilter);
  }, [data, issueFilter]);

  const handleRunAudit = async (cadence: JobCadence = 'manual') => {
    setBusyAction(`audit-${cadence}`);
    try {
      const res = await runSeoWebsiteAudit(token, cadence);
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      notify('success', res.data.job.summary);
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleOptimizePage = async (pageId: string) => {
    setBusyAction(`opt-${pageId}`);
    try {
      const res = await optimizePageWithAi(token, pageId);
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      notify('success', `AI updated SEO metadata: ${res.data.summary}`);
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveMetaEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMeta) return;
    setBusyAction('save-meta');
    try {
      const res = await savePageMetadata(token, editingMeta.page.id, {
        seoTitle: editingMeta.meta.seoTitle,
        metaDescription: editingMeta.meta.metaDescription,
        h1Heading: editingMeta.meta.h1Heading,
        primaryKeyword: editingMeta.meta.primaryKeyword,
        imageAlt: editingMeta.meta.imageAlt,
      });
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      setEditingMeta(null);
      notify('success', `Saved metadata v${res.data.metadata.version} for ${editingMeta.page.path}.`);
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddKeyword = async (e: FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    setBusyAction('add-kw');
    try {
      const res = await addSeoKeyword(token, {
        keyword: newKeyword.trim(),
        intent: newKeywordIntent,
        role: newKeywordRole,
      });
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      setNewKeyword('');
      notify('success', `Added keyword "${res.data.keyword.keyword}".`);
      await loadData();
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleSetting = async (key: keyof SeoDashboardPayload['settings'], value: boolean | number) => {
    setBusyAction(`set-${key}`);
    try {
      const res = await updateSeoAutomationSettings(token, { [key]: value });
      if (!res.ok) {
        notify('error', res.error);
        return;
      }
      setData((prev) => (prev ? { ...prev, settings: res.data.settings } : prev));
      notify('success', 'Automation setting updated.');
    } finally {
      setBusyAction(null);
    }
  };

  if (mode === 'static') {
    return (
      <div className="rounded-xl border border-[#4C2F24]/15 bg-[#F7F1E8] p-10 text-center text-[#4C2F24]">
        <Sparkles className="mx-auto h-7 w-7 text-[#BD8A55]" aria-hidden="true" />
        <h2 className="font-display mt-3 text-2xl font-semibold">Node.js Backend Required for Autonomous SEO</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#4C2F24]/80">
          The autonomous AI SEO engine runs server-side to protect your API credentials, serve
          dynamic <span className="font-mono-tabular">/sitemap.xml</span> and{' '}
          <span className="font-mono-tabular">/robots.txt</span>, and execute background audits.
          Deploy Cafe de Bella on Hostinger Node.js Web App hosting to enable it.
        </p>
      </div>
    );
  }

  if (loading && !data) {
    return (
      <div className="rounded-xl border border-[#4C2F24]/15 bg-[#F7F1E8] p-12 text-center text-sm text-[#4C2F24]/70">
        Loading autonomous SEO engine...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-800">
        Unable to load SEO dashboard. Please refresh or sign in again.
      </div>
    );
  }

  return (
    <div className="space-y-5 rounded-2xl bg-[#F7F1E8] p-4 text-[#4C2F24] sm:p-6 border border-[#4C2F24]/15">
      {/* Header Strip */}
      <div className="flex flex-col gap-4 border-b border-[#4C2F24]/15 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[#BD8A55] uppercase">
            Cafe de Bella Autonomous SEO Engine
          </p>
          <h2 className="font-display mt-1 text-2xl font-semibold text-[#4C2F24]">
            Automated Daily Website SEO Engine
          </h2>
          <p className="mt-1 text-xs text-[#4C2F24]/75">
            Runs daily technical audits, safe low-risk fixes, sitemap refreshes, and schema checks automatically in the background without requiring manual intervention.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleRunAudit('manual')}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4C2F24] px-4 py-2 text-xs font-medium text-[#F7F1E8] hover:bg-[#3A231A] disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'audit-manual' ? 'animate-spin' : ''}`} />
            <span>{busyAction === 'audit-manual' ? 'Auditing...' : 'Run Audit Now'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('blog')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#BD8A55] px-4 py-2 text-xs font-medium text-white hover:bg-[#A67543] whitespace-nowrap"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>View Public Journal</span>
          </button>
          <button
            type="button"
            onClick={() => exportSeoPerformanceCsv(token)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2 text-xs font-medium text-[#4C2F24] hover:border-[#4C2F24] whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            banner.kind === 'success'
              ? 'border-[#BD8A55]/40 bg-white text-[#4C2F24]'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          {banner.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#BD8A55]" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* 11-Section Sub-Navigation */}
      <nav
        aria-label="SEO Engine sections"
        className="flex gap-1.5 overflow-x-auto pb-1 border-b border-[#4C2F24]/10"
      >
        {SEO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#4C2F24] text-[#F7F1E8]'
                  : 'text-[#4C2F24]/75 hover:bg-[#E8D9C8] hover:text-[#4C2F24]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* 1. OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <p className="text-xs font-medium text-[#4C2F24]/70">Checklist Health Score</p>
              <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#4C2F24]">
                {data.summary.overallHealthScore}
                <span className="text-base font-normal text-[#4C2F24]/50"> / 100</span>
              </p>
              <p className="mt-2 text-[11px] leading-snug text-[#4C2F24]/60">
                Internal technical &amp; content audit score (not a ranking guarantee).
              </p>
            </div>

            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <p className="text-xs font-medium text-[#4C2F24]/70">Tracked Pages</p>
              <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#4C2F24]">
                {data.summary.indexablePages}
              </p>
              <p className="mt-2 font-mono-tabular text-[11px] text-[#4C2F24]/65">
                {data.summary.indexablePages} indexable · {data.summary.noindexPages} noindex private
              </p>
            </div>

            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <p className="text-xs font-medium text-[#4C2F24]/70">Daily Automation</p>
              <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#4C2F24]">
                {data.settings.dailyAuditEnabled ? 'Active' : 'Paused'}
              </p>
              <p className="mt-2 font-mono-tabular text-[11px] text-[#4C2F24]/65">
                {data.settings.lastDailyRunAt
                  ? `Last run: ${new Date(data.settings.lastDailyRunAt).toLocaleDateString()}`
                  : 'Scheduled daily'}
              </p>
            </div>

            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <p className="text-xs font-medium text-[#4C2F24]/70">Issues &amp; Fixes</p>
              <p className="font-mono-tabular mt-2 text-3xl font-semibold text-[#4C2F24]">
                {data.summary.openIssues}
              </p>
              <p className="mt-2 font-mono-tabular text-[11px] text-[#4C2F24]/65">
                {data.summary.highRiskPending} awaiting approval · {data.summary.autoFixedCount} auto-fixed
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Page Health Breakdown Bars */}
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5 lg:col-span-7">
              <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
                Core Page Audit Scores
              </h3>
              <div className="mt-4 space-y-3">
                {data.pages
                  .filter((p) => p.indexable && p.pageType !== 'product')
                  .slice(0, 10)
                  .map((p) => (
                    <div key={p.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#4C2F24] truncate">{p.name}</span>
                        <span className="font-mono-tabular text-[#4C2F24]/70">{p.healthScore}/100</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#E8D9C8]">
                        <div
                          className="h-full rounded-full bg-[#4C2F24] transition-all"
                          style={{ width: `${p.healthScore}%` }}
                        />
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* External Telemetry & Connections (Honest Status) */}
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5 lg:col-span-5 space-y-4">
              <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
                Connected Data Providers
              </h3>
              <div className="space-y-3 text-xs leading-relaxed">
                <div className="rounded-lg bg-[#F7F1E8] p-3.5">
                  <p className="font-semibold text-[#4C2F24]">
                    Gemini AI Content Engine ·{' '}
                    <span className={data.providers.geminiConfigured ? 'text-emerald-800' : 'text-[#BD8A55]'}>
                      {data.providers.geminiConfigured ? 'Connected' : 'Not configured'}
                    </span>
                  </p>
                  <p className="mt-1 text-[#4C2F24]/75">{data.providers.geminiMessage}</p>
                </div>

                <div className="rounded-lg bg-[#F7F1E8] p-3.5">
                  <p className="font-semibold text-[#4C2F24]">
                    Google Search Console ·{' '}
                    <span className={data.providers.searchConsoleConnected ? 'text-emerald-800' : 'text-[#4C2F24]/60'}>
                      {data.providers.searchConsoleConnected ? 'Connected' : 'Not connected'}
                    </span>
                  </p>
                  <p className="mt-1 text-[#4C2F24]/75">{data.providers.searchConsoleMessage}</p>
                </div>

                <div className="rounded-lg bg-[#F7F1E8] p-3.5">
                  <p className="font-semibold text-[#4C2F24]">
                    Google Analytics 4 ·{' '}
                    <span className={data.providers.ga4Connected ? 'text-emerald-800' : 'text-[#4C2F24]/60'}>
                      {data.providers.ga4Connected ? 'Connected' : 'Not connected'}
                    </span>
                  </p>
                  <p className="mt-1 text-[#4C2F24]/75">{data.providers.ga4Message}</p>
                </div>
              </div>
              <p className="text-[11px] text-[#4C2F24]/60">
                Clicks, impressions, organic traffic, search volume, and rankings are never
                estimated or fabricated when external providers are disconnected.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2. WEBSITE SEO */}
      {subTab === 'pages' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#4C2F24]/50" />
              <input
                type="search"
                value={pageSearch}
                onChange={(e) => setPageSearch(e.target.value)}
                placeholder="Search pages or keywords..."
                className="w-full rounded-lg border border-[#4C2F24]/20 bg-white py-1.5 pl-9 pr-3 text-xs text-[#4C2F24]"
              />
            </div>
            <p className="font-mono-tabular text-xs text-[#4C2F24]/65">
              Showing {filteredPages.length} of {data.pages.length} tracked URLs
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#4C2F24]/12 bg-white">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#4C2F24]/10 bg-[#E8D9C8]/40 text-[#4C2F24]/80">
                  <th className="px-4 py-3 font-medium">Page</th>
                  <th className="px-4 py-3 font-medium">SEO Title</th>
                  <th className="px-4 py-3 font-medium">Primary Keyword</th>
                  <th className="px-4 py-3 text-right font-medium">Score</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4C2F24]/10">
                {filteredPages.map((page) => {
                  const meta = metaByPageId.get(page.id);
                  return (
                    <tr key={page.id} className="hover:bg-[#F7F1E8]/60">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#4C2F24]">{page.name}</p>
                        <p className="font-mono-tabular text-[11px] text-[#4C2F24]/60">
                          {page.path} · {page.indexable ? 'index' : 'noindex'}
                          {page.isLegal ? ' · legal protected' : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-[#4C2F24]/85 max-w-[260px] truncate">
                        {meta?.seoTitle || '—'}
                      </td>
                      <td className="px-4 py-3 text-[#4C2F24]/75">
                        {meta?.primaryKeyword || '—'}
                      </td>
                      <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-[#4C2F24]">
                        {page.healthScore}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {meta && (
                            <button
                              type="button"
                              onClick={() => setEditingMeta({ page, meta: { ...meta } })}
                              className="rounded-md border border-[#4C2F24]/20 px-2.5 py-1 text-xs font-medium text-[#4C2F24] hover:bg-[#E8D9C8]"
                            >
                              Edit
                            </button>
                          )}
                          {page.indexable && !page.isLegal && (
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => handleOptimizePage(page.id)}
                              className="rounded-md bg-[#4C2F24] px-2.5 py-1 text-xs font-medium text-[#F7F1E8] hover:bg-[#3A231A] disabled:opacity-60"
                            >
                              {busyAction === `opt-${page.id}` ? 'Working...' : 'AI Optimize'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. KEYWORD RESEARCH */}
      {subTab === 'keywords' && (
        <div className="space-y-4">
          {data.summary.cannibalizedKeywords > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <strong>Keyword cannibalization alert:</strong> {data.summary.cannibalizedKeywords}{' '}
              keyword(s) are assigned as primary on multiple pages. Reassign one page to a distinct
              intent.
            </div>
          )}

          <form
            onSubmit={handleAddKeyword}
            className="flex flex-wrap items-end gap-3 rounded-xl border border-[#4C2F24]/12 bg-white p-4"
          >
            <div className="flex-1 min-w-[200px]">
              <label htmlFor="kw-add" className="block text-[11px] font-semibold text-[#4C2F24]">
                Add Target Keyword
              </label>
              <input
                id="kw-add"
                type="text"
                value={newKeyword}
                onChange={(e) => setNewKeyword(e.target.value)}
                placeholder="e.g. cold brew coffee rajouri garden"
                className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-[#F7F1E8]/60 px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="kw-intent" className="block text-[11px] font-semibold text-[#4C2F24]">
                Intent
              </label>
              <select
                id="kw-intent"
                value={newKeywordIntent}
                onChange={(e) => setNewKeywordIntent(e.target.value as SeoIntent)}
                className="mt-1 rounded-lg border border-[#4C2F24]/20 bg-[#F7F1E8]/60 px-3 py-1.5 text-xs"
              >
                <option>Informational</option>
                <option>Navigational</option>
                <option>Commercial investigation</option>
                <option>Transactional</option>
                <option>Local SEO</option>
              </select>
            </div>
            <div>
              <label htmlFor="kw-role" className="block text-[11px] font-semibold text-[#4C2F24]">
                Role
              </label>
              <select
                id="kw-role"
                value={newKeywordRole}
                onChange={(e) => setNewKeywordRole(e.target.value as SeoKeyword['role'])}
                className="mt-1 rounded-lg border border-[#4C2F24]/20 bg-[#F7F1E8]/60 px-3 py-1.5 text-xs"
              >
                <option value="primary">Primary</option>
                <option value="secondary">Secondary</option>
                <option value="long_tail">Long-tail</option>
                <option value="semantic">Semantic</option>
                <option value="local">Local</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#4C2F24] px-4 py-2 text-xs font-medium text-[#F7F1E8]"
            >
              Add Keyword
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={keywordSearch}
              onChange={(e) => setKeywordSearch(e.target.value)}
              placeholder="Filter keywords..."
              className="w-full sm:w-64 rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-1.5 text-xs"
            />
            <select
              value={keywordIntentFilter}
              onChange={(e) => setKeywordIntentFilter(e.target.value as 'All' | SeoIntent)}
              className="rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-1.5 text-xs"
            >
              <option value="All">All Intents</option>
              <option value="Informational">Informational</option>
              <option value="Navigational">Navigational</option>
              <option value="Commercial investigation">Commercial investigation</option>
              <option value="Transactional">Transactional</option>
              <option value="Local SEO">Local SEO</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#4C2F24]/12 bg-white">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#4C2F24]/10 bg-[#E8D9C8]/40 text-[#4C2F24]/80">
                  <th className="px-4 py-3 font-medium">Keyword</th>
                  <th className="px-4 py-3 font-medium">Intent</th>
                  <th className="px-4 py-3 font-medium">Role</th>
                  <th className="px-4 py-3 font-medium">Assigned Page</th>
                  <th className="px-4 py-3 text-right font-medium">Vol / KD / CPC</th>
                  <th className="px-4 py-3 text-right font-medium">Rank</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4C2F24]/10">
                {filteredKeywords.map((kw) => (
                  <tr key={kw.id} className={kw.isCannibalized ? 'bg-amber-50/70' : 'hover:bg-[#F7F1E8]/50'}>
                    <td className="px-4 py-2.5 font-medium text-[#4C2F24]">
                      {kw.keyword}
                      {kw.isCannibalized && (
                        <span className="ml-2 text-[10px] font-semibold text-amber-800">
                          Conflict
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-[#4C2F24]/75">{kw.intent}</td>
                    <td className="px-4 py-2.5 text-[#4C2F24]/70">{kw.role}</td>
                    <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]/70">
                      {kw.assignedPath || '—'}
                    </td>
                    <td className="font-mono-tabular px-4 py-2.5 text-right text-[#4C2F24]/55">
                      {kw.searchVolume ?? '—'} / {kw.keywordDifficulty ?? '—'} / {kw.cpc ?? '—'}
                    </td>
                    <td className="font-mono-tabular px-4 py-2.5 text-right text-[#4C2F24]/55">
                      {kw.currentPosition ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-[#4C2F24]/60">
            Metrics marked “—” require connecting a verified Search Console or keyword data provider
            on the server.
          </p>
        </div>
      )}

      {/* 5. TECHNICAL SEO */}
      {subTab === 'technical' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-[#4C2F24]">
                Dynamic XML Sitemap
              </h3>
              <p className="mt-1 text-xs text-[#4C2F24]/70">
                Auto-generated from all indexable pages, menu products, and published blog posts.
              </p>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#BD8A55] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open /sitemap.xml
              </a>
            </div>
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5">
              <h3 className="font-display text-base font-semibold text-[#4C2F24]">
                Robots Directive File
              </h3>
              <p className="mt-1 text-xs text-[#4C2F24]/70">
                Disallows crawling of <span className="font-mono-tabular">/admin</span> and private
                APIs while referencing your dynamic sitemap.
              </p>
              <a
                href="/robots.txt"
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#BD8A55] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Open /robots.txt
              </a>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#4C2F24]/12 bg-white">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#4C2F24]/10 bg-[#E8D9C8]/40 text-[#4C2F24]/80">
                  <th className="px-4 py-3 font-medium">URL</th>
                  <th className="px-4 py-3 font-medium">Robots</th>
                  <th className="px-4 py-3 font-medium">Canonical</th>
                  <th className="px-4 py-3 font-medium">Schema</th>
                  <th className="px-4 py-3 text-right font-medium">Last Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#4C2F24]/10">
                {data.pages.slice(0, 24).map((p) => {
                  const meta = metaByPageId.get(p.id);
                  const hasSchema =
                    meta &&
                    (Array.isArray(meta.schemaJsonLd)
                      ? meta.schemaJsonLd.length > 0
                      : Object.keys(meta.schemaJsonLd || {}).length > 0);
                  return (
                    <tr key={p.id}>
                      <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]">{p.path}</td>
                      <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]/70">
                        {meta?.robotsDirective || '—'}
                      </td>
                      <td className="font-mono-tabular px-4 py-2.5 max-w-[220px] truncate text-[#4C2F24]/70">
                        {meta?.canonicalUrl || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[#4C2F24]/80">
                        {hasSchema ? 'Valid JSON-LD' : 'Missing'}
                      </td>
                      <td className="font-mono-tabular px-4 py-2.5 text-right text-[#4C2F24]/60">
                        {p.lastAuditedAt ? new Date(p.lastAuditedAt).toLocaleDateString() : 'Never'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 6. INTERNAL LINKING */}
      {subTab === 'links' && (
        <div className="overflow-x-auto rounded-xl border border-[#4C2F24]/12 bg-white">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#4C2F24]/10 bg-[#E8D9C8]/40 text-[#4C2F24]/80">
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Anchor Text</th>
                <th className="px-4 py-3 font-medium">Target</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 text-right font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#4C2F24]/10">
              {data.internalLinks.map((link) => (
                <tr key={link.id}>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]">{link.sourcePath}</td>
                  <td className="px-4 py-2.5 text-[#4C2F24]/85">{link.anchorText}</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]/70">{link.targetPath}</td>
                  <td className="px-4 py-2.5 text-[#4C2F24]/65">{link.contextType.replace(/_/g, ' ')}</td>
                  <td className="px-4 py-2.5 text-right font-medium">
                    <span className={link.isValid ? 'text-emerald-800' : 'text-red-700'}>
                      {link.isValid ? 'Valid' : 'Broken'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 7. IMAGE OPTIMIZATION */}
      {subTab === 'images' && (
        <div className="overflow-x-auto rounded-xl border border-[#4C2F24]/12 bg-white">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#4C2F24]/10 bg-[#E8D9C8]/40 text-[#4C2F24]/80">
                <th className="px-4 py-3 font-medium">Image</th>
                <th className="px-4 py-3 font-medium">ALT Description</th>
                <th className="px-4 py-3 font-medium">Format / Lazy</th>
                <th className="px-4 py-3 font-medium">Recommended Filename</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#4C2F24]/10">
              {data.imageInventory.slice(0, 40).map((img) => (
                <tr key={img.id}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <img
                        src={img.imageUrl}
                        alt={img.altText}
                        loading="lazy"
                        className="h-10 w-12 rounded-md object-cover bg-[#E8D9C8] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-medium text-[#4C2F24] truncate max-w-[180px]">
                          {img.sourceTitle}
                        </p>
                        <p className="text-[11px] text-[#4C2F24]/60">{img.sourceType}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-[#4C2F24]/80 max-w-[260px]">{img.altText}</td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[#4C2F24]/70">
                    {img.format} · {img.lazyLoad ? 'lazy' : 'eager'}
                  </td>
                  <td className="font-mono-tabular px-4 py-2.5 text-[11px] text-[#4C2F24]/65">
                    {img.recommendedFilename}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 8. LOCAL SEO */}
      {subTab === 'local' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-6 lg:col-span-7 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
                NAP Consistency Audit
              </h3>
              <span className="font-mono-tabular text-sm font-semibold text-[#4C2F24]">
                {data.localSeo.consistencyScore}%
              </span>
            </div>
            <div className="divide-y divide-[#4C2F24]/10">
              {data.localSeo.checks.map((c) => (
                <div key={c.field} className="py-3 flex items-start justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#4C2F24]">{c.label}</p>
                    <p className="mt-0.5 text-[#4C2F24]/80">{c.value}</p>
                    <p className="mt-0.5 text-[11px] text-[#4C2F24]/55">{c.note}</p>
                  </div>
                  <span className={`font-medium shrink-0 ${c.consistent ? 'text-emerald-800' : 'text-amber-800'}`}>
                    {c.consistent ? 'Verified' : 'Check'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-6 lg:col-span-5">
            <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
              Verified Local Search Focus
            </h3>
            <p className="mt-1 text-xs text-[#4C2F24]/70">
              Grounded strictly in Cafe de Bella&apos;s verified Rajouri Garden, New Delhi location.
            </p>
            <ul className="mt-4 space-y-2.5 text-xs text-[#4C2F24]">
              {data.localSeo.verifiedKeywords.map((kw) => (
                <li key={kw} className="rounded-lg bg-[#F7F1E8] px-3 py-2 font-medium">
                  {kw}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 9. SEO ISSUES */}
      {subTab === 'issues' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {(['open', 'applied', 'dismissed', 'all'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setIssueFilter(st)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                  issueFilter === st ? 'bg-[#4C2F24] text-[#F7F1E8]' : 'bg-white text-[#4C2F24]/80 border border-[#4C2F24]/15'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {filteredIssues.length === 0 ? (
            <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-10 text-center text-sm text-[#4C2F24]/70">
              No {issueFilter === 'all' ? '' : issueFilter} SEO issues right now.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredIssues.map((issue) => (
                <div
                  key={issue.id}
                  className="rounded-xl border border-[#4C2F24]/12 bg-white p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-medium uppercase tracking-wide text-[#BD8A55]">
                        {issue.severity} · {issue.riskLevel} risk · {issue.path}
                      </p>
                      <h4 className="font-semibold text-sm text-[#4C2F24]">{issue.title}</h4>
                      <p className="text-xs text-[#4C2F24]/75 mt-0.5">{issue.description}</p>
                    </div>
                    {issue.status === 'open' && (
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await applySeoIssue(token, issue.id);
                            if (!res.ok) notify('error', res.error);
                            else {
                              notify('success', 'Applied proposed SEO correction.');
                              await loadData();
                            }
                          }}
                          className="rounded-md bg-[#4C2F24] px-3 py-1.5 text-xs font-medium text-[#F7F1E8]"
                        >
                          Approve &amp; Apply
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await dismissSeoIssue(token, issue.id);
                            if (!res.ok) notify('error', res.error);
                            else await loadData();
                          }}
                          className="rounded-md border border-[#4C2F24]/20 px-3 py-1.5 text-xs font-medium text-[#4C2F24]/75"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2 pt-2 text-[11px] sm:grid-cols-2">
                    <div className="rounded-md bg-[#F7F1E8] p-2.5">
                      <span className="font-semibold text-[#4C2F24]/70">Current: </span>
                      <span className="text-[#4C2F24]">{issue.currentValue}</span>
                    </div>
                    <div className="rounded-md bg-[#E8D9C8]/60 p-2.5">
                      <span className="font-semibold text-[#4C2F24]/70">Proposed: </span>
                      <span className="text-[#4C2F24]">{issue.proposedValue}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 10. AUTOMATION SETTINGS */}
      {subTab === 'automation' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-6 lg:col-span-6 space-y-4">
            <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
              Autonomous Scheduler &amp; Guardrails
            </h3>
            {[
              { key: 'dailyAuditEnabled' as const, label: 'Daily Technical Check', desc: 'Checks errors, private page directives, and new pages.' },
              { key: 'weeklyAuditEnabled' as const, label: 'Weekly Content & Link Audit', desc: 'Verifies internal links, duplicates, and content gaps.' },
              { key: 'monthlyAuditEnabled' as const, label: 'Monthly Full Website SEO Audit', desc: 'Runs comprehensive audit and cannibalization review.' },
              { key: 'autoFixLowRiskEnabled' as const, label: 'Auto-fix Safe Low-Risk Issues', desc: 'Automatically trims oversized titles/descriptions, fills missing Schema/ALT (never touches legal pages).' },
              { key: 'autoBlogEnabled' as const, label: 'Autonomous Scheduled Blog Generation', desc: 'Generates original coffee blogs on your configured interval (requires GEMINI_API_KEY).' },
              { key: 'autoPublishEnabled' as const, label: 'Auto-publish Passing Blogs', desc: 'Publishes automatically when quality checks pass; otherwise routes to Review Queue.' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 border-b border-[#4C2F24]/10 pb-3 last:border-b-0"
              >
                <div>
                  <p className="text-xs font-semibold text-[#4C2F24]">{item.label}</p>
                  <p className="text-[11px] text-[#4C2F24]/65">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(data.settings[item.key])}
                  disabled={busyAction !== null}
                  onChange={(e) => handleToggleSetting(item.key, e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#4C2F24]"
                />
              </label>
            ))}

            <div className="flex flex-wrap gap-2 pt-2">
              {(['daily', 'weekly', 'monthly'] as const).map((cad) => (
                <button
                  key={cad}
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => handleRunAudit(cad)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#4C2F24]/20 bg-[#F7F1E8] px-3 py-1.5 text-xs font-medium text-[#4C2F24] hover:bg-[#E8D9C8]"
                >
                  <Play className="h-3 w-3" />
                  Run {cad}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-6 lg:col-span-6">
            <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
              Recent Automation Jobs
            </h3>
            <div className="mt-4 space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {data.jobs.map((job) => (
                <div key={job.id} className="rounded-lg bg-[#F7F1E8] p-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#4C2F24]">{job.jobName}</span>
                    <span className={job.status === 'completed' ? 'text-emerald-800' : 'text-red-700'}>
                      {job.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[#4C2F24]/75">{job.summary}</p>
                  <p className="font-mono-tabular mt-1 text-[10px] text-[#4C2F24]/55">
                    {new Date(job.startedAt).toLocaleString()} · {job.cadence} · attempts {job.attempts}/{job.maxRetries}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 11. ACTIVITY LOGS & VERSION HISTORY */}
      {subTab === 'logs' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5 lg:col-span-6">
            <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
              SEO Activity Logs
            </h3>
            <div className="mt-4 space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {data.auditLogs.length === 0 ? (
                <p className="text-xs text-[#4C2F24]/60">No activity recorded yet.</p>
              ) : (
                data.auditLogs.map((log) => (
                  <div key={log.id} className="border-b border-[#4C2F24]/10 pb-2.5 text-xs">
                    <p className="font-semibold text-[#4C2F24]">
                      {log.action.replace(/_/g, ' ')} · <span className="font-normal text-[#BD8A55]">{log.actor}</span>
                    </p>
                    <p className="mt-0.5 text-[#4C2F24]/75">{log.summary}</p>
                    <p className="font-mono-tabular mt-0.5 text-[10px] text-[#4C2F24]/50">
                      {new Date(log.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#4C2F24]/12 bg-white p-5 lg:col-span-6">
            <h3 className="font-display text-lg font-semibold text-[#4C2F24]">
              Version History &amp; Restore
            </h3>
            <div className="mt-4 space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
              {data.history.length === 0 ? (
                <p className="text-xs text-[#4C2F24]/60">
                  Metadata snapshots appear here automatically whenever AI or admins update a page.
                </p>
              ) : (
                data.history.map((h) => (
                  <div key={h.id} className="rounded-lg bg-[#F7F1E8] p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular font-semibold text-[#4C2F24]">
                        {h.path} · v{h.version}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await restoreSeoHistory(token, h.id);
                          if (!res.ok) notify('error', res.error);
                          else {
                            notify('success', `Restored previous metadata snapshot for ${h.path}.`);
                            await loadData();
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-[#4C2F24]/20 bg-white px-2 py-1 text-[11px] font-medium text-[#4C2F24] hover:bg-[#E8D9C8]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                    </div>
                    <p className="text-[#4C2F24]/75">{h.reason}</p>
                    <p className="font-mono-tabular text-[10px] text-[#4C2F24]/50">
                      {new Date(h.createdAt).toLocaleString()} · {h.actor}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Metadata Editor Modal */}
      {editingMeta && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <form
            onSubmit={handleSaveMetaEdit}
            className="w-full max-w-xl rounded-2xl bg-[#F7F1E8] p-6 text-[#4C2F24] shadow-xl space-y-4"
          >
            <h3 className="font-display text-xl font-semibold">
              Edit SEO Metadata — {editingMeta.page.name}
            </h3>
            <p className="font-mono-tabular text-xs text-[#4C2F24]/60">
              {editingMeta.page.path} · v{editingMeta.meta.version}
            </p>

            <div>
              <label className="block text-xs font-semibold">
                SEO Title ({editingMeta.meta.seoTitle.length} / 60 chars)
              </label>
              <input
                type="text"
                required
                value={editingMeta.meta.seoTitle}
                onChange={(e) =>
                  setEditingMeta({
                    ...editingMeta,
                    meta: { ...editingMeta.meta, seoTitle: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold">
                Meta Description ({editingMeta.meta.metaDescription.length} / 160 chars)
              </label>
              <textarea
                rows={3}
                required
                value={editingMeta.meta.metaDescription}
                onChange={(e) =>
                  setEditingMeta({
                    ...editingMeta,
                    meta: { ...editingMeta.meta, metaDescription: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold">H1 Heading</label>
                <input
                  type="text"
                  value={editingMeta.meta.h1Heading}
                  onChange={(e) =>
                    setEditingMeta({
                      ...editingMeta,
                      meta: { ...editingMeta.meta, h1Heading: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold">Primary Keyword</label>
                <input
                  type="text"
                  value={editingMeta.meta.primaryKeyword}
                  onChange={(e) =>
                    setEditingMeta({
                      ...editingMeta,
                      meta: { ...editingMeta.meta, primaryKeyword: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold">Primary Image ALT Text</label>
              <input
                type="text"
                value={editingMeta.meta.imageAlt}
                onChange={(e) =>
                  setEditingMeta({
                    ...editingMeta,
                    meta: { ...editingMeta.meta, imageAlt: e.target.value },
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMeta(null)}
                className="rounded-lg border border-[#4C2F24]/20 bg-white px-4 py-2 text-xs font-medium text-[#4C2F24]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyAction === 'save-meta'}
                className="rounded-lg bg-[#4C2F24] px-5 py-2 text-xs font-medium text-[#F7F1E8]"
              >
                Save &amp; Snapshot Version
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
