import crypto from 'crypto'
import fsSync from 'fs'
import { createRequire } from 'module'
import path from 'path'
import { fileURLToPath } from 'url'

// ── The engine's own static files ────────────────────────────────────────────
// Stylesheets and scripts are linked with a fingerprint of their content —
// `/styles/map.css?v=3f9a1c2e` — so the browser may keep them for a year and
// still picks up a change at once, because a changed file is a different URL.
// Without the fingerprint the choice was between revalidating every file on every
// page view (what the site did) and a cache lifetime during which a fresh page
// could be styled by a stale stylesheet.

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const STYLES_ROOT  = path.resolve(__dirname, '../styles')
export const SCRIPTS_ROOT = path.resolve(__dirname, '../scripts')
export const OWN_ASSETS   = path.resolve(__dirname, '../assets')

/**
 * Leaflet, served from this server out of the installed npm package.
 *
 * Not from a CDN: a page whose every marker and list row is drawn by a script
 * waiting for the library is an empty page whenever that host is slow or
 * unreachable — observed as fifteen seconds of blank map with unpkg.com. One
 * origin also spares a phone a second connection.
 *
 * Not copied into the repository either: as a dependency its version is pinned in
 * package.json, its bytes are checked by npm against the lockfile's integrity
 * hash, and `npm outdated` and Dependabot say when a new one is out.
 *
 * The version is pinned EXACTLY and must be raised by hand. Leaflet 2 drops the
 * global `L` that scripts/map.js and scripts/cities.js are written against, so
 * taking it means rewriting both and looking at a map — not merging a bump.
 */
export const LEAFLET_ROOT = path.join(
  path.dirname(createRequire(import.meta.url).resolve('leaflet/package.json')),
  'dist',
)
/** URL prefix the package's `dist` is mounted at. `vendor` is a reserved segment. */
export const LEAFLET_MOUNT = '/vendor/leaflet'
export const LEAFLET_CSS = `${LEAFLET_MOUNT}/leaflet.css`
export const LEAFLET_JS  = `${LEAFLET_MOUNT}/leaflet.js`

const MOUNTS: [string, string][] = [
  ['/styles/', STYLES_ROOT],
  ['/scripts/', SCRIPTS_ROOT],
  [`${LEAFLET_MOUNT}/`, LEAFLET_ROOT],
]

/** Fingerprints by file path, recomputed only when the file's mtime moves. */
const seen = new Map<string, { mtimeMs: number; hash: string }>()

function fingerprint(file: string): string | undefined {
  let mtimeMs: number
  try { mtimeMs = fsSync.statSync(file).mtimeMs } catch { return undefined }
  const hit = seen.get(file)
  if (hit && hit.mtimeMs === mtimeMs) return hit.hash
  const hash = crypto.createHash('sha1').update(fsSync.readFileSync(file)).digest('hex').slice(0, 8)
  seen.set(file, { mtimeMs, hash })
  return hash
}

/**
 * `/styles/x.css` → `/styles/x.css?v={fingerprint}`. Anything that is not one of
 * the engine's own stylesheets or scripts — an absolute URL, a missing file — comes
 * back unchanged. The stat per call is what lets an edit show up without a restart.
 */
export function versioned(url: string): string {
  for (const [prefix, root] of MOUNTS) {
    if (!url.startsWith(prefix)) continue
    const hash = fingerprint(path.join(root, url.slice(prefix.length)))
    return hash ? `${url}?v=${hash}` : url
  }
  return url
}

/** A year, immutable: only ever sent for a URL that carries a fingerprint. */
export const IMMUTABLE = 'public, max-age=31536000, immutable'

/**
 * Photographs keep their filename when they are re-encoded or replaced, so they
 * cannot be cached forever. A day spares the revalidation round-trip for every
 * image on every page of a visit, and bounds how long a replaced photo lingers.
 */
export const IMAGE_MAX_AGE = '1d'
