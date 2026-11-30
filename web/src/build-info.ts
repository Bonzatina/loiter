import { execFileSync } from 'child_process'
import { FAMILY_ROOT } from './cities'

// ── When the site last changed ───────────────────────────────────────────────
// The footer used to print today's date, which read as "updated today" on a page
// nobody had touched in months. The date that is true for the whole site is the
// family repository's last commit: engine changes land there, and so does every
// content change, because the nightly job commits the moved submodule pointers.

let cached: string | null | undefined

/** `YYYY-MM-DD` of the last commit, or null where there is no git to ask. */
export function lastUpdated(): string | null {
  if (cached !== undefined) return cached
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs'], {
      cwd: FAMILY_ROOT, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000,
    }).trim()
    cached = /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null
  } catch {
    cached = null
  }
  return cached
}
