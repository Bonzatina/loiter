import type { Lang } from './lang'
import type { WikiPage } from './wiki'

// ── What else is within reach ────────────────────────────────────────────────
// The site is for someone standing in a street. An object page therefore ends with
// the handful of objects closest to it, each with its distance — the question a
// reader at one place actually has about the others.
//
// Strictly inside one site, like the map, the list and the search: a neighbour that
// belongs to another site is not offered, even where it is the closer one.

/** How many neighbours a page lists. */
export const NEARBY_COUNT = 6

/**
 * Beyond this a thing is not "nearby" by any reading. It only ever bites in the
 * countryside: in a city the sixth neighbour is a few hundred metres away. There a
 * page may list fewer than six — or none, and then the section is not shown.
 */
export const NEARBY_MAX_KM = 10

/** Great-circle distance in kilometres. */
export function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = (deg: number): number => (deg * Math.PI) / 180
  const dLat = rad(b[0] - a[0])
  const dLon = rad(b[1] - a[1])
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

export interface Neighbour {
  page: WikiPage
  km: number
}

/**
 * The nearest objects to `page` among `pages`, closest first. Only things a reader
 * can go to are candidates: the page must carry coordinates of its own and be of
 * one of `types` — the site's `taxonomy.nearbyTypes`. A district has no single
 * spot, and a person or a concept that happens to carry coordinates is not a
 * destination.
 */
export function nearest(
  page: WikiPage,
  pages: WikiPage[],
  types: readonly string[],
  count = NEARBY_COUNT,
  maxKm = NEARBY_MAX_KM,
): Neighbour[] {
  const from = page.coords
  if (!from) return []
  const out: Neighbour[] = []
  for (const p of pages) {
    if (!p.coords || p.slug === page.slug || !types.includes(p.type)) continue
    const km = distanceKm(from, p.coords)
    if (km <= maxKm) out.push({ page: p, km })
  }
  return out.sort((a, b) => a.km - b.km).slice(0, count)
}

/**
 * A distance the way a walker reads it: metres to the nearest 50 under a kilometre,
 * one decimal up to ten kilometres, whole kilometres beyond. Finer than that would
 * claim a precision a straight line between two map pins does not have.
 */
export function formatDistance(km: number, lang: Lang): string {
  const [m, k] = lang === 'en' ? ['m', 'km'] : ['м', 'км']
  if (km < 0.975) return `${Math.max(50, Math.round((km * 1000) / 50) * 50)} ${m}`
  if (km < 9.95) {
    const n = km.toFixed(1)
    return `${lang === 'en' ? n : n.replace('.', ',')} ${k}`
  }
  return `${Math.round(km)} ${k}`
}
