import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Lock, PenLine, Sparkles, X } from 'lucide-react';
import type { BlogPost } from '../types/seo';
import {
  fetchAdminStatus,
  loginAdmin,
  setupAdminPassword,
  type AdminAuthStatus,
} from '../utils/cafeApi';
import { createManualBlog, generateAiSeoBlog } from '../utils/seoApi';

interface CreateBlogModalProps {
  onClose: () => void;
  onPublished: (blog: BlogPost) => void;
  initialToken?: string | null;
}

const COVER_PRESETS = [
  {
    label: 'Cafe Interior',
    url: '/src/assets/images/hero_cafe_interior_1795844674319.jpg',
    alt: 'Warm sunlit interior at Cafe de Bella in Rajouri Garden',
  },
  {
    label: 'Velvet Cortado',
    url: '/src/assets/images/coffee_velvet_cortado_1795844674146.jpg',
    alt: 'Double ristretto cortado with silky micro-steamed milk',
  },
  {
    label: 'Pour Over',
    url: '/src/assets/images/coffee_pour_over_1796273421860.jpg',
    alt: 'Hand-poured single-origin coffee brewing into a glass server',
  },
  {
    label: 'Matcha Yuzu',
    url: '/src/assets/images/coffee_iced_matcha_yuzu_1795844674603.jpg',
    alt: 'Layered iced ceremonial matcha yuzu latte',
  },
  {
    label: 'Pistachio Croissant',
    url: '/src/assets/images/pastry_pistachio_croissant_1795844674766.jpg',
    alt: 'Fresh laminated pistachio croissant dusted with roasted nuts',
  },
  {
    label: 'Jaggery Cold Brew',
    url: '/src/assets/images/jaggery_cold_brew_1796273588689.jpg',
    alt: 'Chilled glass of slow-steeped jaggery cold brew over ice',
  },
];

const BLOG_CATEGORIES = [
  'Coffee Guides',
  'Brewing Methods',
  'Cafe Culture',
  'Recipes & Pairings',
  'Tea & Matcha',
  'Desserts & Snacks',
];

function previewSlug(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 7)
      .join('-') || 'your-article-slug'
  );
}

export function CreateBlogModal({ onClose, onPublished, initialToken = null }: CreateBlogModalProps) {
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [token, setToken] = useState<string | null>(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [mode, setMode] = useState<'manual' | 'ai'>('manual');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Coffee Guides');
  const [authorName, setAuthorName] = useState('Hitesh Kumar');
  const [primaryKeyword, setPrimaryKeyword] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState(COVER_PRESETS[0].url);
  const [imageAlt, setImageAlt] = useState(COVER_PRESETS[0].alt);

  const [aiTopic, setAiTopic] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdminStatus().then((status) => {
      if (active) setAuthStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const slug = useMemo(() => previewSlug(title), [title]);
  const effectiveMetaLength = useMemo(() => {
    if (metaDescription.trim()) return metaDescription.trim().length;
    const firstLine = content.trim().split('\n')[0] ?? '';
    return Math.min(158, firstLine.length);
  }, [content, metaDescription]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const needsSetup = authStatus?.mode === 'server' && !authStatus.configured;
    if (needsSetup) {
      if (password.length < 8) {
        setAuthError('Choose a password of at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    }
    setAuthLoading(true);
    try {
      const res = needsSetup
        ? await setupAdminPassword(password)
        : await loginAdmin(password);
      if (!res.ok) {
        setAuthError(res.error);
        return;
      }
      setToken(res.token);
      setPassword('');
      setConfirmPassword('');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleManualPublish = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await createManualBlog(token, {
        title,
        content,
        category,
        authorName,
        primaryKeyword: primaryKeyword.trim() || undefined,
        metaDescription: metaDescription.trim() || undefined,
        imageUrl,
        imageAlt: imageAlt.trim() || undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onPublished(res.data.blog);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAiPublish = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await generateAiSeoBlog(token, {
        topic: aiTopic.trim() || undefined,
        category,
        authorName,
        publishImmediately: true,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onPublished(res.data.blog);
    } finally {
      setSubmitting(false);
    }
  };

  const needsSetup = authStatus?.mode === 'server' && !authStatus.configured;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Create a blog post"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#4C2F24]/15 bg-[#F7F1E8] p-6 text-[#4C2F24] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#4C2F24]/12 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#BD8A55]">
              Cafe de Bella Journal
            </p>
            <h2 className="font-display mt-1 text-2xl font-semibold text-[#4C2F24]">
              {!token ? 'Owner Sign-In Required' : 'Write & Publish a Blog Post'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#4C2F24]/15 bg-white text-[#4C2F24] hover:border-[#4C2F24]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {authStatus?.mode === 'static' ? (
          <div className="mt-5 rounded-xl border border-[#4C2F24]/12 bg-white p-6 text-sm leading-relaxed text-[#4C2F24]/80">
            Publishing new blog posts requires the Node.js server backend (available automatically
            here and on Hostinger Node.js Web App hosting).
          </div>
        ) : !token ? (
          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            <p className="text-sm leading-relaxed text-[#4C2F24]/80">
              {needsSetup
                ? 'Set your owner admin password once to publish articles directly to the Journal.'
                : 'Enter your admin password so only you can publish new articles to Cafe de Bella.'}
            </p>

            <div>
              <label htmlFor="blog-auth-pw" className="block text-xs font-semibold text-[#4C2F24]">
                {needsSetup ? 'Create Admin Password' : 'Admin Password'}
              </label>
              <input
                id="blog-auth-pw"
                type="password"
                required
                autoFocus
                minLength={needsSetup ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={needsSetup ? 'At least 8 characters' : 'Enter password'}
                className="mt-1.5 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2.5 text-sm text-[#4C2F24] focus:border-[#BD8A55] focus:outline-none"
              />
            </div>

            {needsSetup && (
              <div>
                <label htmlFor="blog-auth-confirm" className="block text-xs font-semibold text-[#4C2F24]">
                  Confirm Password
                </label>
                <input
                  id="blog-auth-confirm"
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2.5 text-sm text-[#4C2F24] focus:border-[#BD8A55] focus:outline-none"
                />
              </div>
            )}

            {authError && (
              <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#4C2F24] py-2.5 text-sm font-medium text-[#F7F1E8] hover:bg-[#3A231A] disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>{authLoading ? 'Verifying...' : needsSetup ? 'Set Password & Continue' : 'Unlock Blog Editor'}</span>
            </button>
          </form>
        ) : (
          <div className="mt-5 space-y-5">
            <div className="inline-flex rounded-lg border border-[#4C2F24]/15 bg-white p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('manual');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
                  mode === 'manual' ? 'bg-[#4C2F24] text-[#F7F1E8]' : 'text-[#4C2F24]/75'
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Write Manually
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('ai');
                  setError(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium ${
                  mode === 'ai' ? 'bg-[#4C2F24] text-[#F7F1E8]' : 'text-[#4C2F24]/75'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate with AI
              </button>
            </div>

            {mode === 'manual' ? (
              <form onSubmit={handleManualPublish} className="space-y-4">
                <div>
                  <label htmlFor="blog-title" className="block text-xs font-semibold">
                    Article Title
                  </label>
                  <input
                    id="blog-title"
                    type="text"
                    required
                    minLength={4}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. How to Brew Iced Latte at Home"
                    className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2 text-sm focus:border-[#BD8A55] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="blog-cat" className="block text-xs font-semibold">
                      Category
                    </label>
                    <select
                      id="blog-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    >
                      {BLOG_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="blog-author" className="block text-xs font-semibold">
                      Author
                    </label>
                    <input
                      id="blog-author"
                      type="text"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      list="cdb-authors"
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    />
                    <datalist id="cdb-authors">
                      <option value="Hitesh Kumar" />
                      <option value="Aarnav Sharma" />
                      <option value="Bela Sharma" />
                    </datalist>
                  </div>
                </div>

                <div>
                  <label htmlFor="blog-body" className="block text-xs font-semibold">
                    Article Content
                  </label>
                  <textarea
                    id="blog-body"
                    required
                    minLength={40}
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={`Write your paragraphs here. Leave a blank line between paragraphs.\n\n## Add a Subheading Like This\n\nShare brewing tips, flavors, or pairing notes.`}
                    className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#BD8A55] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="blog-kw" className="block text-xs font-semibold">
                      Focus Keyword (optional)
                    </label>
                    <input
                      id="blog-kw"
                      type="text"
                      value={primaryKeyword}
                      onChange={(e) => setPrimaryKeyword(e.target.value)}
                      placeholder="Auto-detected from title"
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="blog-meta" className="block text-xs font-semibold">
                      Meta Description (optional)
                    </label>
                    <input
                      id="blog-meta"
                      type="text"
                      maxLength={160}
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                      placeholder="Auto-generated from opening lines"
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold">Cover Photo</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => {
                          setImageUrl(preset.url);
                          setImageAlt(preset.alt);
                        }}
                        className={`overflow-hidden rounded-lg border-2 transition-all ${
                          imageUrl === preset.url ? 'border-[#4C2F24]' : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                        title={preset.label}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-white border border-[#4C2F24]/10 p-3.5 text-xs space-y-1">
                  <p className="font-semibold text-[#4C2F24]">Automatic SEO Preview</p>
                  <p className="font-mono-tabular text-[11px] text-[#4C2F24]/65">
                    URL: /blog/{slug} · Title {title.length} chars · Meta {effectiveMetaLength}/160 chars
                  </p>
                  <p className="text-[11px] text-[#4C2F24]/65">
                    Internal links, Schema.org BlogPosting markup, image ALT text, and sitemap entry
                    are added automatically on publish.
                  </p>
                </div>

                {error && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-[#4C2F24]/20 bg-white px-4 py-2.5 text-xs font-medium text-[#4C2F24]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#4C2F24] px-5 py-2.5 text-xs font-medium text-[#F7F1E8] hover:bg-[#3A231A] disabled:opacity-60"
                  >
                    {submitting ? 'Publishing...' : 'Publish to Journal'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAiPublish} className="space-y-4">
                <p className="text-xs leading-relaxed text-[#4C2F24]/80">
                  Automatically writes an original coffee article, runs keyword research, sets SEO
                  title &amp; meta description, adds internal links and Schema.org markup, and
                  publishes it to your Journal. Requires <span className="font-mono-tabular font-semibold">GEMINI_API_KEY</span> set on your server.
                </p>

                <div>
                  <label htmlFor="ai-blog-topic" className="block text-xs font-semibold">
                    Topic (optional — leave blank for automatic selection)
                  </label>
                  <input
                    id="ai-blog-topic"
                    type="text"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    placeholder="e.g. Best iced coffee pairings for Delhi summers"
                    className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3.5 py-2 text-sm focus:border-[#BD8A55] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ai-blog-cat" className="block text-xs font-semibold">
                      Category
                    </label>
                    <select
                      id="ai-blog-cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    >
                      {BLOG_CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ai-blog-author" className="block text-xs font-semibold">
                      Author
                    </label>
                    <input
                      id="ai-blog-author"
                      type="text"
                      value={authorName}
                      onChange={(e) => setAuthorName(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[#4C2F24]/20 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                    {error}
                  </p>
                )}

                <div className="flex justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-[#4C2F24]/20 bg-white px-4 py-2.5 text-xs font-medium text-[#4C2F24]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#BD8A55] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#A67543] disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{submitting ? 'Generating...' : 'Generate & Publish'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
