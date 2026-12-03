import express from 'express'
import compression from 'compression'
import fs from 'fs/promises'
import matter from 'gray-matter'
import { SITES, getSite, assetsRoot, type Site } from './cities'
import type { Lang } from './lang'
import { loadWikiPages, findPage, type WikiPage } from './wiki'
import { renderPage, renderDetailPage, renderAboutPage, renderCitiesPage } from './templates'
import { wikiPrefix, wikiUrl, assetsPrefix, citiesUrl } from './routes'
import { notesEnabled, validateNote, sendNote } from './notes'
import type { NoteState } from './page-detail'
import { debugSitesEnabled, textSearchEnabled } from './constants'
import { renderRuralDebugPage } from './page-debug'
import { renderBody, excerpt } from './markdown'
import { canonicalSite, seoForPage, renderRobots, renderSitemap } from './seo'
import { searchSite, warmSearch } from './search'
import { esc } from './html'
import { STYLES_ROOT, SCRIPTS_ROOT, LEAFLET_ROOT, LEAFLET_MOUNT, OWN_ASSETS, IMMUTABLE, IMAGE_MAX_AGE } from './static-files'

const app = express()
const PORT = process.env.PORT ? Number(process.env.PORT) : 4848

// Render (and any other proxy host) forwards the visitor IP in X-Forwarded-For;
// without this the note rate limiter would see one address for everyone.
app.set('trust proxy', 1)

app.use(compression())

// Stylesheets and scripts: cached for a year when the URL carries the content
// fingerprint the templates add (see static-files.ts), revalidated as before when
// it does not — a hand-typed URL, or a file one stylesheet pulls in from another.
const fingerprinted: Parameters<typeof express.static>[1] = {
  setHeaders(res) {
    if (typeof res.req.query.v === 'string') res.setHeader('Cache-Control', IMMUTABLE)
  },
}
app.use('/styles',  express.static(STYLES_ROOT, fingerprinted))
app.use('/scripts', express.static(SCRIPTS_ROOT, fingerprinted))
app.use(LEAFLET_MOUNT, express.static(LEAFLET_ROOT, fingerprinted))
app.use('/assets',  express.static(OWN_ASSETS, { maxAge: IMAGE_MAX_AGE }))

// Each city's images are served from its own subproject, under that city's URL
// namespace. Nothing is copied: the aggregator reads the subprojects in place.
for (const site of SITES) {
  app.use(assetsPrefix(site.slug), express.static(assetsRoot(site), { maxAge: IMAGE_MAX_AGE }))
}

// ── Wikilink targets ─────────────────────────────────────────────────────────
// The body pipeline itself lives in markdown.ts; what it cannot know is where a
// link should lead, because that depends on the registry.

/**
 * Which site's namespace a wikilink target belongs to, seen from `site`: the site
 * itself when it serves the slug (or nobody does), else the first sibling site out
 * of the same subproject that does. For a city that is always the city itself. The
 * rural wiki is split over several sites, and its pages link across them — a concept
 * shown on every site mentions places in every landscape — so a target this site
 * does not serve goes to the sibling site that does, instead of to a 404 here.
 * Built from the cached page lists, so it costs nothing once the sites are warm.
 */
async function linkResolver(site: Site, nav: Lang): Promise<(slug: string) => string> {
  const own = wikiPrefix(site.slug, nav)
  const siblings = SITES.filter(c => c.dir === site.dir && c.slug !== site.slug)
  if (!siblings.length) return () => own
  const served = new Set((await loadWikiPages(site)).map(p => p.slug.toLowerCase()))
  const elsewhere = new Map<string, string>()
  for (const sib of siblings) {
    for (const p of await loadWikiPages(sib)) {
      const k = p.slug.toLowerCase()
      if (!served.has(k) && !elsewhere.has(k)) elsewhere.set(k, wikiPrefix(sib.slug, nav))
    }
  }
  return slug => elsewhere.get(slug.toLowerCase()) ?? own
}

// ── Page rendering ───────────────────────────────────────────────────────────

async function serveWikiPage(
  site: Site,
  slug: string,
  nav: Lang,
  res: express.Response,
  noteState?: NoteState,
): Promise<void> {
  const page = await findPage(site, slug)
  if (!page) { res.status(404).send(`Page not found: ${esc(slug)}`); return }

  const { hasEn } = page
  const effectiveLang: Lang = (nav === 'en' && hasEn) ? 'en' : 'ru'
  const filePath = effectiveLang === 'en'
    ? page.filePath.replace(/\.md$/, '.en.md')
    : page.filePath

  const raw = await fs.readFile(filePath, 'utf-8')
  const { content, data } = matter(raw)
  const bodyHtml = renderBody(content, await linkResolver(site, nav), assetsPrefix(site.slug))
  const displayTitle = (data.title as string) || page.title

  const seo = seoForPage({
    owner: (await canonicalSite(site, page.slug)).slug,
    slug: page.slug,
    shown: effectiveLang,
    hasEn,
    description: excerpt(content),
  })

  res.send(renderDetailPage(
    site,
    page,
    bodyHtml,
    { current: effectiveLang, nav, slug, hasEn },
    displayTitle,
    { noteState, seo, sitePages: await loadWikiPages(site) },
  ))
}

async function serveSiteMap(site: Site, lang: Lang, res: express.Response): Promise<void> {
  const pages: WikiPage[] = await loadWikiPages(site)
  res.send(renderPage(site, pages, lang))
}

async function serveSitePicker(lang: Lang, res: express.Response): Promise<void> {
  const cards = await Promise.all(
    SITES.map(async site => ({ site, pages: (await loadWikiPages(site)).length })),
  )
  res.send(renderCitiesPage(cards, lang))
}

// ── Async handlers ───────────────────────────────────────────────────────────
// Express 4 does not look at the promise an async handler returns: a rejection
// there is an unhandled one, and Node ends the process on it. Every async route
// goes through this, so a failure becomes a 500 for one request instead.

type AsyncHandler = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
) => Promise<void>

const safe = (fn: AsyncHandler): express.RequestHandler =>
  (req, res, next) => { fn(req, res, next).catch(next) }

// ── Visitor notes ────────────────────────────────────────────────────────────
// One endpoint for every city and page: both the city and the slug travel in the
// form body. Post/Redirect/Get on success so a refresh cannot send the note
// twice; on failure the page is re-rendered with the form open and the text kept.

app.post('/note', express.urlencoded({ extended: false, limit: '32kb' }), safe(async (req, res) => {
  if (!notesEnabled()) { res.status(404).send('Not found'); return }

  const body = (req.body ?? {}) as Record<string, unknown>
  const nav: Lang = body.lang === 'en' ? 'en' : 'ru'

  const site = getSite(String(body.city ?? ''))
  if (!site) { res.status(400).send('Bad request'); return }

  const page = await findPage(site, String(body.slug ?? ''))
  if (!page || page.type !== 'place') { res.status(400).send('Bad request'); return }

  const check = validateNote(body, req.ip ?? 'unknown')
  if (!check.ok) {
    await serveWikiPage(site, page.slug, nav, res, { status: 'err', code: check.code, values: check.values })
    return
  }

  try {
    await sendNote({
      site,
      page,
      displayTitle: page.title,
      lang: nav,
      values: check.values,
      ip: req.ip ?? 'unknown',
      userAgent: String(req.get('user-agent') ?? ''),
    })
    res.redirect(303, `${wikiUrl(site.slug, page.slug, nav)}?note=ok`)
  } catch (err) {
    console.error('[note] send failed:', err)
    await serveWikiPage(site, page.slug, nav, res, { status: 'err', code: 'mail', values: check.values })
  }
}))

/** `?note=ok` after the redirect that follows a successful submission. */
function noteBanner(req: express.Request): NoteState | undefined {
  return req.query.note === 'ok' ? { status: 'ok' } : undefined
}

// ── Routes ───────────────────────────────────────────────────────────────────
// Language is the outer segment and the city the next one in. Each language block
// puts its city routes before the catch-alls, and `/en` is declared ahead of the
// Russian tree so it is never captured as a city slug.

function mountSiteRoutes(lang: Lang, base: string): void {
  // Declared before `/:site` so `about` is never read as a city slug. It cannot be
  // one — `about` is in RESERVED_SEGMENTS — but the order keeps that independent
  // of the registry's guarantees.
  app.get(`${base}/about`, (_req, res) => {
    res.send(renderAboutPage(undefined, lang))
  })

  app.get(`${base}/:site/about`, (req, res, next) => {
    const site = getSite(req.params.site)
    if (!site) { next(); return }
    res.send(renderAboutPage(site, lang))
  })

  // Search in the text of this site's pages, for the map's search box — see
  // search.ts. Like `about`, it takes a name out of the page namespace: a page
  // whose slug is `search` could not be opened, and `npm run check` says so.
  app.get(`${base}/:site/search`, safe(async (req, res, next) => {
    const site = getSite(req.params.site)
    if (!site) { next(); return }
    const q = typeof req.query.q === 'string' ? req.query.q : ''
    res.json(await searchSite(site, lang, q))
  }))

  app.get(`${base}/:site`, safe(async (req, res, next) => {
    const site = getSite(req.params.site)
    if (!site) { next(); return }
    await serveSiteMap(site, lang, res)
  }))

  // `req.params.slug` arrives already percent-decoded by Express. Decoding it a
  // second time threw on any slug holding a literal `%` — `/berlin/%25` — and,
  // inside an async handler, took the process down with it.
  app.get(`${base}/:site/:slug`, safe(async (req, res, next) => {
    const site = getSite(req.params.site)
    if (!site) { next(); return }
    await serveWikiPage(site, req.params.slug, lang, res, noteBanner(req))
  }))
}

// Development aid, mounted only with DEBUG_SITES=on — see FEATURES.debugSites.
if (debugSitesEnabled()) {
  app.get('/debug/rural', safe(async (_req, res) => {
    const rural = SITES.filter(c => c.kind === 'rural')
    const sites = await Promise.all(rural.map(async c => {
      const pages = await loadWikiPages(c)
      const points = pages
        .filter(p => p.coords && p.area && p.type !== c.taxonomy.areaType && (c.areas ?? []).includes(p.area))
        .map(p => ({ lat: p.coords![0], lon: p.coords![1], title: p.title, area: p.area! }))
      return { slug: c.slug, name: c.name.ru, areas: c.areas ?? [], points }
    }))
    res.send(renderRuralDebugPage(sites))
  }))
  console.log('[debug] /debug/rural is mounted')
}

// For crawlers. Declared ahead of the site routes; neither name can be a site slug
// (a slug has no dot), so the order only saves them a pointless registry lookup.
// The origin of the request is the fallback for local work, where SITE_URL is unset.
const requestOrigin = (req: express.Request): string => `${req.protocol}://${req.get('host') ?? ''}`

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(renderRobots(requestOrigin(req)))
})

app.get('/sitemap.xml', safe(async (req, res) => {
  res.type('application/xml').send(await renderSitemap(requestOrigin(req)))
}))

// EN first: /en must not be read as a city slug by the Russian tree.
app.get('/en', safe(async (_req, res) => { await serveSitePicker('en', res) }))
mountSiteRoutes('en', '/en')

app.get('/', safe(async (_req, res) => { await serveSitePicker('ru', res) }))
mountSiteRoutes('ru', '')

// Anything left is a real 404 — an unknown city slug lands here via next().
app.use((req, res) => {
  res.status(404).send(`Not found: ${esc(req.path)} — <a href="${citiesUrl('ru')}">Loiter</a>`)
})

// Last: whatever a handler threw or rejected with. A malformed percent-escape in
// the URL (`/berlin/%E0`) is reported by Express itself as a 400 and keeps that
// status; everything else is ours and is a 500. The detail goes to the log only —
// Express's default handler would print a stack trace into the response.
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = Number((err as { status?: unknown } | null)?.status)
  if (status >= 400 && status < 500) { res.status(status).send('Bad request'); return }
  console.error(`[error] ${req.method} ${req.path}:`, err)
  if (res.headersSent) { res.end(); return }
  res.status(500).send('Server error')
})

app.listen(PORT, () => {
  console.log(`Running at http://localhost:${PORT}`)
  Promise.all(SITES.map(async site => {
    const pages = await loadWikiPages(site)
    return `${site.slug} ${pages.length}`
  })).then(counts => {
    console.log(`Wiki cache warm: ${counts.join(', ')}`)
    // After the page lists, so the two do not read the same files at once.
    const started = Date.now()
    return warmSearch(SITES).then(docs =>
      console.log(textSearchEnabled()
        ? `Search index warm: ${docs} texts in ${((Date.now() - started) / 1000).toFixed(1)} s`
        : 'Text search is off (TEXT_SEARCH): no index built'))
  }).catch(err => console.error('[warm] failed:', err))
})
