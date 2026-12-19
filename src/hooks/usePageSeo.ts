import { useEffect } from 'react';
import { fetchPublicPageSeoMeta } from '../utils/seoApi';
import { getPathForPage, PAGE_TITLES, type AppPage } from '../utils/navigation';

function upsertMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string): void {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(data: Record<string, unknown> | Record<string, unknown>[] | null): void {
  const existing = document.getElementById('cdb-seo-jsonld');
  if (!data || (Array.isArray(data) && data.length === 0)) {
    existing?.remove();
    return;
  }
  let script = existing as HTMLScriptElement | null;
  if (!script) {
    script = document.createElement('script');
    script.id = 'cdb-seo-jsonld';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

export function usePageSeo(page: AppPage, blogSlug: string | null): void {
  useEffect(() => {
    const path = getPathForPage(page, blogSlug ?? undefined);

    if (page === 'admin') {
      document.title = PAGE_TITLES.admin;
      upsertMeta('name', 'robots', 'noindex,nofollow');
      upsertMeta('name', 'description', 'Private Cafe de Bella management portal.');
      upsertJsonLd(null);
      return;
    }

    // Immediate title fallback while live server SEO meta loads
    document.title = PAGE_TITLES[page];
    upsertMeta('name', 'robots', 'index,follow');
    upsertCanonical(`${window.location.origin}${path}`);

    let active = true;
    fetchPublicPageSeoMeta(path).then((meta) => {
      if (!active || !meta) return;
      document.title = meta.seoTitle;
      upsertMeta('name', 'description', meta.metaDescription);
      upsertMeta('name', 'robots', meta.robotsDirective);
      upsertMeta('property', 'og:title', meta.ogTitle);
      upsertMeta('property', 'og:description', meta.ogDescription);
      upsertMeta('property', 'og:type', meta.ogType);
      upsertMeta('name', 'twitter:title', meta.ogTitle);
      upsertMeta('name', 'twitter:description', meta.ogDescription);
      upsertCanonical(meta.canonicalUrl || `${window.location.origin}${path}`);
      upsertJsonLd(meta.schemaJsonLd);
    });

    return () => {
      active = false;
    };
  }, [page, blogSlug]);
}
