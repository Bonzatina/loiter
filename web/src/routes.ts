import type { Lang } from './lang'

// ── URL builders ─────────────────────────────────────────────────────────────
// Language is the outermost segment, as in the standalone sites; the city slug
// namespaces everything below it. The namespace is not cosmetic: page slugs do
// collide across cities — `Hauptbahnhof` and `Kunstgewerbemuseum` each exist in
// both Berlin and Dresden — so a flat /:slug route would quietly serve the wrong
// city's page. `npm run check` reports the current collision list.

/** `/en` for English, empty for Russian. Prepended to every path below. */
export const langPrefix = (lang: Lang): string => (lang === 'en' ? '/en' : '')

/** The city picker — the only page that knows about more than one city. */
export const citiesUrl = (lang: Lang): string => langPrefix(lang) || '/'

/** A city's map page: the site's home once a city is chosen. */
export const homeUrl = (site: string, lang: Lang): string =>
  `${langPrefix(lang)}/${site}`

/** Project-level about page: shared info, no sources — there is no city context. */
export const projectAboutUrl = (lang: Lang): string => `${langPrefix(lang)}/about`

/** A city's about page: the same shared info plus that city's source list. */
export const aboutUrl = (site: string, lang: Lang): string =>
  `${langPrefix(lang)}/${site}/about`

/** Prefix that `[[wikilinks]]` in a page body resolve against. */
export const wikiPrefix = (site: string, lang: Lang): string =>
  `${langPrefix(lang)}/${site}`

export const wikiUrl = (site: string, slug: string, lang: Lang): string =>
  `${wikiPrefix(site, lang)}/${encodeURIComponent(slug)}`

/**
 * Images live in the subprojects and are served per city. Language-independent:
 * an image is the same file in both languages, so no `/en` prefix here.
 */
export const assetsPrefix = (site: string): string => `/${site}/assets`

// ── Directions ───────────────────────────────────────────────────────────────
// «Маршрут» hands the reader over to Google Maps. The link names the DESTINATION
// only — an object's `coords` from the wiki, public data. With no origin given
// Google starts from wherever the reader is and asks for that itself, so the
// reader's position is never ours to send: the rule in «Finding the Reader»
// holds without an exception.
//
// The destination is the pin, not the name: a search by name misses the obscure
// things this site is about, while the coordinates lead to exactly where our
// marker stands.

/** How a site's readers get about — see `Taxonomy.travelMode`. */
export type TravelMode = 'walking' | null

/**
 * Everything of a directions link but the destination, which is appended as
 * `lat,lng`. scripts/map.js receives this string in `DATA.directions` and builds
 * its popup links from it, so the address of Google Maps is written once.
 */
export const directionsPrefix = (mode: TravelMode): string =>
  `https://www.google.com/maps/dir/?api=1${mode ? `&travelmode=${mode}` : ''}&destination=`

/** Directions from wherever the reader is to a point on the map. */
export const directionsUrl = (coords: readonly [number, number], mode: TravelMode): string =>
  directionsPrefix(mode) + encodeURIComponent(`${coords[0]},${coords[1]}`)

/** Opens a city's map with one marker highlighted. */
export const mapHighlightUrl = (site: string, slug: string, lang: Lang): string =>
  `${homeUrl(site, lang)}?highlight=${encodeURIComponent(slug)}`
