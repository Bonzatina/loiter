import type { Site } from './cities'
import type { Lang } from './lang'
import { toClientPages, type WikiPage } from './wiki'
import { spotTypes } from './taxonomy'
import { MARKER_COLOR, DOMAIN_COLOR, UI_STRINGS, FAME_LEVELS, fameSliderEnabled, textSearchEnabled, legendFor } from './constants'
import { renderHeader, renderHtmlDocument } from './shared'
import { versioned, LEAFLET_CSS, LEAFLET_JS } from './static-files'
import { homeUrl, directionsPrefix } from './routes'
import { seoBothLangs } from './seo'

export function renderPage(site: Site, pages: WikiPage[], lang: Lang = 'ru'): string {
  const ui = UI_STRINGS[lang]
  // Only the domains this site has objects for — see legendFor in constants.ts.
  const legend = legendFor(site)

  // Marker colours are narrowed to the same domain set as the legend. Otherwise a
  // page carrying a domain the site never declared would be drawn in that domain's
  // colour while being filtered as an ordinary sight — colour and legend saying
  // different things. Nothing hits this today; it is closed by construction.
  const domainColors = Object.fromEntries(
    Object.entries(DOMAIN_COLOR).filter(([d]) => site.domains.includes(d)),
  )

  // The slider appears only where the ratings exist. Nothing in the registry says
  // which sites have them — the pages do, and rating them is gradual work, so the
  // control shows up on its own as soon as a site has any rated place. The whole
  // feature is still on trial, hence the kill switch.
  // Route lines belong to whichever site serves their page. Without this every one of
  // the five rural sites drew all ten polylines, putting the Danube ferries on the
  // Balaton map.
  //
  // Matched against every page, not only the railway and ferry ones: the Tihany–Szántód
  // ferry is typed `place` in the wiki, and keying on type would have silently dropped
  // its line from the map it belongs to. Whether a page is typed as transport is a
  // content question; whose route it is, is not.
  const servedSlugs = new Set(pages.map(p => p.slug))
  const routes = site.routes.filter(r => servedSlugs.has(r.slug))

  const rated = pages.filter(p => p.type === 'place' && p.fame != null).length
  const showFame = fameSliderEnabled() && rated > 0
  const fameUi = ui.fame

  return renderHtmlDocument({
    lang,
    title: site.brand,
    // `?highlight=…` is the same map with one marker enlarged — not another page.
    seo: seoBothLangs(lang, l => homeUrl(site.slug, l)),
    styles: [
      LEAFLET_CSS,
      '/styles/shared.css',
      '/styles/map.css',
    ],
    body: `
${renderHeader(site, undefined, { current: lang })}

<div class="legend">
  ${Object.entries(legend).map(([type, color]) =>
    `<button class="legend-btn" data-type="${type}"><span class="dot" style="background:${color}"></span>${ui.legend[type] ?? type}</button>`
  ).join('')}
</div>

${showFame ? `<div class="fame-bar">
  <label class="fame-label" for="fame-slider">${fameUi.legend}</label>
  <input type="range" id="fame-slider" min="1" max="${FAME_LEVELS}" step="1" value="${FAME_LEVELS}"
         aria-describedby="fame-hint">
  <output id="fame-readout" for="fame-slider"></output>
  <span id="fame-hint" class="fame-hint">${fameUi.hint}</span>
</div>` : ''}

<div id="map"></div>

<div class="search-wrap">
  <input type="search" id="search-input" placeholder="${textSearchEnabled() ? ui.searchPlaceholder : ui.searchPlaceholderNames}" autocomplete="off">
  <button id="search-clear" aria-label="Clear" style="display:none">✕</button>
</div>

<div class="content" id="list-content"></div>

<script src="${versioned(LEAFLET_JS)}"></script>
<script>
  window.DATA = {
    pages: ${JSON.stringify(toClientPages(pages))},
    textSearch: ${textSearchEnabled()},
    routes: ${JSON.stringify(routes)},
    colors: ${JSON.stringify(MARKER_COLOR)},
    domainColors: ${JSON.stringify(domainColors)},
    legendTypes: ${JSON.stringify(Object.keys(legend))},
    legendColors: ${JSON.stringify(legend)},
    lang: ${JSON.stringify(lang)},
    ui: ${JSON.stringify(ui)},
    site: ${JSON.stringify({
      slug: site.slug,
      center: site.center,
      zoom: site.zoom,
      stateKey: site.stateKey,
    })},
    taxonomy: ${JSON.stringify({
      areaType: site.taxonomy.areaType,
      subareaType: site.taxonomy.subareaType,
      routeKinds: site.taxonomy.routeKinds,
      labelKeys: site.taxonomy.labelKeys,
    })},
    directions: ${JSON.stringify({
      prefix: directionsPrefix(site.taxonomy.travelMode),
      types: spotTypes(site.taxonomy),
    })},
    fame: ${showFame ? JSON.stringify({
      levels: FAME_LEVELS,
      labelAll: fameUi.all,
      labelUpTo: fameUi.upTo,
    }) : 'null'}
  }
</script>
<script src="${versioned('/scripts/map.js')}"></script>`,
  })
}
