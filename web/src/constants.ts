import type { Site } from './cities'

// ── Shared visual vocabulary ─────────────────────────────────────────────────
// One definition for every site. Change a colour here and it changes everywhere;
// there is no per-site colour table and no per-site stylesheet.
//
// The colours are shared ACROSS taxonomies on purpose. A reader switching from a
// city to the rural wiki must be able to keep reading the map: the same hue has to
// mean the same kind of thing on both sides, and a hue must never mean two
// different things. Hence `region` is the same green as `district` and
// `settlement` the same blue-grey as `quarter` — the analogous slots — while
// `transport` is deliberately NOT the museum purple it used to collide with.

/**
 * Marker colours by page `type`.
 *
 * `district`/`region` is a site's top-level area (Bezirk, kerület, mestská časť,
 * Stadtbezirk, dzielnica, or a rural region); `quarter`/`settlement` is a named
 * area inside one; `place` is a specific attraction and gets recoloured by domain
 * below. `railway`/`ferry` are rural-only linear objects.
 */
export const MARKER_COLOR: Record<string, string> = {
  district:   '#2e7d32',
  region:     '#2e7d32',   // same slot as district — same green
  quarter:    '#607d8b',
  settlement: '#607d8b',   // same slot as quarter — same blue-grey
  place:      '#a0b930',
  railway:    '#795548',
  ferry:      '#795548',
}

/** Domain colours for `place` markers. A place's first matching domain wins. */
export const DOMAIN_COLOR: Record<string, string> = {
  nature:    '#00acc1',
  thermal:   '#e8743b',
  museums:   '#8e6c9e',
  lookout:   '#c49a2a',
  transport: '#795548',
}

/**
 * Every legend filter button the engine knows, in display order. The key MUST
 * equal either a page `type` (district/region/quarter/settlement) or a place
 * `domain` (sights/museums/nature/thermal/lookout/transport) for filtering to
 * work; `sights` is the default bucket for places without a filtered domain.
 * `transport` also covers the `railway` and `ferry` page types — see
 * `taxonomy.routeKinds` and `isVisible` in scripts/map.js.
 *
 * A site shows its taxonomy's two structural buttons plus `sights` plus whichever
 * domains it lists in `site.domains` — see `legendFor` below. Adding a domain to
 * the family means one entry here, one in DOMAIN_COLOR, and a label in
 * LEGEND_LABELS.
 *
 * The colours are not written here: each button takes the colour of the markers it
 * filters, from the two tables above. This list only decides which buttons exist
 * and in what order, so a button can never be a different shade from its markers.
 */
export const LEGEND_TYPES: Record<string, string> = {
  district:   MARKER_COLOR.district,
  region:     MARKER_COLOR.region,
  quarter:    MARKER_COLOR.quarter,
  settlement: MARKER_COLOR.settlement,
  sights:     MARKER_COLOR.place,      // a place with no filtered domain
  museums:    DOMAIN_COLOR.museums,
  nature:     DOMAIN_COLOR.nature,
  thermal:    DOMAIN_COLOR.thermal,
  lookout:    DOMAIN_COLOR.lookout,
  transport:  DOMAIN_COLOR.transport,
}

/**
 * Labels of the legend buttons. One table, not one per language: the buttons above
 * the map stay in English on both sides, matching the subprojects — only the list
 * headings under the map are localized.
 */
const LEGEND_LABELS: Record<string, string> = {
  district:   'districts',
  region:     'regions',
  quarter:    'quarters',
  settlement: 'settlements',
  sights:     'sights',
  museums:    'museums',
  nature:     'nature',
  thermal:    'baths',
  lookout:    'lookouts',
  transport:  'transport',
}

/**
 * Every value a page's `domain:` may take, in any subproject. Only the ones in
 * DOMAIN_COLOR change a marker; the rest (architecture, history, …) are topical and
 * leave a place in the `sights` bucket. Checked by `npm run check`: a value outside
 * this list is a typo or a private dialect, and the map silently treats it as sights.
 */
export const DOMAIN_VOCABULARY = [
  'architecture', 'history', 'museums', 'sights', 'lookout', 'nature', 'religion',
  'cuisine', 'culture', 'people', 'heraldry', 'practical', 'thermal', 'transport',
] as const

/**
 * The legend for one site: its taxonomy's structural buttons, then `sights`, then
 * the domains it actually has objects for, in the canonical LEGEND_TYPES order.
 * A city with no thermal baths simply never lists `thermal` and the button does
 * not appear — which is what the standalone engines achieved by commenting the
 * line out in each city's copy of this file.
 */
export function legendFor(site: Site): Record<string, string> {
  const allowed = new Set([
    site.taxonomy.areaType,
    site.taxonomy.subareaType,
    'sights',
    ...site.domains,
  ])
  return Object.fromEntries(
    Object.entries(LEGEND_TYPES).filter(([type]) => allowed.has(type)),
  )
}

/**
 * The colour a page's marker has on its site's map — the same rule scripts/map.js
 * applies in the browser, for places where the server draws the dot itself (the
 * «Рядом» list on an object page). A place takes the colour of its first domain
 * that the site declares; everything else, and a place without one, takes the
 * colour of its type.
 */
export function markerColorFor(site: Site, page: { type: string; domain?: string }): string {
  if (page.type === 'place' && page.domain) {
    for (const d of page.domain.split(',').map(s => s.trim())) {
      if (DOMAIN_COLOR[d] && site.domains.includes(d)) return DOMAIN_COLOR[d]
    }
  }
  return MARKER_COLOR[page.type] ?? '#666'
}

export const UI_STRINGS = {
  ru: {
    open:            'Открыть →',
    startStation:    'начальная станция',
    terminus:        'конечная',
    // Заголовки разделов списка — локализованы; всегда по-английски остаётся
    // только легенда-фильтры над картой (см. `legend` ниже). Какая пара
    // используется, решает taxonomy.labelKeys: районы/кварталы или регионы/
    // населённые пункты.
    districts:       'Районы',
    quarters:        'Кварталы',
    regions:         'Регионы',
    settlements:     'Населённые пункты',
    places:          'Достопримечательности',
    railways:        'Железные дороги',
    ferries:         'Паромные переправы',
    concepts:        'Концепции',
    people:          'Персоналии',
    noItems:         'Нет объектов в текущей области — переместите карту или уменьшите масштаб.',
    clearSel:        '✕ Сбросить выделение',
    drawActive:      '◻ Рисуйте область…',
    drawIdle:        '⬚ Выделить зону',
    whereAmI:        '⊕ Где я?',
    locating:        '⊙ Определяю…',
    iAmHere:         '⊙ Я здесь',
    noGeo:           'Геолокация не поддерживается вашим браузером.',
    helpNavTitle:    'Навигация',
    helpNavBody:     'Список обновляется по видимой области при перемещении и зуме.',
    helpSelTitle:    'Выделение зоны',
    helpDesktop:     'Десктоп:',
    helpMobile:      'Мобильный:',
    helpMobileHint:  'кнопка «⬚ Выделить зону» → провести пальцем.',
    helpEsc:         '— сбросить.',
    backToMap:           '← Карта',
    showOnMap:           'Показать на карте →',
    // «Маршрут» уводит с сайта — в Google Карты; стрелка ↗ и подсказка говорят об этом.
    directions:          'Маршрут',
    directionsTitle:     'Маршрут от вас до этого места — откроется в Google Картах',
    nearby:              'Рядом',
    nearbyHint:          'Расстояния — по прямой.',
    searchPlaceholder:   'Поиск по названию и тексту…',
    searchPlaceholderNames: 'Поиск по названию…',
    inText:              'В тексте',
    inTextMore:          'Показаны первые совпадения — уточните запрос.',
    // Мультигородская обвязка — этого не было в одногородних движках.
    about:               'О проекте',
    allSites:           'Все проекты',
    chooseSite:          'Выберите проект',
    groupCities:         'Города',
    groupRural:          'Сельская местность',
    pickerMapHint:       'Наведите на карточку — увидите, где это.',
    // Три формы для согласования с числительным — см. src/plural.ts.
    pages:               { one: 'страница', few: 'страницы', many: 'страниц' },
    fame: {
      // Шкала «насколько объект массово-туристический». Подписи словами, а не
      // цифрами: цифра создавала бы впечатление точности, которой тут нет.
      legend:    'Туристичность',
      hint:      'Сдвиньте влево — останется только то, куда не возят автобусами.',
      all:       'все объекты',
      upTo:      'не туристичнее {n} из 5',
    },
    geo: {
      findMe:  '⊕ Найти меня',
      hint:    'Определим, в каком из городов вы находитесь, и откроем карту вокруг вас.',
      denied:  'Доступ к геолокации запрещён. Разрешите его в настройках браузера и попробуйте снова.',
      failed:  'Не удалось определить местоположение. Попробуйте ещё раз.',
      // {city} и {km} подставляются скриптом.
      far:     'Вы далеко от наших городов. Ближайший — {city}, около {km} км.',
      found:   'Вы рядом с {city} — открываем карту…',
    },
    notes: {
      button:      'Оставить заметку',
      intro:       'Были здесь? Напишите, что увидели, — заметка уйдёт модератору, и, если она добавляет к странице что-то стоящее, попадёт в текст.',
      noteLabel:   'Заметка',
      notePh:      'Что стоит знать тому, кто пойдёт сюда после вас: чего нет на странице, что изменилось, на что обратить внимание…',
      visited:     'Дата посещения',
      name:        'Имя',
      email:       'E-mail',
      optional:    'необязательно',
      submit:      'Отправить заметку',
      privacy:     'Заметка уходит на почту модератора и не публикуется автоматически. E-mail нужен только для ответа и нигде не показывается.',
      ok:          'Спасибо! Заметка отправлена модератору.',
      errShort:    'Заметка слишком короткая — напишите хотя бы пару фраз.',
      errLong:     'Заметка слишком длинная: уместите в 4000 знаков.',
      errLinks:    'Слишком много ссылок в тексте — оставьте не больше двух.',
      errBot:      'Форма не принята: похоже на автоматическую отправку. Попробуйте ещё раз.',
      errRate:     'Слишком много заметок подряд с этого адреса. Попробуйте позже.',
      errBad:      'Проверьте поля: адрес или дата заполнены неверно.',
      errMail:     'Не удалось отправить письмо. Скопируйте текст и пришлите его почтой:',
    },
    legend: LEGEND_LABELS,
  },
  en: {
    open:            'Open →',
    startStation:    'start station',
    terminus:        'terminus',
    districts:       'Districts',
    quarters:        'Quarters',
    regions:         'Regions',
    settlements:     'Settlements',
    places:          'Sights',
    railways:        'Railways',
    ferries:         'Ferries',
    concepts:        'Concepts',
    people:          'People',
    noItems:         'No items in the current view — pan or zoom out.',
    clearSel:        '✕ Clear selection',
    drawActive:      '◻ Draw area…',
    drawIdle:        '⬚ Select area',
    whereAmI:        '⊕ Where am I?',
    locating:        '⊙ Locating…',
    iAmHere:         '⊙ I\'m here',
    noGeo:           'Geolocation is not supported by your browser.',
    helpNavTitle:    'Navigation',
    helpNavBody:     'The list updates to show items in the current map view as you pan and zoom.',
    helpSelTitle:    'Area selection',
    helpDesktop:     'Desktop:',
    helpMobile:      'Mobile:',
    helpMobileHint:  'tap «⬚ Select area» button → drag.',
    helpEsc:         '— clear.',
    backToMap:           '← Map',
    showOnMap:           'Show on map →',
    directions:          'Directions',
    directionsTitle:     'Directions from where you are — opens in Google Maps',
    nearby:              'Nearby',
    nearbyHint:          'Distances are as the crow flies.',
    searchPlaceholder:   'Search names and text…',
    searchPlaceholderNames: 'Search names…',
    inText:              'In the text',
    inTextMore:          'Showing the first matches — narrow the query.',
    about:               'About',
    allSites:           'All projects',
    chooseSite:          'Choose a project',
    groupCities:         'Cities',
    groupRural:          'Countryside',
    pickerMapHint:       'Hover a card to see where it is.',
    pages:               { one: 'page', few: 'pages', many: 'pages' },
    fame: {
      legend:    'Touristiness',
      hint:      'Drag left to keep only what the coaches never stop at.',
      all:       'everything',
      upTo:      'no more touristy than {n} of 5',
    },
    geo: {
      findMe:  '⊕ Find me',
      hint:    'We will work out which of the cities you are in and open the map around you.',
      denied:  'Location access was denied. Allow it in your browser settings and try again.',
      failed:  'Could not determine your location. Please try again.',
      far:     'You are far from our cities. The nearest is {city}, about {km} km away.',
      found:   'You are near {city} — opening the map…',
    },
    notes: {
      button:      'Leave a note',
      intro:       'Been here? Write what you saw — the note goes to the moderator, and if it adds something worth having, it makes it into the page.',
      noteLabel:   'Your note',
      notePh:      'What should the next visitor know: what the page misses, what has changed, what to look out for…',
      visited:     'Date of visit',
      name:        'Name',
      email:       'E-mail',
      optional:    'optional',
      submit:      'Send note',
      privacy:     'The note goes to the moderator by e-mail and is not published automatically. Your address is used only to reply and is never shown.',
      ok:          'Thank you! Your note has been sent to the moderator.',
      errShort:    'The note is too short — a couple of sentences, please.',
      errLong:     'The note is too long: keep it under 4000 characters.',
      errLinks:    'Too many links in the text — two at most.',
      errBot:      'The form was rejected: this looked like an automated submission. Please try again.',
      errRate:     'Too many notes from this address in a row. Please try later.',
      errBad:      'Please check the fields: the address or the date is not valid.',
      errMail:     'The message could not be sent. Copy your text and mail it to:',
    },
    legend: LEGEND_LABELS,
  },
} as const
export type UIStrings = typeof UI_STRINGS.ru

/**
 * Steps on the fame scale. Five, deliberately coarse: the underlying judgement is
 * coarse, and a finer slider would only imply a precision that is not there.
 */
export const FAME_LEVELS = 5

// ── Feature flags ────────────────────────────────────────────────────────────
// Things that are built but not decided on. A flag here is the default; an
// environment variable of the same name overrides it, so a feature can be tried on
// the live site without a commit and switched off again from the host's dashboard.

export const FEATURES = {
  /**
   * The touristiness slider: rates every place 1–5 by how mass-touristic it is and
   * lets the reader filter down to the quiet end. Built and seeded for Dresden and
   * Bratislava, currently OFF while it is judged.
   *
   * What it still gets wrong, for whoever turns it on: the rating is seeded from how
   * many Wikipedia language editions cover an object, which measures how widely it has
   * been written about rather than how many people go — a pilgrimage site scores like
   * a coach stop. And an object the matcher cannot find is rated 1 on the evidence that
   * nothing was written about it, which is usually right and occasionally puts a
   * cathedral in the quietest bucket.
   *
   * The `fame:` values stay in the pages' frontmatter either way. With the flag off
   * they are inert: nothing reads them, the control is not rendered, and no page is
   * filtered.
   */
  fameSlider: false,

  /**
   * `/debug/rural`: every rural site on one map, drawn as the hull of its objects,
   * to judge the clusters against each other. A development aid, never for readers —
   * it breaks the one-site-at-a-time rule on purpose. Off here; turn it on locally
   * with `DEBUG_SITES=on`.
   */
  debugSites: false,

  /**
   * Search in the text of pages (src/search.ts). ON. The switch exists because the
   * index keeps the text of every page in memory, and the host has 512 MB: on
   * 2026-12-03 an index built the wrong way took 776 MB and the site could not
   * start. `TEXT_SEARCH=off` in the host's dashboard builds no index at all; the
   * search box goes back to matching names, tags and areas in the browser.
   */
  textSearch: true,
} as const

/**
 * A flag's state: the environment variable when it says on or off, the default in
 * FEATURES otherwise. Anything else in the variable — a typo, an empty string —
 * counts as unset rather than as a decision.
 */
function flag(envName: string, fallback: boolean): boolean {
  const env = (process.env[envName] ?? '').trim().toLowerCase()
  if (env === 'on' || env === 'true' || env === '1') return true
  if (env === 'off' || env === 'false' || env === '0') return false
  return fallback
}

/** `FAME_SLIDER=on|off` overrides the flag above; unset falls back to it. */
export const fameSliderEnabled = (): boolean => flag('FAME_SLIDER', FEATURES.fameSlider)

/** `TEXT_SEARCH=on|off` overrides the flag above; unset falls back to it. */
export const textSearchEnabled = (): boolean => flag('TEXT_SEARCH', FEATURES.textSearch)

/** `DEBUG_SITES=on|off` overrides the flag above; unset falls back to it. */
export const debugSitesEnabled = (): boolean => flag('DEBUG_SITES', FEATURES.debugSites)

/** Contact shown on the about page and used as the note mailto: fallback. */
export const PROJECT_EMAIL = 'loiter.traveler@gmail.com'

/** Support link on the about page. */
export const KOFI_URL = 'https://ko-fi.com/bonzatina'
