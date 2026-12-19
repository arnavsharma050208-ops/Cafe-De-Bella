import type {
  BlogPost,
  JobCadence,
  PublicPageSeoMeta,
  SeoAutomationJob,
  SeoAutomationSettings,
  SeoDashboardPayload,
  SeoIntent,
  SeoIssue,
  SeoKeyword,
  SeoMetadata,
} from '../types/seo';

function authHeaders(token: string | null): HeadersInit {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function readJson<T>(res: Response): Promise<{ ok: true; data: T } | { ok: false; error: string; status: number }> {
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    const errMsg =
      body && typeof body === 'object' && 'error' in body && typeof (body as { error: unknown }).error === 'string'
        ? (body as { error: string }).error
        : `Request failed (HTTP ${res.status}).`;
    return { ok: false, error: errMsg, status: res.status };
  }
  return { ok: true, data: body as T };
}

export async function fetchPublicBlogs(category?: string, q?: string): Promise<BlogPost[]> {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (q && q.trim()) params.set('q', q.trim());
  const url = params.toString() ? `/api/blogs?${params.toString()}` : '/api/blogs';
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = (await res.json()) as { blogs?: BlogPost[] };
  return Array.isArray(data.blogs) ? data.blogs : [];
}

export async function fetchPublicBlogBySlug(
  slug: string
): Promise<{ blog: BlogPost; related: BlogPost[] } | null> {
  const res = await fetch(`/api/blogs/${encodeURIComponent(slug)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { blog?: BlogPost; related?: BlogPost[] };
  if (!data.blog) return null;
  return { blog: data.blog, related: Array.isArray(data.related) ? data.related : [] };
}

export async function fetchPublicPageSeoMeta(path: string): Promise<PublicPageSeoMeta | null> {
  try {
    const res = await fetch(`/api/seo/page-meta?path=${encodeURIComponent(path)}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { meta?: PublicPageSeoMeta };
    return data.meta ?? null;
  } catch {
    return null;
  }
}

export async function fetchSeoDashboard(token: string | null) {
  const res = await fetch('/api/seo/dashboard', { headers: authHeaders(token) });
  return readJson<SeoDashboardPayload>(res);
}

export async function runSeoWebsiteAudit(token: string | null, cadence: JobCadence = 'manual') {
  const res = await fetch('/api/seo/automation/run', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ cadence }),
  });
  return readJson<{ job: SeoAutomationJob }>(res);
}

export async function generateAiSeoBlog(
  token: string | null,
  input: { topic?: string; category?: string; authorName?: string; publishImmediately?: boolean }
) {
  const res = await fetch('/api/seo/generate-blog', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  return readJson<{ blog: BlogPost; job: SeoAutomationJob }>(res);
}

export async function createManualBlog(
  token: string | null,
  input: {
    title: string;
    content: string;
    category?: string;
    authorName?: string;
    primaryKeyword?: string;
    metaDescription?: string;
    imageUrl?: string;
    imageAlt?: string;
  }
) {
  const res = await fetch('/api/seo/blogs', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(input),
  });
  return readJson<{ blog: BlogPost }>(res);
}

export async function reoptimizeBlog(token: string | null, blogId: string) {
  const res = await fetch('/api/seo/optimize-blog', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ blogId }),
  });
  return readJson<{ blog: BlogPost }>(res);
}

export async function updateBlogStatus(
  token: string | null,
  blogId: string,
  payload: { status?: 'published' | 'review_queue' | 'draft'; seoTitle?: string; metaDescription?: string }
) {
  const res = await fetch(`/api/seo/blogs/${encodeURIComponent(blogId)}`, {
    method: 'PATCH',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return readJson<{ blog: BlogPost }>(res);
}

export async function deleteBlogPost(token: string | null, blogId: string) {
  const res = await fetch(`/api/seo/blogs/${encodeURIComponent(blogId)}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return readJson<{ ok: boolean }>(res);
}

export async function optimizePageWithAi(token: string | null, pageId: string) {
  const res = await fetch('/api/seo/audit-page', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify({ pageId }),
  });
  return readJson<{ metadata: SeoMetadata; summary: string }>(res);
}

export async function savePageMetadata(
  token: string | null,
  pageId: string,
  payload: {
    seoTitle: string;
    metaDescription: string;
    h1Heading: string;
    primaryKeyword: string;
    imageAlt: string;
  }
) {
  const res = await fetch(`/api/seo/metadata/${encodeURIComponent(pageId)}`, {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return readJson<{ metadata: SeoMetadata }>(res);
}

export async function applySeoIssue(token: string | null, issueId: string) {
  const res = await fetch(`/api/seo/issues/${encodeURIComponent(issueId)}/apply`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  return readJson<{ issue: SeoIssue }>(res);
}

export async function dismissSeoIssue(token: string | null, issueId: string) {
  const res = await fetch(`/api/seo/issues/${encodeURIComponent(issueId)}/dismiss`, {
    method: 'PATCH',
    headers: authHeaders(token),
  });
  return readJson<{ issue: SeoIssue }>(res);
}

export async function addSeoKeyword(
  token: string | null,
  payload: { keyword: string; intent: SeoIntent; role: SeoKeyword['role']; assignedPageId?: string }
) {
  const res = await fetch('/api/seo/keywords', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return readJson<{ keyword: SeoKeyword }>(res);
}

export async function restoreSeoHistory(token: string | null, historyId: string) {
  const res = await fetch(`/api/seo/history/${encodeURIComponent(historyId)}/restore`, {
    method: 'POST',
    headers: authHeaders(token),
  });
  return readJson<{ ok: boolean; metadata: SeoMetadata }>(res);
}

export async function updateSeoAutomationSettings(
  token: string | null,
  payload: Partial<SeoAutomationSettings>
) {
  const res = await fetch('/api/seo/automation/settings', {
    method: 'POST',
    headers: authHeaders(token),
    body: JSON.stringify(payload),
  });
  return readJson<{ settings: SeoAutomationSettings }>(res);
}

export async function exportSeoPerformanceCsv(token: string | null): Promise<void> {
  const res = await fetch('/api/seo/performance/export', { headers: authHeaders(token) });
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cafe-de-bella-seo-performance.csv';
  a.click();
  URL.revokeObjectURL(url);
}
