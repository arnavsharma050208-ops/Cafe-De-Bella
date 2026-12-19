import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, Clock } from 'lucide-react';
import type { BlogPost } from '../types/seo';
import { fetchPublicBlogBySlug } from '../utils/seoApi';
import type { AppPage } from '../utils/navigation';

interface BlogPostPageProps {
  slug: string;
  onNavigate: (page: AppPage, blogSlug?: string) => void;
}

export function BlogPostPage({ slug, onNavigate }: BlogPostPageProps) {
  const [blog, setBlog] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicBlogBySlug(slug)
      .then((res) => {
        if (!active) return;
        setBlog(res?.blog ?? null);
        setRelated(res?.related ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleInternalLink = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!href.startsWith('/')) return;
    e.preventDefault();
    if (href === '/') onNavigate('home');
    else if (href.startsWith('/menu')) onNavigate('menu');
    else if (href === '/compare') onNavigate('compare');
    else if (href === '/reserve') onNavigate('reserve');
    else if (href === '/story') onNavigate('story');
    else if (href.startsWith('/contact')) onNavigate('contact');
    else if (href === '/blog') onNavigate('blog');
    else if (href.startsWith('/blog/')) onNavigate('blog-post', href.slice(6));
    else if (href === '/privacy') onNavigate('privacy');
    else if (href === '/terms') onNavigate('terms');
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center text-sm text-zinc-500">
        Loading article...
      </div>
    );
  }

  if (!blog) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-zinc-900">Article not found</h1>
        <p className="mt-3 text-sm text-zinc-600">
          This coffee guide may still be in review or has been unpublished.
        </p>
        <a
          href="/blog"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('blog');
          }}
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#4C2F24] px-5 py-2.5 text-sm font-medium text-[#F7F1E8]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Coffee Journal
        </a>
      </div>
    );
  }

  const publishedDate = blog.originalPublishedAt || blog.publishedAt || blog.createdAt;
  const modifiedDate = blog.lastModifiedAt || publishedDate;

  return (
    <article className="mx-auto max-w-4xl px-6 py-10 lg:py-14">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="text-xs text-zinc-500">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <a
              href="/"
              onClick={(e) => handleInternalLink(e, '/')}
              className="hover:text-zinc-900"
            >
              Home
            </a>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <a
              href="/blog"
              onClick={(e) => handleInternalLink(e, '/blog')}
              className="hover:text-zinc-900"
            >
              Blog
            </a>
          </li>
          <li aria-hidden="true">/</li>
          <li className="text-zinc-800 truncate max-w-[260px]">{blog.title}</li>
        </ol>
      </nav>

      <header className="mt-6">
        <p className="text-xs font-medium text-[#B80C0C]">
          {blog.category} · {blog.topicTag}
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold leading-tight tracking-tight text-zinc-900 sm:text-5xl">
          {blog.h1Heading}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-zinc-600">{blog.excerpt}</p>

        <div className="mt-5 flex flex-wrap items-center gap-4 border-y border-zinc-900/10 py-3.5 text-xs text-zinc-600">
          <span className="font-medium text-zinc-900">By {blog.authorName}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular">
            <Calendar className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            Published {new Date(publishedDate).toLocaleDateString()}
          </span>
          {modifiedDate.slice(0, 10) !== publishedDate.slice(0, 10) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                Updated {new Date(modifiedDate).toLocaleDateString()}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1.5 font-mono-tabular">
            <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            {blog.readingTimeMinutes} min read
          </span>
        </div>
      </header>

      <figure className="mt-8 overflow-hidden rounded-xl border border-zinc-900/10 bg-[#E8D9C8]">
        <img
          src={blog.image.url}
          alt={blog.image.alt}
          width={blog.image.width}
          height={blog.image.height}
          referrerPolicy="no-referrer"
          className="aspect-[16/9] w-full object-cover"
        />
        <figcaption className="px-4 py-2.5 text-xs text-zinc-600 bg-white border-t border-zinc-900/10">
          {blog.image.alt}
        </figcaption>
      </figure>

      {/* Structured Safe React Content Body (Single H1 -> H2/H3) */}
      <div className="mt-10 space-y-8 text-[15px] leading-relaxed text-zinc-800">
        {blog.sections.map((section, idx) => (
          <section key={`${section.heading}-${idx}`} className="space-y-4">
            {section.level === 3 ? (
              <h3 className="font-display text-xl font-semibold text-zinc-900">
                {section.heading}
              </h3>
            ) : (
              <h2 className="font-display text-2xl font-semibold text-zinc-900 sm:text-3xl">
                {section.heading}
              </h2>
            )}

            {section.paragraphs.map((p, pIdx) => (
              <p key={pIdx}>{p}</p>
            ))}

            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc space-y-2 pl-5 text-zinc-700">
                {section.bullets.map((b, bIdx) => (
                  <li key={bIdx}>{b}</li>
                ))}
              </ul>
            )}

            {section.image && (
              <figure className="my-6 overflow-hidden rounded-xl border border-zinc-900/10 bg-[#E8D9C8]">
                <img
                  src={section.image.url}
                  alt={section.image.alt}
                  width={section.image.width ?? 1200}
                  height={section.image.height ?? 675}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="aspect-[16/9] w-full object-cover"
                />
                {(section.image.caption || section.image.alt) && (
                  <figcaption className="border-t border-zinc-900/10 bg-white px-4 py-2 text-xs text-zinc-600">
                    {section.image.caption || section.image.alt}
                  </figcaption>
                )}
              </figure>
            )}

            {section.links && section.links.length > 0 && (
              <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-sm">
                {section.links.map((l, lIdx) => (
                  <a
                    key={lIdx}
                    href={l.href}
                    onClick={(e) => handleInternalLink(e, l.href)}
                    className="inline-flex items-center gap-1 font-medium text-[#B80C0C] hover:underline"
                  >
                    <span>{l.anchor}</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>

      {/* Contextual Links Section */}
      {blog.internalLinks.length > 0 && (
        <aside className="mt-12 rounded-xl border border-zinc-900/10 bg-[#F7F1E8] p-6">
          <h2 className="font-display text-lg font-semibold text-[#4C2F24]">
            Continue Exploring Cafe de Bella
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {blog.internalLinks.map((link, idx) => (
              <a
                key={`${link.href}-${idx}`}
                href={link.href}
                onClick={(e) => handleInternalLink(e, link.href)}
                className="flex items-center justify-between rounded-lg border border-[#4C2F24]/15 bg-white px-4 py-3 text-sm font-medium text-[#4C2F24] hover:border-[#BD8A55]"
              >
                <span>{link.anchor}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#BD8A55]" aria-hidden="true" />
              </a>
            ))}
          </div>
        </aside>
      )}

      {related.length > 0 && (
        <section className="mt-14 border-t border-zinc-900/10 pt-10">
          <h2 className="font-display text-2xl font-semibold text-zinc-900">More from the Journal</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
            {related.map((item) => (
              <a
                key={item.id}
                href={`/blog/${item.slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('blog-post', item.slug);
                }}
                className="group rounded-xl border border-zinc-900/10 bg-white p-4 hover:border-[#BD8A55]"
              >
                <p className="text-[11px] font-medium text-[#4C2F24]/70">{item.category}</p>
                <h3 className="font-display mt-1.5 text-base font-semibold leading-snug text-zinc-900 group-hover:text-[#B80C0C]">
                  {item.title}
                </h3>
              </a>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
