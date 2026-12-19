import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock, Search } from 'lucide-react';
import type { BlogPost } from '../types/seo';
import { fetchPublicBlogs } from '../utils/seoApi';
import type { AppPage } from '../utils/navigation';

interface BlogListPageProps {
  onNavigate: (page: AppPage, blogSlug?: string) => void;
}

export function BlogListPage({ onNavigate }: BlogListPageProps) {
  const [blogs, setBlogs] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  useEffect(() => {
    let active = true;
    fetchPublicBlogs()
      .then((list) => {
        if (!active) return;
        setBlogs(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const b of blogs) set.add(b.category);
    return Array.from(set);
  }, [blogs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return blogs.filter((b) => {
      if (activeCategory !== 'All' && b.category !== activeCategory) return false;
      if (q) {
        const hay = [b.title, b.excerpt, b.primaryKeyword, b.topicTag].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [blogs, activeCategory, search]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 lg:py-16">
      <div className="max-w-3xl">
        <p className="text-xs font-medium tracking-wide text-[#B80C0C] uppercase">
          Cafe de Bella Journal
        </p>
        <h1 className="font-display mt-2 text-4xl font-semibold tracking-tight text-zinc-900 sm:text-5xl">
          The Cafe de Bella Coffee Journal
        </h1>
        <p className="mt-4 text-base leading-relaxed text-zinc-600">
          Brewing guides, espresso ratio explainers, botanical tea notes, and bakery pairings
          crafted from our coffee bar in Rajouri Garden, New Delhi.
        </p>
      </div>

      <div className="mt-10 flex flex-col gap-4 border-b border-zinc-900/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeCategory === cat
                  ? 'bg-[#4C2F24] text-[#F7F1E8]'
                  : 'text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search coffee guides..."
            aria-label="Search blog articles"
            className="w-full rounded-lg border border-zinc-900/15 bg-white py-2 pl-9 pr-3 text-sm text-zinc-900 focus:border-[#B80C0C] focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-zinc-500">Loading articles...</div>
      ) : filtered.length === 0 ? (
        <div className="my-12 rounded-xl border border-zinc-900/10 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-7 w-7 text-[#BD8A55]" aria-hidden="true" />
          <h2 className="font-display mt-4 text-2xl font-semibold text-zinc-900">
            {blogs.length === 0 ? 'Fresh stories are brewing' : 'No articles match your search'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-zinc-600">
            {blogs.length === 0
              ? 'Published guides generated and approved through the Admin SEO Engine will appear here automatically.'
              : 'Try clearing your search term or selecting All categories.'}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="/menu"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('menu');
              }}
              className="rounded-lg bg-[#4C2F24] px-5 py-2.5 text-sm font-medium text-[#F7F1E8] hover:bg-[#3A231A]"
            >
              Explore Our Menu
            </a>
            <a
              href="/reserve"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('reserve');
              }}
              className="rounded-lg border border-zinc-900/15 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 hover:border-[#4C2F24]"
            >
              Reserve a Table
            </a>
          </div>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((post) => (
            <article
              key={post.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-zinc-900/10 bg-white transition-colors hover:border-[#BD8A55]"
            >
              <a
                href={`/blog/${post.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('blog-post', post.slug);
                }}
                className="aspect-[16/10] w-full overflow-hidden bg-[#E8D9C8]"
              >
                <img
                  src={post.image.url}
                  alt={post.image.alt}
                  width={post.image.width}
                  height={post.image.height}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </a>
              <div className="flex flex-1 flex-col p-6">
                <p className="text-xs font-medium text-[#4C2F24]/80">
                  {post.category} · {post.searchIntent}
                </p>
                <h2 className="font-display mt-2 text-xl font-semibold leading-snug text-zinc-900">
                  <a
                    href={`/blog/${post.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('blog-post', post.slug);
                    }}
                    className="hover:text-[#B80C0C]"
                  >
                    {post.title}
                  </a>
                </h2>
                <p className="mt-2.5 flex-1 text-sm leading-relaxed text-zinc-600">
                  {post.excerpt}
                </p>
                <div className="mt-5 flex items-center justify-between border-t border-zinc-900/10 pt-4 text-xs text-zinc-500">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {post.readingTimeMinutes} min read
                  </span>
                  <a
                    href={`/blog/${post.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('blog-post', post.slug);
                    }}
                    className="inline-flex items-center gap-1 font-medium text-[#B80C0C] hover:underline"
                  >
                    Read article
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

    </div>
  );
}
