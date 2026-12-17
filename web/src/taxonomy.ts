// ── Taxonomies ───────────────────────────────────────────────────────────────
// The family speaks two shapes of geography. The city wikis nest places under a
// district and an optional quarter; the rural wiki nests them under a region and
// an optional sub-region, and adds heritage railways and ferries.
//
// The engine does not branch on which one it is looking at. Instead each site
// declares a taxonomy, the loader normalises both dialects into ONE internal pair
// of fields — `area` and `subarea` — and everything downstream reads only those.
// Adding a third shape means adding an entry here, not an `if` in the renderer.

/**
 * One kind of route: a page type drawn as a line with stop markers. How the line
 * looks, where its markers stand and what its list section is called are data
 * here, so a third kind — a cable car, say — is one more entry and no change in
 * scripts/map.js. The colour is not here: it is `MARKER_COLOR[type]`, with every
 * other marker colour.
 */
export interface RouteKind {
  /** The page `type:`, and the `type` of a line in map-routes.ts. */
  type: string
  /** SVG dash pattern of the line; null draws it solid. */
  dash: string | null
  /**
   * Where the stop markers stand. `ends`: the first and the last point, named in
   * the popup as the start station and the terminus — a railway's line bends
   * through a dozen points that are not stations. `all`: every point — a ferry's
   * two points are its two landings, and neither is the "start".
   */
  stops: 'ends' | 'all'
  /** Key into UI_STRINGS for the list section heading. */
  labelKey: string
}

export interface Taxonomy {
  /** Stable id; appears in comments, warnings and the content check. */
  id: 'city' | 'rural'

  /** Frontmatter field naming the top-level area on a sub-area or place page. */
  areaField: string
  /** Frontmatter field naming the optional named sub-area. */
  subareaField: string

  /** `type:` of a top-level area's own overview page. */
  areaType: string
  /** `type:` of a named sub-area page. */
  subareaType: string

  /** Directories directly under `wiki/` whose pages are read as cross-area content. */
  flatDirs: string[]
  /**
   * Directories under `wiki/` that are neither areas nor content. Needed because
   * every unlisted top-level directory is otherwise TREATED AS AN AREA and probed
   * for `typeDirs` — harmless today for the rural wiki's `sources/` and `raw/`,
   * which have no such subfolders, but only by luck. Naming them makes the intent
   * explicit and keeps a future `sources/places/` from quietly appearing.
   */
  ignoreDirs: string[]
  /** Type subdirectories expected inside every area folder. */
  typeDirs: string[]

  /**
   * The kinds of route this geography has, in the order their sections appear in
   * the list. Their pages are filtered by the `transport` legend button rather
   * than by a domain. Empty for cities, where transport is out of scope.
   */
  routeKinds: RouteKind[]

  /**
   * Page types offered in the «Рядом» list of an object page — the things a reader
   * would actually go to next. In a city that is places only: a quarter's marker is
   * the middle of a neighbourhood the reader is already standing in, and the page
   * names it in a badge anyway. In the countryside a settlement IS a destination,
   * and so is a heritage railway or a ferry.
   */
  nearbyTypes: string[]

  /**
   * The `travelmode` a «Маршрут» link asks Google Maps for. A city is walked. In
   * the countryside the next castle may be forty kilometres off or across a lake,
   * so nothing is asked for and Google chooses for the reader.
   */
  travelMode: 'walking' | null

  /** Keys into UI_STRINGS for the list section headings. */
  labelKeys: { area: string; subarea: string }
}

export const CITY_TAXONOMY: Taxonomy = {
  id: 'city',
  areaField: 'district',
  subareaField: 'quarter',
  areaType: 'district',
  subareaType: 'quarter',
  // `sources/` is empty by convention in every city wiki (a .gitkeep) — sources
  // are registered centrally, not as pages. Read anyway, so a city that starts
  // keeping them is not silently ignored.
  flatDirs: ['districts', 'concepts', 'people', 'sources'],
  ignoreDirs: [],
  typeDirs: ['quarters', 'places'],
  routeKinds: [],
  nearbyTypes: ['place'],
  travelMode: 'walking',
  labelKeys: { area: 'districts', subarea: 'quarters' },
}

export const RURAL_TAXONOMY: Taxonomy = {
  id: 'rural',
  areaField: 'region',
  subareaField: 'subregion',
  areaType: 'region',
  subareaType: 'settlement',
  // No `sources/`: the rural wiki kept a page per source until 2026-09-23 and now,
  // like the cities, keeps sources as rows of its index table.
  flatDirs: ['regions', 'concepts', 'people'],
  // Named so a `sources/` or `raw/` that ever reappears is skipped rather than
  // probed as a region. `topics/` is empty.
  ignoreDirs: ['sources', 'raw', 'topics'],
  typeDirs: ['settlements', 'places', 'railways', 'ferries'],
  routeKinds: [
    { type: 'railway', dash: null,   stops: 'ends', labelKey: 'railways' },
    { type: 'ferry',   dash: '8, 5', stops: 'all',  labelKey: 'ferries' },
  ],
  nearbyTypes: ['place', 'settlement', 'railway', 'ferry'],
  travelMode: null,
  labelKeys: { area: 'regions', subarea: 'settlements' },
}

/** The page types that are routes — see `RouteKind`. */
export function routeTypes(taxonomy: Taxonomy): string[] {
  return taxonomy.routeKinds.map(k => k.type)
}

/**
 * The page types that stand at one spot: a place, a quarter or a settlement, a
 * railway, a ferry. Such a page gets a «Рядом» list and a «Маршрут» link. An area
 * may carry coordinates for its marker, but "near the district" names nothing a
 * reader could walk from, and "directions to the district" nothing to walk to.
 */
export function spotTypes(taxonomy: Taxonomy): string[] {
  return ['place', taxonomy.subareaType, ...routeTypes(taxonomy)]
}
