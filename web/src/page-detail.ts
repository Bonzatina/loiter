import { areaKey, type WikiPage } from './wiki'
import type { Site } from './cities'
import type { Lang } from './lang'
import { renderHeader, renderHtmlDocument, type LangConfig } from './shared'
import { homeUrl, mapHighlightUrl, wikiUrl, directionsUrl } from './routes'
import { UI_STRINGS, markerColorFor } from './constants'
import { nearest, formatDistance } from './nearby'
import { esc } from './html'
import type { Seo } from './seo'
import { spotTypes } from './taxonomy'
import { notesEnabled, stamp, notesContact, NOTE_MAX, type NoteErrorCode, type NoteValues } from './notes'

/** State of the visitor-note form after a submission attempt. */
export interface NoteState {
  status: 'ok' | 'err'
  code?: NoteErrorCode
  values?: NoteValues
}

/** Both language blocks share these keys; widen the literal types to string. */
type NoteStrings = { [K in keyof (typeof UI_STRINGS)['ru']['notes']]: string }

function errorText(n: NoteStrings, code?: NoteErrorCode): string {
  switch (code) {
    case 'short': return n.errShort
    case 'long':  return n.errLong
    case 'links': return n.errLinks
    case 'bot':   return n.errBot
    case 'rate':  return n.errRate
    case 'mail':  return n.errMail
    default:      return n.errBad
  }
}

function renderNoteForm(
  site: Site,
  page: WikiPage,
  displayTitle: string,
  nav: Lang,
  noteState?: NoteState,
): string {
  // Notes are for objects a visitor can actually stand in front of: `place`
  // pages only — not districts, quarters, concepts or people.
  if (page.type !== 'place' || !notesEnabled()) return ''

  const ui = UI_STRINGS[nav].notes
  const { ts, sig } = stamp()
  const v = noteState?.values
  const isErr = noteState?.status === 'err'

  let banner = ''
  if (noteState?.status === 'ok') {
    banner = `<p class="note-banner note-ok">${ui.ok}</p>`
  } else if (isErr) {
    const contact = notesContact()
    const fallback = noteState?.code === 'mail' && contact
      ? ` <a href="mailto:${esc(contact)}?subject=${encodeURIComponent(`${displayTitle} — ${ui.button}`)}">${esc(contact)}</a>`
      : ''
    banner = `<p class="note-banner note-err">${errorText(ui, noteState?.code)}${fallback}</p>`
  }

  return `
    ${banner}
    <details class="note-box"${isErr ? ' open' : ''}>
      <summary>${ui.button}</summary>
      <form class="note-form" method="post" action="/note">
        <input type="hidden" name="city" value="${esc(site.slug)}">
        <input type="hidden" name="slug" value="${esc(page.slug)}">
        <input type="hidden" name="lang" value="${nav}">
        <input type="hidden" name="ts" value="${ts}">
        <input type="hidden" name="sig" value="${sig}">
        <div class="nf-hp" aria-hidden="true">
          <label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label>
        </div>
        <p class="nf-intro">${ui.intro}</p>
        <label class="nf-label" for="nf-note">${ui.noteLabel}</label>
        <textarea id="nf-note" name="note" rows="6" maxlength="${NOTE_MAX}" required
                  placeholder="${esc(ui.notePh)}">${v ? esc(v.note) : ''}</textarea>
        <div class="nf-row">
          <label class="nf-field">${ui.visited} <span class="nf-opt">${ui.optional}</span>
            <input type="date" name="visited" value="${v ? esc(v.visited) : ''}">
          </label>
          <label class="nf-field">${ui.name} <span class="nf-opt">${ui.optional}</span>
            <input type="text" name="name" maxlength="80" value="${v ? esc(v.name) : ''}">
          </label>
          <label class="nf-field">${ui.email} <span class="nf-opt">${ui.optional}</span>
            <input type="email" name="email" maxlength="120" value="${v ? esc(v.email) : ''}">
          </label>
        </div>
        <button class="nf-submit" type="submit">${ui.submit}</button>
        <p class="nf-privacy">${ui.privacy}</p>
      </form>
    </details>`
}

// ── Where the page sits ──────────────────────────────────────────────────────
// The area and sub-area badges name the district and quarter (or region) a page
// belongs to. When the site has a page for that area, the badge links to it and
// carries its title; when it does not — a rural sub-region is a name, not a page —
// the badge stays the bare value it always was.

const pageTitle = (p: WikiPage, lang: Lang): string => (lang === 'en' && p.enTitle) || p.title

/** The overview page of the area `page` is filed under, if this site has one. */
function areaPageOf(site: Site, page: WikiPage, pages: WikiPage[]): WikiPage | undefined {
  if (!page.area || page.type === site.taxonomy.areaType) return undefined
  const key = areaKey(page.area)
  // An overview page names its area in its own `area` field when its filename
  // differs from the folder; otherwise the slug is the name — as in the loader.
  return pages.find(p => p.type === site.taxonomy.areaType && areaKey(p.area ?? p.slug) === key)
}

/** The page of the sub-area `page` is filed under, if this site has one. */
function subareaPageOf(site: Site, page: WikiPage, pages: WikiPage[]): WikiPage | undefined {
  if (!page.subarea) return undefined
  const key = areaKey(page.subarea)
  return pages.find(p =>
    p.type === site.taxonomy.subareaType && p.slug !== page.slug && areaKey(p.slug) === key)
}

function placeBadge(site: Site, value: string, target: WikiPage | undefined, lang: Lang): string {
  if (!target) return `<span class="badge">${esc(value)}</span>`
  return `<a class="badge badge-link" href="${wikiUrl(site.slug, target.slug, lang)}">${esc(pageTitle(target, lang))}</a>`
}

// ── Маршрут ──────────────────────────────────────────────────────────────────
// A link out to Google Maps, from wherever the reader is to this object — see
// routes.ts. A plain link: no script, no request of ours, and `noreferrer` so
// Google is not told which page the reader left. `compact` is the form for a
// «Рядом» row, where the word gives way to the arrow on a narrow screen.

function directionsLink(site: Site, coords: [number, number], lang: Lang, compact = false): string {
  const ui = UI_STRINGS[lang]
  return `<a class="${compact ? 'nearby-route' : 'directions'}" href="${esc(directionsUrl(coords, site.taxonomy.travelMode))}"` +
    ` target="_blank" rel="noopener noreferrer" title="${ui.directionsTitle}"` +
    `${compact ? ` aria-label="${ui.directions}"` : ''}><span>${ui.directions}</span> ↗</a>`
}

// ── Рядом ────────────────────────────────────────────────────────────────────
// The nearest objects on this site, each with the dot it has on the map and its
// distance. Rendered on the server from the page list already in memory, so it
// costs no request and works without JavaScript. See nearby.ts for the rules.

function renderNearby(site: Site, page: WikiPage, pages: WikiPage[], lang: Lang): string {
  // Shown on the pages of things that stand at one spot — see spotTypes.
  if (!spotTypes(site.taxonomy).includes(page.type)) return ''
  const around = nearest(page, pages, site.taxonomy.nearbyTypes)
  if (!around.length) return ''
  const ui = UI_STRINGS[lang]
  const items = around.map(({ page: p, km }) =>
    `<li><span class="nearby-dot" style="background:${markerColorFor(site, p)}"></span>` +
    `<a href="${wikiUrl(site.slug, p.slug, lang)}">${esc(pageTitle(p, lang))}</a>` +
    `<span class="nearby-dist">${formatDistance(km, lang)}</span>` +
    `${directionsLink(site, p.coords!, lang, true)}</li>`,
  ).join('\n        ')
  return `<section class="nearby">
      <h2>${ui.nearby}</h2>
      <ul>
        ${items}
      </ul>
      <p class="nearby-hint">${ui.nearbyHint}</p>
    </section>`
}

// The institution's site is not a meta badge and not a frontmatter field: it is
// written into the «Практическая информация» / «Practical Information» block at
// the foot of the page body, next to hours and ticket prices — one place, same
// as in the subprojects.
export function renderDetailPage(
  site: Site,
  page: WikiPage,
  bodyHtml: string,
  langConfig: LangConfig,
  displayTitle: string,
  opts: {
    noteState?: NoteState
    seo?: Seo
    /** Every page of this site — what the badges link to and «Рядом» chooses from. */
    sitePages?: WikiPage[]
  } = {},
): string {
  const { noteState, seo, sitePages = [] } = opts
  const nav      = langConfig.nav ?? langConfig.current
  const ui       = UI_STRINGS[nav]

  const meta = [
    `<span class="badge">${page.type}</span>`,
    page.area    ? placeBadge(site, page.area, areaPageOf(site, page, sitePages), nav)       : '',
    page.subarea ? placeBadge(site, page.subarea, subareaPageOf(site, page, sitePages), nav) : '',
    page.domain   ? `<span class="badge">${page.domain}</span>`   : '',
    page.coords   ? `<span class="badge">${page.coords[0]}, ${page.coords[1]}</span>` : '',
  ].filter(Boolean).join('')

  const backHref = homeUrl(site.slug, nav)
  const mapHref  = page.coords ? mapHighlightUrl(site.slug, page.slug, nav) : undefined
  const routeLink = page.coords && spotTypes(site.taxonomy).includes(page.type)
    ? directionsLink(site, page.coords, nav) : ''

  return renderHtmlDocument({
    lang:   langConfig.current,
    title:  `${displayTitle} — ${site.brand}`,
    styles: ['/styles/shared.css', '/styles/detail.css'],
    seo,
    body: `${renderHeader(site, undefined, langConfig)}
  <div class="page-body">
    <div class="page-nav">
      <a class="back" href="${backHref}">${ui.backToMap}</a>
      ${mapHref ? `<a class="show-on-map" href="${mapHref}">${ui.showOnMap}</a>` : ''}
      ${routeLink}
    </div>
    <h1>${displayTitle}</h1>
    <div class="meta">${meta}</div>
    <div class="body">${bodyHtml}</div>
    ${renderNearby(site, page, sitePages, nav)}
    ${renderNoteForm(site, page, displayTitle, nav, noteState)}
  </div>`,
  })
}
