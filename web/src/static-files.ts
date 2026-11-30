import crypto from 'crypto'
import fsSync from 'fs'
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
 * Third-party code kept in the repository and served from here. Only Leaflet:
 * the map library used to come from unpkg.com, and a page whose every marker and
 * list row is drawn by a script waiting for that library is an empty page whenever
 * that host is slow or unreachable — observed as fifteen seconds of blank map. One
 * origin also spares a phone a second connection. `vendor/leaflet/` is the `dist`
 * of the published package, unmodified, with its LICENSE beside it; the version is
 * in the first line of `leaflet.js`.
 */
export const VENDOR_ROOT = path.resolve(__dirname, '../vendor')
export const LEAFLET_CSS = '/vendor/leaflet/leaflet.css'
export const LEAFLET_JS  = '/vendor/leaflet/leaflet.js'

const MOUNTS: [string, string][] = [
  ['/styles/', STYLES_ROOT],
  ['/scripts/', SCRIPTS_ROOT],
  ['/vendor/', VENDOR_ROOT],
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
