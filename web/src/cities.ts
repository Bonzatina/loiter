import path from 'path'
import { fileURLToPath } from 'url'
import { berlinAbout } from './about/berlin'
import { bratislavaAbout } from './about/bratislava'
import { budapestAbout } from './about/budapest'
import { dresdenAbout } from './about/dresden'
import { wroclawAbout } from './about/wroclaw'
import { viennaAbout } from './about/vienna'
import { ruralAbout } from './about/rural'
import type { AboutData } from './about/types'
import type { Lang, Localized } from './lang'
import { CITY_TAXONOMY, RURAL_TAXONOMY, type Taxonomy } from './taxonomy'
import { NO_ROUTES, RURAL_ROUTES, type RouteLine } from './map-routes'

// ── The site registry ────────────────────────────────────────────────────────
// The ONLY place in this app where a site's name, coordinate, timezone or storage
// key may appear. Everything the standalone engines used to hard-code lives here
// as data; the engine itself never learns a site's name. Adding one is a single
// entry below plus the submodule — no other code change.
//
// A registry entry is a `Site`: a city, or one landscape of the rural wiki. The
// `kind` field is what code should branch on when the difference matters (it
// matters in two places: how the picker groups its cards, and how the switcher
// groups its list). Until 2026-11-30 the type was `City` and the list `CITIES`,
// from the time the registry held only cities.
//
// What still says "city" on purpose: this file's name and `page-cities.ts`,
// `citiesUrl` and the `cities` CSS (the picker's addresses and files, not worth a
// broken link); `kind: 'city'` and `CITY_TAXONOMY`, where it does mean a city; the
// `city` field of the note form and of the picker's sessionStorage hand-off, which
// pages already open in a browser still send; and `scripts/cities.js`.
//
// The bulky about-page prose and source lists sit in ./about/{slug}.ts, one file
// per site, and are referenced from the `about` field: they are site data too,
// just too long to keep this table readable.

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** Family root — the directory holding web/ and every wiki_* subproject. */
export const FAMILY_ROOT = path.resolve(__dirname, '../..')

export type { Lang, Localized }

export interface Site {
  /** URL segment: /{slug}, /en/{slug}, /{slug}/assets/… */
  slug: string
  /** Subproject directory name under FAMILY_ROOT. */
  dir: string
  /**
   * A single city, or a set of rural regions. Only the picker and the switcher
   * care — everything else is driven by `taxonomy`.
   */
  kind: 'city' | 'rural'
  /**
   * Which geography this site speaks: district/quarter or region/subregion. The
   * loader normalises both into `area`/`subarea`, so nothing downstream branches.
   */
  taxonomy: Taxonomy
  /**
   * Optional: serve only these top-level area folders out of `dir`.
   *
   * Several sites may share one subproject. The rural wiki spans 377 km east to west,
   * far more than one map can show — at its old single starting view 413 of its 772
   * mapped objects were off screen, Balaton and Burgenland among them — so it is
   * presented as six landscape clusters, each with its own map, while remaining one
   * repository with one history and one standalone app.
   *
   * Omit to serve every area in `dir`, which is what each city does.
   */
  areas?: string[]
  /** Railway and ferry lines drawn on the map. Empty for every city. */
  routes: RouteLine[]
  /** Brand shown in the header, <title> and note-mail subject. */
  brand: string
  /** The site's name for the switcher and the picker cards. */
  name: Localized
  /** Initial map view. */
  center: [number, number]
  zoom: number
  /** sessionStorage key for the saved map state. Bump the suffix to invalidate. */
  stateKey: string
  /** IANA zone used to stamp the note mail. */
  timezone: string
  /**
   * Label for the area row of the note mail (the mail is Russian-only).
   * Berlin's districts are Bezirke — «Округ»; the rural wiki has «Регион»;
   * everywhere else «Район».
   */
  districtLabel: string
  /**
   * Legend domains this city actually has objects for. A subset selector, not a
   * colour table: the colours live once in constants.ts. This is how `thermal`
   * appears in Budapest and stays hidden everywhere else.
   */
  domains: string[]
  /** Filename inside this city's assets, used for the picker card. */
  cardImage: string
  about: AboutData
}

/** Registry order = display order in the picker and the switcher. */
export const SITES: Site[] = [
  {
    slug: 'berlin',
    dir: 'wiki_berlin',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Berlin',
    name: { ru: 'Берлин', en: 'Berlin' },
    center: [52.5200, 13.4050],
    zoom: 11,
    stateKey: 'berlin_map_state_v1',
    timezone: 'Europe/Berlin',
    districtLabel: 'Округ',
    domains: ['museums', 'nature', 'lookout'],
    cardImage: 'brandenburger-tor.jpg',
    about: berlinAbout,
  },
  {
    slug: 'bratislava',
    dir: 'wiki_bratislava',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Bratislava',
    name: { ru: 'Братислава', en: 'Bratislava' },
    center: [48.1486, 17.1077],
    zoom: 12,
    stateKey: 'bratislava_map_state_v1',
    timezone: 'Europe/Bratislava',
    districtLabel: 'Район',
    domains: ['museums', 'nature', 'lookout'],
    cardImage: 'bratislavsky-hrad.jpg',
    about: bratislavaAbout,
  },
  {
    slug: 'dresden',
    dir: 'wiki_dresden',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Dresden',
    name: { ru: 'Дрезден', en: 'Dresden' },
    center: [51.0500, 13.7400],
    zoom: 12,
    stateKey: 'dresden_map_state_v1',
    timezone: 'Europe/Berlin',
    districtLabel: 'Район',
    domains: ['museums', 'nature', 'lookout'],
    cardImage: 'frauenkirche.jpg',
    about: dresdenAbout,
  },
  {
    slug: 'budapest',
    dir: 'wiki_budapest',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Budapest',
    name: { ru: 'Будапешт', en: 'Budapest' },
    center: [47.4979, 19.0402],
    zoom: 13,
    stateKey: 'budapest_map_state_v1',
    timezone: 'Europe/Budapest',
    districtLabel: 'Район',
    // The only city with thermal baths — hence the only one showing the filter.
    domains: ['museums', 'nature', 'thermal', 'lookout'],
    cardImage: 'halaszbastya.jpg',
    about: budapestAbout,
  },
  {
    slug: 'wroclaw',
    dir: 'wiki_wroclav',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Wrocław',
    name: { ru: 'Вроцлав', en: 'Wrocław' },
    center: [51.1100, 17.0325],
    zoom: 12,
    stateKey: 'wroclaw_map_state_v1',
    timezone: 'Europe/Warsaw',
    districtLabel: 'Район',
    domains: ['museums', 'nature', 'lookout'],
    cardImage: 'rynek.jpg',
    about: wroclawAbout,
  },
  // Slug ≠ dir again, as with Wrocław: the folder was created as `wiki_viena`
  // and the repository carries that spelling, while readers get /vienna.
  {
    slug: 'vienna',
    dir: 'wiki_viena',
    kind: 'city',
    taxonomy: CITY_TAXONOMY,
    routes: NO_ROUTES,
    brand: 'Loiter: Wien',
    name: { ru: 'Вена', en: 'Vienna' },
    center: [48.2082, 16.3738],
    zoom: 12,
    stateKey: 'vienna_map_state_v1',
    timezone: 'Europe/Vienna',
    districtLabel: 'Район',
    domains: ['museums', 'nature', 'lookout'],
    cardImage: 'stephansdom.jpg',
    about: viennaAbout,
  },
  // ── The rural wiki, presented as nine landscapes ────────────────────────────
  //
  // One repository, one history, one standalone app — nine sites here. It spans
  // 377 km east to west and 257 north to south, and a single map could not show it:
  // at the old starting view 413 of its 772 mapped objects were off screen, Balaton
  // (113) and Burgenland (80) among them. Splitting the presentation gives each
  // landscape a map that actually frames it.
  //
  // The clusters are landscapes, not countries. Burgenland was first put with
  // Bratislava's hinterland, while the Hungarian shore of its own lake sat on the
  // Balaton site: one lake, one UNESCO landscape, cut in two by the 1921 border. Since
  // 2026-09-24 the lake country is one site on both sides of that border — splitting
  // by modern border would contradict the subproject's own premise, which is cultural
  // continuity across them.
  //
  // `concepts/` and `people/` are cross-region and shared by all nine: a note on
  // timber framing belongs to every landscape it appears in.
  //
  // Centres and zooms are computed from each cluster's own content, not guessed.
  {
    slug: 'dunakanyar',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    // The Danube Bend proper and the Pilis — together the Duna–Ipoly National Park. It
    // once also held Tata, Lake Velence, the Danube south of Budapest and the Gödöllő
    // Hills, which lie on four sides of the capital and are none of them the Bend; and
    // until 2026-09-24 its folders still carried the towns north-east of Budapest (now
    // gödöllői-dombság) and the Buda Hills with the Zsámbék Basin (now budai-hegyseg).
    areas: ['dunakanyar', 'pilis'],
    brand: 'Loiter: Излучина Дуная',
    name: { ru: 'Излучина Дуная', en: 'Danube Bend' },
    center: [47.8216, 18.9371],
    zoom: 10,
    stateKey: 'dunakanyar_map_state_v3',
    timezone: 'Europe/Budapest',
    districtLabel: 'Регион',
    // Museums and thermal baths were invisible on the rural map before: its own
    // engine gave them no colour, so they drew as ordinary olive sights while the
    // city maps showed them purple and orange. `transport` covers the railway and
    // ferry page types too.
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'fellegvar-visegrad.jpg',
    about: ruralAbout,
  },
  {
    slug: 'male-karpaty',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    // Western Slovakia around Bratislava: the Little Carpathians, Záhorie, the Danube
    // lowland of Podunajsko and the Váh and Nitra valleys. Burgenland and the Römerland
    // left for the lake site below on 2026-09-24.
    areas: ['podunajsko', 'záhorie', 'male-karpaty', 'považie', 'ponitrie'],
    brand: 'Loiter: Малые Карпаты',
    name: { ru: 'Малые Карпаты', en: 'Little Carpathians' },
    center: [48.4479, 17.7928],
    zoom: 8,
    stateKey: 'male_karpaty_map_state_v2',
    timezone: 'Europe/Bratislava',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'cerveny-kamen-castle.jpg',
    about: ruralAbout,
  },
  {
    // Lake Neusiedl / Fertő and the country around it, on both sides of the 1921
    // border: Burgenland, the Römerland at Carnuntum, the Hungarian shore with Sopron
    // and Fertőd, the Moson Plain at the tripoint, and Alpokalja — Kőszeg and
    // Szombathely — whose hills run on into southern Burgenland. Named for the lake and
    // the foothills, not «Бургенланд»: calling Sopron Burgenland is the very claim the
    // 1921 plebiscite settled.
    slug: 'neusiedl',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    areas: ['burgenland', 'römerland', 'ferto', 'moson', 'alpokalja'],
    brand: 'Loiter: Нойзидлерзее и предгорья Альп',
    name: { ru: 'Нойзидлерзее и предгорья Альп', en: 'Lake Neusiedl & Alpine Foothills' },
    center: [47.5902, 16.8900],
    zoom: 9,
    stateKey: 'neusiedl_map_state_v2',
    timezone: 'Europe/Vienna',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'leuchtturm-podersdorf-am-see.jpg',
    about: ruralAbout,
  },
  {
    slug: 'balaton',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    // Tata (Gerecse), Lake Velence and the Buda Hills with the Zsámbék Basin are
    // Transdanubia too, and belong here; so is Göcsej, the Zala hills east of the Őrség.
    // Sopron, Fertőd, Mosonmagyaróvár, Kőszeg and Szombathely were here as part of
    // `kisalföld` until 2026-09-24 and now belong to the lake site above.
    // Kemenesalja — the Ság and the Kemenes volcanic plateau with the middle Rába
    // valley (Sárvár, Celldömölk, Vasvár) — joined on 2026-09-24 to fill the empty
    // patch between this site and the lake site; the Ság is kin to the Somló.
    areas: ['balaton', 'bakony', 'kisalföld', 'gerecse', 'velence', 'orseg', 'budai-hegyseg', 'gocsej', 'kemenesalja'],
    brand: 'Loiter: Балатон и Задунавье',
    name: { ru: 'Балатон и Задунавье', en: 'Balaton & Transdanubia' },
    center: [47.1632, 17.6154],
    zoom: 8,
    stateKey: 'balaton_map_state_v3',
    timezone: 'Europe/Budapest',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'egry-jozsef-kilato-badacsony.jpg',
    about: ruralAbout,
  },
  {
    // Central Slovakia's mining towns and the valleys under the Fatra and the Tatras:
    // Banská Štiavnica, Kremnica and Banská Bystrica on the Hron, then Turiec, Liptov,
    // Orava and Kysuce. Split off the Spiš site on 2026-09-24, which then ran 250 km
    // from Kysuce to Zemplín under a name that fitted only its eastern half.
    slug: 'fatra',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    areas: ['stiavnicke-vrchy', 'banskobystricky', 'turiec', 'liptov', 'orava', 'kysuce', 'horehronie'],
    brand: 'Loiter: Горные города и Фатра',
    name: { ru: 'Горные города и Фатра', en: 'Mining Towns & the Fatra' },
    center: [48.9151, 19.3809],
    zoom: 9,
    stateKey: 'fatra_map_state_v2',
    timezone: 'Europe/Bratislava',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'mestsky-hrad-banska-bystrica.jpg',
    about: ruralAbout,
  },
  {
    // Named for the landscapes, not for a state. «Верхняя Венгрия» / Felvidék is
    // historically exact and unusable here: in present-day usage it carries an
    // irredentist edge that would read badly to a Slovak reader, and it also
    // misdirects a traveller by naming a country that has not existed for a century
    // for territory that is now in another one. Since Novohrad moved to the Northern
    // Uplands the cluster happens to lie wholly in Slovakia; the name still follows the
    // family rule and names landscapes, not the state.
    // The old name, «Спиш и Словацкое Рудогорье», qualified Rudohorie as Slovak so it
    // would not collide with the Erzgebirge next to Dresden; the current one avoids
    // the word altogether.
    slug: 'spis-rudohorie',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    // Since 2026-09-24 the eastern half only: the Slovak Ore Mountains with Gemer and
    // Spiš, and Šariš, Košice and Zemplín beyond them. The slug stays for its URLs; the
    // name no longer says Rudohorie alone, because Šariš and Zemplín are not in it.
    areas: ['gemer', 'spiš', 'šariš', 'abaujtorna', 'zemplín', 'vysoke-tatry'],
    brand: 'Loiter: Спиш, Гемер и Земплин',
    name: { ru: 'Спиш, Гемер и Земплин', en: 'Spiš, Gemer & Zemplín' },
    center: [48.7842, 21.0738],
    zoom: 8,
    stateKey: 'spis_rudohorie_map_state_v4',
    timezone: 'Europe/Bratislava',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'spissky-hrad.jpg',
    about: ruralAbout,
  },
  {
    slug: 'alfold',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    // The plain between and beside the rivers, the Danube valley south of Budapest
    // (Dél-Duna: Ráckeve, Dunaújváros, Paks) included. The Mátra and the Bükk are
    // mountains and moved to the Northern Uplands.
    areas: ['kiskunság', 'tiszavidék', 'hortobágy', 'del-duna', 'del-alfold', 'koros-maros', 'szatmar-bereg', 'hajdusag'],
    brand: 'Loiter: Большая равнина',
    name: { ru: 'Большая равнина', en: 'Great Plain' },
    center: [47.2000, 20.6700],
    zoom: 8,
    stateKey: 'alfold_map_state_v2',
    timezone: 'Europe/Budapest',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'cifrapalota-kecskemet.jpg',
    about: ruralAbout,
  },
  {
    // Északi-középhegység, the North Hungarian Mountains, with the Novohrad basin that
    // runs across the border: the Mátra and Eger, the Bükk, Hollókő and Ipolytarnóc,
    // Fiľakovo and Modrý Kameň, and the Gödöllő Hills at the range's western foot.
    // «Северное среднегорье» names the landscape, not the state it mostly lies in.
    slug: 'matra-bukk',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    areas: ['mátra', 'bükk', 'novohrad', 'gödöllői-dombság', 'tokaj-hegyalja', 'aggteleki-karszt'],
    brand: 'Loiter: Северное среднегорье',
    name: { ru: 'Северное среднегорье', en: 'Northern Uplands' },
    center: [47.9460, 20.3576],
    zoom: 9,
    stateKey: 'matra_bukk_map_state_v1',
    timezone: 'Europe/Budapest',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'holloko-village.jpg',
    about: ruralAbout,
  },
  {
    // Dél-Dunántúl, Southern Transdanubia: the Mecsek and Pécs, the Villány hills
    // with Siklós and Harkány, the Zselic with Kaposvár and Szigetvár, and the sandy
    // forests of Inner Somogy (Belső-Somogy) towards Barcs. Its own landscape between
    // Lake Balaton and the Drava — not a southern annex of Balaton.
    slug: 'del-dunantul',
    dir: 'wiki_rural_travel',
    kind: 'rural',
    taxonomy: RURAL_TAXONOMY,
    routes: RURAL_ROUTES,
    areas: ['mecsek', 'villanyi-hegyseg', 'zselic', 'ormansag', 'belso-somogy'],
    brand: 'Loiter: Южное Задунавье',
    name: { ru: 'Южное Задунавье', en: 'Southern Transdanubia' },
    center: [46.1000, 17.9500],
    zoom: 9,
    stateKey: 'del_dunantul_map_state_v2',
    timezone: 'Europe/Budapest',
    districtLabel: 'Регион',
    domains: ['museums', 'nature', 'thermal', 'lookout', 'transport'],
    cardImage: 'pecs-szechenyi-ter.jpg',
    about: ruralAbout,
  },
]

// ── Derived paths ────────────────────────────────────────────────────────────
// The family layout is a fixed convention, so these are derived from `dir`
// rather than repeated per city: a wrong path is then impossible to write.

/** Where this city's markdown lives — read-only from here. */
export const contentRoot = (site: Site): string =>
  path.join(FAMILY_ROOT, site.dir, 'wiki')

/**
 * The subproject whose standalone engine (`{dir}/web`) every other one is held to
 * by `npm run check`. Not a city constant in the engine sense — nothing renders it;
 * it only tells the family check which copy is the pattern. Move it when a fix lands
 * somewhere else first, and bring the rest up to it.
 */
export const ENGINE_REFERENCE_DIR = 'wiki_viena'

/** Where this city's images live — served at /{slug}/assets. */
export const assetsRoot = (site: Site): string =>
  path.join(FAMILY_ROOT, site.dir, 'web', 'assets')

// ── Lookup ───────────────────────────────────────────────────────────────────

const BY_SLUG = new Map(SITES.map(c => [c.slug, c]))

export const getSite = (slug: string): Site | undefined =>
  BY_SLUG.get(slug.toLowerCase())

export const isSiteSlug = (slug: string): boolean => BY_SLUG.has(slug.toLowerCase())

/**
 * Top-level URL segments the router owns. A city slug must never collide with
 * one, or `/{city}` would shadow a real route — checked at startup below.
 */
export const RESERVED_SEGMENTS = ['en', 'about', 'assets', 'styles', 'scripts', 'vendor', 'note', 'cities', 'debug']

for (const site of SITES) {
  if (RESERVED_SEGMENTS.includes(site.slug)) {
    throw new Error(`Site slug "${site.slug}" collides with a reserved route segment`)
  }
  if (!/^[a-z][a-z0-9-]*$/.test(site.slug)) {
    throw new Error(`Site slug "${site.slug}" must be lowercase ASCII, digits and hyphens`)
  }
}
if (BY_SLUG.size !== SITES.length) {
  throw new Error('Duplicate site slug in the registry')
}
