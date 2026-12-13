import { useEffect } from 'react';
import { ALL_TOOLS, CATEGORIES, LEGAL_DOCS } from '../lib/catalog';

function fitTitle(raw: string, suffix = ' | Solviqua'): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  const full = clean.toLowerCase().includes('solviqua') ? clean : `${clean}${suffix}`;
  if (full.length <= 60) return full;
  const maxBase = Math.max(18, 60 - suffix.length - 1);
  return `${clean.slice(0, maxBase).trim()}…${suffix}`;
}

function fitDescription(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (clean.length >= 120 && clean.length <= 155) return clean;
  if (clean.length > 155) return `${clean.slice(0, 154).trim()}…`;
  const pad = ' Self-hosted, zero-tracking utility workspace with real-time SSE telemetry and instant artifact handoff.';
  const combined = `${clean}${pad}`;
  return combined.length <= 155 ? combined : `${combined.slice(0, 154).trim()}…`;
}

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(schemas: Array<Record<string, unknown>>) {
  document.head.querySelectorAll('script[data-solviqua-seo="jsonld"]').forEach((n) => n.remove());
  for (const schema of schemas) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-solviqua-seo', 'jsonld');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  }
}

export function usePageSeo(pathname: string) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const host = window.location.hostname;
    const isDevOrPreview =
      import.meta.env.DEV ||
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host.endsWith('.run.app');
    const origin = isDevOrPreview ? window.location.origin : 'https://solviqua.vercel.app';
    const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
    const canonical = `${origin}${cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '')}`;
    const ogImage = `${origin}/og-card.png`;

    let title = fitTitle('Solviqua — 600 Self-Hosted Interactive Utility Tools');
    let description = fitDescription(
      'Run 600 interactive utility tools across 30 categories with live SSE telemetry, instant handoff, PWA offline support, and zero tracking.'
    );
    let robots = 'index, follow';
    let schemas: Array<Record<string, unknown>> = [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: 'Solviqua',
        url: `${origin}/`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        description,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Solviqua',
        url: `${origin}/`,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${origin}/?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ];

    if (cleanPath === '/categories') {
      title = fitTitle('30 Tool Categories & 600 Live Workspaces');
      description = fitDescription(
        'Browse all 30 Solviqua utility categories spanning AI visuals, PDF compression, technical SEO, security, code, finance, and science.'
      );
      schemas = [
        {
          '@context': 'https://schema.org',
          '@type': 'CollectionPage',
          name: 'Solviqua Category Directory',
          url: canonical,
          description,
        },
        {
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
            { '@type': 'ListItem', position: 2, name: 'Categories', item: canonical },
          ],
        },
      ];
    } else if (cleanPath.startsWith('/category/')) {
      const slug = decodeURIComponent(cleanPath.slice('/category/'.length));
      const cat = CATEGORIES.find((c) => c.slug === slug);
      if (cat) {
        const catTools = ALL_TOOLS.filter((t) => t.category === cat.slug);
        title = fitTitle(`${cat.name} (${catTools.length} Live Tools)`);
        description = fitDescription(`${cat.tagline} ${cat.description}`);
        schemas = [
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: cat.name,
            url: canonical,
            description,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              { '@type': 'ListItem', position: 2, name: 'Categories', item: `${origin}/categories` },
              { '@type': 'ListItem', position: 3, name: cat.name, item: canonical },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: `${cat.name} Tools`,
            numberOfItems: catTools.length,
            itemListElement: catTools.map((tool, i) => ({
              '@type': 'ListItem',
              position: i + 1,
              name: tool.name,
              url: `${origin}/tool/${tool.id}`,
            })),
          },
        ];
      }
    } else if (cleanPath.startsWith('/tool/')) {
      const toolId = decodeURIComponent(cleanPath.slice('/tool/'.length));
      const tool = ALL_TOOLS.find((t) => t.id === toolId);
      if (tool) {
        const cat = CATEGORIES.find((c) => c.slug === tool.category);
        title = fitTitle(`${tool.name} — Free Online Tool`);
        description = fitDescription(`${tool.shortPitch} Part of ${cat?.name || 'Solviqua'}.`);
        schemas = [
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: tool.name,
            url: canonical,
            applicationCategory: cat?.name || 'UtilitiesApplication',
            operatingSystem: 'Any',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            description,
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: cat?.name || 'Categories',
                item: cat ? `${origin}/category/${cat.slug}` : `${origin}/categories`,
              },
              { '@type': 'ListItem', position: 3, name: tool.name, item: canonical },
            ],
          },
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: `What does ${tool.name} do?`,
                acceptedAnswer: { '@type': 'Answer', text: tool.shortPitch },
              },
              {
                '@type': 'Question',
                name: `Are files uploaded to ${tool.name} kept private?`,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Every job executes inside an isolated temporary workspace with zero analytics tracking and automatic 60-minute cleanup.',
                },
              },
              {
                '@type': 'Question',
                name: `Can I pass ${tool.name} results to another tool?`,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Use the Continue With Companion Tool bar after completion to pipe outputs directly into compatible workspaces with zero re-uploading.',
                },
              },
            ],
          },
        ];
      }
    } else if (cleanPath === '/docs-guide') {
      title = fitTitle('Platform Architecture & Self-Hosted Guide');
      description = fitDescription(
        'Explore Solviqua workspace modes, real-time SSE telemetry, zero-reupload handoffs, security guardrails, and runtime engine inventory.'
      );
      schemas = [
        {
          '@context': 'https://schema.org',
          '@type': 'TechArticle',
          headline: 'Solviqua Architecture & Self-Hosted Guide',
          url: canonical,
          description,
        },
      ];
    } else if (cleanPath.startsWith('/legal/')) {
      const slug = decodeURIComponent(cleanPath.slice('/legal/'.length));
      const doc = LEGAL_DOCS[slug] || LEGAL_DOCS.privacy;
      title = fitTitle(`${doc.title} — Solviqua Legal`);
      description = fitDescription(doc.summary);
      schemas = [
        {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: doc.title,
          url: canonical,
          description,
        },
      ];
    } else if (cleanPath === '/offline') {
      title = fitTitle('Offline Mode — Cached Shell Ready');
      description = fitDescription(
        'You are currently offline. Solviqua PWA shell remains available and live server tools resume automatically once reconnected.'
      );
      robots = 'noindex, follow';
      schemas = [];
    }

    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', robots);
    upsertCanonical(canonical);
    upsertMeta('property', 'og:site_name', 'Solviqua');
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonical);
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);
    upsertJsonLd(schemas);
  }, [pathname]);
}
