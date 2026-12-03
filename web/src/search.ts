import fs from 'fs/promises'
import matter from 'gray-matter'
import type { Site } from './cities'
import type { Lang } from './lang'
import { loadWikiPages, contentGeneration } from './wiki'
import { stripLeadingH1 } from './markdown'
import { esc } from './html'
import { textSearchEnabled } from './constants'

// ── Search in the text of the pages ──────────────────────────────────────────
// The search box on the map matches titles, tags and area names in the browser,
// against the page list it already holds. That finds a page ABOUT something and
// misses every page that MENTIONS it. This is the other half: the query goes to
// the server, which looks through the page bodies of one site and answers with
// the pages that contain it and a fragment of text around the match.
//
// On the server, because the alternative is shipping every page body to a phone
// on mobile data before the first keystroke. Inside one site, like the map and
// the list: there is no search across sites.
//
// Deliberately simple. Ranking is matches per length of text, there is no real morphology
// — see `stem` — and no index structure: a site is a few hundred pages, and a
// scan of their text takes a couple of milliseconds.

export const QUERY_MIN = 3
export const QUERY_MAX = 80
export const RESULT_LIMIT = 50

// With the feature switched off (TEXT_SEARCH=off, see FEATURES.textSearch) nothing
// below reads a file: no index is built at startup or on a request, and every
// search answers empty.

// ── Text ─────────────────────────────────────────────────────────────────────

/**
 * Markdown body → the words a reader sees, on one line. Images go, links keep
 * their text, wikilinks their label; table pipes, heading marks and emphasis go.
 */
export function plainText(content: string): string {
  return stripLeadingH1(content)
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[([^\]|]+?)\\?\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s*\|?[\s:|-]*\|[\s:|-]*$/gm, ' ')   // table separator rows
    // A heading keeps its words — they are searchable — and gets a full stop, so
    // that in a fragment «Герб» the heading does not run into «Герб рассказывает…»
    // the sentence as «Герб Герб рассказывает».
    .replace(/^#{1,6}\s+(.*?)\s*$/gm, (_, h: string) => (/[.!?:…]$/.test(h) ? h : `${h}.`))
    .replace(/[*_`|★]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * The form text is compared in: lower case, no diacritics, `ё` as `е` — the same
 * folding the map's own search applies, so `matyas` finds `Mátyás` and `елка`
 * finds `ёлка`. One output character per input character, always: a match found
 * at a position in the folded text is cut out of the original at the same one.
 */
export function fold(text: string): string {
  // Pieces joined at the end, NOT `out += …`: appending a character at a time leaves
  // V8 holding the string as a tree of concatenations, some 30 bytes a character.
  // The index of the rural wiki took 270 MB that way and 55 MB this way, and the
  // 270 put a 512 MB host out of memory at startup.
  const out: string[] = []
  for (const ch of text.normalize('NFC')) {
    const f = ch.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    // A character outside the BMP is two code units; keep the folded text the same
    // length as the original so positions agree.
    out.push((f[0] ?? ' ').padEnd(ch.length, ' '))
  }
  return out.join('')
}

/** NFC first, so `fold` and the text it was made from have equal length. */
const canonical = (text: string): string => text.normalize('NFC')

// ── Query ────────────────────────────────────────────────────────────────────

// Longest first: the first ending that fits AND leaves a long enough stem is taken.
const RU_ENDINGS = [
  'ами', 'ями', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими',
  'ах', 'ях', 'ов', 'ев', 'еи', 'ои', 'ии', 'ыи', 'ая', 'яя', 'ое', 'ее', 'ые', 'ие',
  'ом', 'ем', 'ам', 'ям', 'ую', 'юю',
  'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь',
]
const EN_ENDINGS = ['es', 's']
const STEM_MIN = 4
const WORD_MIN = 5

/**
 * A word without its ending, so that «музеи» finds «музея» and `churches` finds
 * `church`. This is not morphology: it cuts one common ending off a long enough
 * word and matches what is left as the START of a word in the text. It misses
 * stem changes (`день` / `дня`) and over-matches now and then, which is the right
 * way to be wrong for a search box — a spare result costs less than a missing one.
 * Works on folded text, hence `еи`, `ои` where the eye expects «ей», «ой».
 */
export function stem(word: string): string {
  if (word.length < WORD_MIN) return word
  for (const ending of /[а-я]/.test(word) ? RU_ENDINGS : EN_ENDINGS) {
    // «музеи» is not «муз» + «еи»: an ending that would leave too little is passed
    // over for a shorter one — here «и», leaving «музе», which also begins «музея».
    if (word.endsWith(ending) && word.length - ending.length >= STEM_MIN) {
      return word.slice(0, -ending.length)
    }
  }
  return word
}

/** Query → the stems every result must contain. Empty when there is nothing to search for. */
export function queryStems(q: string): string[] {
  const folded = fold(q.slice(0, QUERY_MAX))
  const words = folded.split(/[^\p{L}\p{N}]+/u).filter(w => w.length >= 2)
  if (words.join('').length < QUERY_MIN) return []
  return [...new Set(words.map(stem))]
}

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Every place `stems` begin a word in `folded`: [start, end) of the whole word. */
function findWords(folded: string, stems: string[]): [number, number][] {
  const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${stems.map(escapeRe).join('|')})[\\p{L}\\p{N}]*`, 'gu')
  const out: [number, number][] = []
  for (const m of folded.matchAll(re)) out.push([m.index, m.index + m[0].length])
  return out
}

// ── Snippet ──────────────────────────────────────────────────────────────────

const BEFORE = 70
const AFTER = 130

/**
 * A fragment of `text` around the first match, as HTML: escaped, the matched
 * words in `<mark>`. Cut at word boundaries, with an ellipsis on a cut side.
 */
export function snippet(text: string, hits: [number, number][]): string {
  if (!hits.length) return ''
  let from = Math.max(0, hits[0][0] - BEFORE)
  let to = Math.min(text.length, hits[0][0] + AFTER)
  if (from > 0) { const sp = text.indexOf(' ', from); if (sp !== -1 && sp < hits[0][0]) from = sp + 1 }
  if (to < text.length) { const sp = text.lastIndexOf(' ', to); if (sp > hits[0][1]) to = sp }

  let html = from > 0 ? '…' : ''
  let at = from
  for (const [s, e] of hits) {
    if (s < at || e > to) continue
    html += `${esc(text.slice(at, s))}<mark>${esc(text.slice(s, e))}</mark>`
    at = e
  }
  html += esc(text.slice(at, to).replace(/[\s,;:—–-]+$/, ''))
  return html + (to < text.length ? '…' : '')
}

// ── Index ────────────────────────────────────────────────────────────────────

interface Doc { slug: string; text: string; folded: string }
interface Index { generation: number; docs: Doc[] }

const indexes = new Map<string, Index>()
const building = new Map<string, Promise<Index>>()

// One Doc per FILE, shared by every index that reads it. A page without an
// `.en.md` is the same file in both languages, and a page shown on several sites
// of one subproject (the rural concepts and people, on nine) is the same file on
// each: indexed separately, every copy held its text over again. Kept per content
// root and dropped when that root's content changes.
const fileDocs = new Map<string, { generation: number; docs: Map<string, Doc> }>()

function docsOf(root: string, generation: number): Map<string, Doc> {
  const hit = fileDocs.get(root)
  if (hit && hit.generation === generation) return hit.docs
  const docs = new Map<string, Doc>()
  fileDocs.set(root, { generation, docs })
  return docs
}

/**
 * The text of every page of a site in one language — what a reader of that
 * language is actually shown: the `.en.md` where there is one, the Russian file
 * otherwise. Built on the first search and kept until the content changes.
 */
async function indexFor(site: Site, lang: Lang): Promise<Index> {
  const key = `${site.slug}|${lang}`
  const generation = contentGeneration(site)
  const hit = indexes.get(key)
  if (hit && hit.generation === generation) return hit
  const pending = building.get(key)
  if (pending) return pending

  const build = (async (): Promise<Index> => {
    const docs: Doc[] = []
    const shared = docsOf(site.dir, generation)
    for (const page of await loadWikiPages(site)) {
      const file = lang === 'en' && page.hasEn ? page.filePath.replace(/\.md$/, '.en.md') : page.filePath
      let doc = shared.get(file)
      if (!doc) {
        let raw: string
        try { raw = await fs.readFile(file, 'utf-8') } catch { continue }   // removed since the list was read
        const text = canonical(plainText(matter(raw).content))
        doc = { slug: page.slug, text, folded: fold(text) }
        shared.set(file, doc)
      }
      docs.push(doc)
    }
    const index = { generation, docs }
    indexes.set(key, index)
    return index
  })().finally(() => building.delete(key))

  building.set(key, build)
  return build
}

// ── Search ───────────────────────────────────────────────────────────────────

export interface TextHit {
  slug: string
  /** HTML: escaped text with the matched words in `<mark>`. */
  snippet: string
}

export interface SearchResult {
  hits: TextHit[]
  /** True when more pages matched than are returned. */
  more: boolean
}

/**
 * How much of a page is about the query: matches per length of text, not matches
 * alone. Counting alone put the long overview pages on top of everything — a
 * district page mentions every museum in the district once — above the page that
 * is actually about the thing. The constant keeps a two-line stub with one
 * mention from outranking a real page with five.
 */
const DENSITY_FLOOR = 600
const density = (f: { doc: Doc; hits: unknown[] }): number =>
  f.hits.length / (f.doc.text.length + DENSITY_FLOOR)

/** Search one already-built set of documents. Every stem must occur in a page. */
export function searchDocs(docs: Doc[], stems: string[], limit = RESULT_LIMIT): SearchResult {
  if (!stems.length) return { hits: [], more: false }
  const found: { doc: Doc; hits: [number, number][] }[] = []
  for (const doc of docs) {
    if (!stems.every(s => findWords(doc.folded, [s]).length > 0)) continue
    found.push({ doc, hits: findWords(doc.folded, stems) })
  }
  found.sort((a, b) => density(b) - density(a))
  return {
    hits: found.slice(0, limit).map(({ doc, hits }) => ({ slug: doc.slug, snippet: snippet(doc.text, hits) })),
    more: found.length > limit,
  }
}

export async function searchSite(site: Site, lang: Lang, q: string): Promise<SearchResult> {
  const stems = queryStems(q)
  if (!textSearchEnabled() || !stems.length) return { hits: [], more: false }
  return searchDocs((await indexFor(site, lang)).docs, stems)
}

/**
 * Builds every index ahead of the first search, one after another so the server
 * stays responsive meanwhile. Without it the first reader to search a site waits
 * while its few hundred files are read — about a second here, more on a slow disk.
 */
export async function warmSearch(sites: Site[]): Promise<number> {
  let docs = 0
  if (!textSearchEnabled()) return docs
  for (const site of sites) {
    for (const lang of ['ru', 'en'] as const) docs += (await indexFor(site, lang)).docs.length
  }
  return docs
}

/** For tests: documents from raw markdown bodies. */
export function docsFrom(pages: { slug: string; content: string }[]): Doc[] {
  return pages.map(p => {
    const text = canonical(plainText(p.content))
    return { slug: p.slug, text, folded: fold(text) }
  })
}
