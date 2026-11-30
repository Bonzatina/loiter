import { SITES, type Site } from './cities'
import type { Lang } from './lang'
import { loadWikiPages, areaKey } from './wiki'
import { esc } from './html'
import { citiesUrl, homeUrl, aboutUrl, projectAboutUrl, wikiUrl } from './routes'

// ── What a search engine is told ─────────────────────────────────────────────
// Deliberately basic: which URL a page should be indexed under, which URL holds
// the same page in the other language, one sentence of description on object
// pages, a sitemap and a robots.txt. Nothing here tries to win traffic; it only
// stops the site from describing itself wrongly — one page under nine addresses,
// Russian text under an English one.

/** Public origin of the site, no trailing slash; empty when not configured. */
export const SITE_URL = (process.env.SITE_URL ?? '').replace(/\/+$/, '')

/** Path → absolute URL. Stays a path where `SITE_URL` is unset — local work. */
export const absoluteUrl = (urlPath: string, origin: string = SITE_URL): string =>
  `${origin}${urlPath}`

export interface Seo {
  /** Path of the address this page should be indexed under. */
  canonical: string
  /** The same page in both languages. Omitted when only one of them exists. */
  alternates?: { ru: string; en: string }
  /** One or two sentences of plain text. */
  description?: string
}

/** A page that exists in both languages at parallel addresses. */
export function seoBothLangs(lang: Lang, url: (lang: Lang) => string): Seo {
  return { canonical: url(lang), alternates: { ru: url('ru'), en: url('en') } }
}

/**
 * An object page. Two things can make its indexed address differ from the one that
 * was asked for. A page shown on several sites of one subproject has a single
 * owning site (`owner`, see below). And `/en/…` without an English file serves the
 * Russian text, which belongs to the Russian address: `shown` is the language of
 * the text actually sent, and with one language there are no alternates to name.
 * `slug` is the file's own spelling, so `/berlin/hauptbahnhof` and
 * `/berlin/Hauptbahnhof` do not count as two pages.
 */
export function seoForPage(p: {
  owner: string
  slug: string
  shown: Lang
  hasEn: boolean
  description?: string
}): Seo {
  const at = (lang: Lang): string => wikiUrl(p.owner, p.slug, lang)
  return {
    canonical: at(p.hasEn ? p.shown : 'ru'),
    alternates: p.hasEn ? { ru: at('ru'), en: at('en') } : undefined,
    description: p.description || undefined,
  }
}

/** The `<head>` lines for a page. `x-default` is Russian: it is the base language. */
export function renderSeoHead(seo: Seo | undefined): string {
  if (!seo) return ''
  const lines = [`  <link rel="canonical" href="${esc(absoluteUrl(seo.canonical))}"/>`]
  if (seo.alternates) {
    const { ru, en } = seo.alternates
    lines.push(
      `  <link rel="alternate" hreflang="ru" href="${esc(absoluteUrl(ru))}"/>`,
      `  <link rel="alternate" hreflang="en" href="${esc(absoluteUrl(en))}"/>`,
      `  <link rel="alternate" hreflang="x-default" href="${esc(absoluteUrl(ru))}"/>`,
    )
  }
  if (seo.description) {
    lines.push(`  <meta name="description" content="${esc(seo.description)}"/>`)
  }
  return lines.join('\n')
}

// ── One page, one address ────────────────────────────────────────────────────
// Several sites may be cut out of one subproject, and the pages of its cross-area
// folders — concepts, people — are shown on every one of them. That is right for a
// reader and wrong for an index: the same text at nine URLs. Each such page gets
// one owning site, and every copy names the owner's address as canonical.
//
// The owner is the site whose `areas` hold the page's own area, when it names one
// (a person filed under a region belongs to that region's site); otherwise the
// first site in registry order that serves the page. A page served by one site —
// every city page, every place — is trivially owned by it.

/** Lower-cased slug → owning site, for every page of one subproject. */
export async function canonicalOwners(dir: string): Promise<Map<string, Site>> {
  const owner = new Map<string, Site>()
  const byArea = new Set<string>()
  for (const site of SITES.filter(c => c.dir === dir)) {
    const areas = new Set((site.areas ?? []).map(areaKey))
    for (const p of await loadWikiPages(site)) {
      const k = p.slug.toLowerCase()
      const itsArea = p.area !== undefined && areas.has(areaKey(p.area))
      if (!owner.has(k) || (itsArea && !byArea.has(k))) owner.set(k, site)
      if (itsArea) byArea.add(k)
    }
  }
  return owner
}

/** The site whose address a page is indexed under. */
export async function canonicalSite(site: Site, slug: string): Promise<Site> {
  if (SITES.filter(c => c.dir === site.dir).length === 1) return site
  return (await canonicalOwners(site.dir)).get(slug.toLowerCase()) ?? site
}

// ── robots.txt and sitemap.xml ───────────────────────────────────────────────

/** `origin` is the fallback when SITE_URL is unset: whatever host was asked. */
export function renderRobots(origin: string): string {
  return [
    'User-agent: *',
    'Disallow: /note',
    'Disallow: /debug/',
    'Disallow: /*/search',
    '',
    `Sitemap: ${absoluteUrl('/sitemap.xml', SITE_URL || origin)}`,
    '',
  ].join('\n')
}

/**
 * Every canonical address of the site: the picker, the about pages, each site's
 * map and each page once, under its owning site. The English address of a page is
 * listed only where an English file exists — without one, `/en/…` serves the
 * Russian text and names the Russian address as canonical.
 */
export async function renderSitemap(origin: string): Promise<string> {
  const base = SITE_URL || origin
  const paths: string[] = []
  const both = (url: (lang: Lang) => string): void => { paths.push(url('ru'), url('en')) }

  both(citiesUrl)
  both(projectAboutUrl)

  const owners = new Map<string, Map<string, Site>>()
  for (const site of SITES) {
    both(lang => homeUrl(site.slug, lang))
    both(lang => aboutUrl(site.slug, lang))
    if (!owners.has(site.dir)) owners.set(site.dir, await canonicalOwners(site.dir))
    const owner = owners.get(site.dir)!
    for (const p of await loadWikiPages(site)) {
      if (owner.get(p.slug.toLowerCase())?.slug !== site.slug) continue
      paths.push(wikiUrl(site.slug, p.slug, 'ru'))
      if (p.hasEn) paths.push(wikiUrl(site.slug, p.slug, 'en'))
    }
  }

  const urls = paths.map(p => `  <url><loc>${esc(absoluteUrl(p, base))}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
}
