import { marked } from 'marked'

// ── Page body pipeline ───────────────────────────────────────────────────────
// Page bodies were written for a single-site app. Everything that adapts them to
// the combined site happens here, on the text, so the source markdown never has to
// change and stays valid in the standalone subproject app.
//
// Pure functions of their arguments: no registry, no disk, no request. Where a link
// or an image should point is decided by the caller and handed in.

/**
 * The detail template already renders the frontmatter `title` as the page <h1>.
 * Every page body also opens with a `# Title` heading (nice when reading the raw
 * .md), which would render a second, duplicate <h1> after the meta badges —
 * strip that leading H1 so the title isn't shown twice.
 */
export function stripLeadingH1(text: string): string {
  return text.replace(/^\s*#\s+.*(\r?\n)+/, '')
}

/**
 * `[[Slug]]` and `[[Slug|Label]]` → markdown links. `prefixFor` names the URL
 * prefix a target lives under: for a city that is always the city itself, for the
 * rural wiki it may be a sibling site — see `linkResolver` in server.ts.
 *
 * The pipe may arrive escaped (`[[Slug\|Label]]`): inside a markdown table a bare
 * `|` would end the cell, so pages write it with a backslash.
 */
export function processWikilinks(text: string, prefixFor: (slug: string) => string): string {
  const link = (slug: string, label: string): string =>
    `[${label}](${prefixFor(slug.trim())}/${encodeURIComponent(slug.trim())})`
  return text
    .replace(/\[\[([^\]|]+?)\\?\|([^\]]+)\]\]/g, (_, slug, label) => link(slug, label))
    .replace(/\[\[([^\]]+)\]\]/g, (_, slug) => link(slug, slug))
}

/**
 * Bodies embed images as `/assets/name.jpg`. Rewrite that root-relative path to
 * `assetsBase` (the site's own `/{slug}/assets`). Only the exact `/assets/` prefix
 * of an image is touched — an absolute URL to another host (`https://…/assets/…`)
 * is left alone.
 */
export function processAssetPaths(text: string, assetsBase: string): string {
  return text.replace(/(!\[[^\]]*\]\()\/assets\//g, `$1${assetsBase}/`)
}

/**
 * Every image but the first is fetched only as the reader scrolls towards it. The
 * first is left eager on purpose: it sits at the top of the page, is usually the
 * largest thing in view, and deferring it would slow down exactly the picture the
 * reader is waiting for. Runs on rendered HTML, where an `<img` typed inside a code
 * block is already `&lt;img` and cannot be mistaken for a tag.
 */
export function lazyImages(html: string): string {
  let n = 0
  return html.replace(/<img /g, tag => (n++ === 0 ? tag : '<img loading="lazy" decoding="async" '))
}

/**
 * The opening prose of a page as plain text, for `<meta name="description">`: the
 * first block that is a paragraph — not a heading, an image, a table, a list or a
 * quote — with its markup removed, cut at a word boundary. Empty when a page has
 * no such paragraph; the caller then sends no description rather than an invented one.
 */
export function excerpt(content: string, max = 160): string {
  const blocks = stripLeadingH1(content).split(/\r?\n\s*\r?\n/)
  for (const block of blocks) {
    const first = block.trim()
    if (!first || /^(#|!\[|\||>|[-*+] |\d+\. |---|```|<)/.test(first)) continue
    const text = first
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')                    // images
      .replace(/\[\[([^\]|]+?)\\?\|([^\]]+)\]\]/g, '$2')       // [[slug|label]]
      .replace(/\[\[([^\]]+)\]\]/g, '$1')                      // [[slug]]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')                 // [text](url)
      .replace(/[*_`★]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
    if (text.length < 20) continue                             // a caption, a stray line
    if (text.length <= max) return text
    const cut = text.slice(0, max)
    return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 30)).replace(/[\s,;:—–-]+$/, '')}…`
  }
  return ''
}

/** Markdown body (frontmatter already removed) → HTML for the detail page. */
export function renderBody(
  content: string,
  prefixFor: (slug: string) => string,
  assetsBase: string,
): string {
  const text = processAssetPaths(
    processWikilinks(stripLeadingH1(content), prefixFor),
    assetsBase,
  )
  return lazyImages(marked.parse(text) as string)
}
