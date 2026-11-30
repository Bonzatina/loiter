import { test } from 'node:test'
import assert from 'node:assert/strict'
import { excerpt } from '../src/markdown'
import { renderSeoHead, seoBothLangs, seoForPage, renderRobots, absoluteUrl } from '../src/seo'
import { homeUrl } from '../src/routes'

test('excerpt: the first paragraph, past the title, the image and the table', () => {
  const md = [
    '# Цвингер',
    '',
    '![Цвингер](/assets/zwinger.jpg)',
    '',
    '| Год | 1728 |',
    '|---|---|',
    '',
    'Дворцовый ансамбль в центре **Дрездена**, построенный [[Poppelmann|Пёппельманом]] для [[August-der-Starke]]. ★★★',
    '',
    'Второй абзац.',
  ].join('\n')
  assert.equal(
    excerpt(md),
    'Дворцовый ансамбль в центре Дрездена, построенный Пёппельманом для August-der-Starke.',
  )
})

test('excerpt: markdown links keep their text, headings and lists are skipped', () => {
  assert.equal(
    excerpt('## Раздел\n\n- пункт списка, достаточно длинный для абзаца\n\nСм. [официальный сайт](https://example.org) музея и его `коллекцию`.'),
    'См. официальный сайт музея и его коллекцию.',
  )
})

test('excerpt: a long paragraph is cut at a word, with an ellipsis', () => {
  const out = excerpt('слово '.repeat(60))
  assert.ok(out.length <= 161, `too long: ${out.length}`)
  assert.match(out, /слово…$/)
  assert.doesNotMatch(out, /\s…$/)
})

test('excerpt: nothing to say is an empty string, not an invention', () => {
  assert.equal(excerpt('# Только заголовок\n\n![](/assets/a.jpg)\n'), '')
  assert.equal(excerpt(''), '')
})

test('seo head: canonical, both languages and x-default pointing at Russian', () => {
  const head = renderSeoHead(seoBothLangs('en', l => homeUrl('berlin', l)))
  assert.match(head, /<link rel="canonical" href="[^"]*\/en\/berlin"\/>/)
  assert.match(head, /hreflang="ru" href="[^"]*\/berlin"\/>/)
  assert.match(head, /hreflang="en" href="[^"]*\/en\/berlin"\/>/)
  const ru = /hreflang="ru" href="([^"]*)"/.exec(head)?.[1]
  const xDefault = /hreflang="x-default" href="([^"]*)"/.exec(head)?.[1]
  assert.ok(ru && !ru.endsWith('/en/berlin'))
  assert.equal(xDefault, ru)
  assert.doesNotMatch(head, /description/)
})

test('seo head: no alternates when only one language exists; description is escaped', () => {
  const head = renderSeoHead({ canonical: '/berlin/X', description: 'Дом "У льва" & <сад>' })
  assert.doesNotMatch(head, /hreflang/)
  assert.match(head, /content="Дом &quot;У льва&quot; &amp; &lt;сад&gt;"/)
  assert.equal(renderSeoHead(undefined), '')
})

test('page seo: a translated page is canonical in its own language, with alternates', () => {
  const seo = seoForPage({ owner: 'berlin', slug: 'Hauptbahnhof', shown: 'en', hasEn: true, description: 'x' })
  assert.deepEqual(seo, {
    canonical: '/en/berlin/Hauptbahnhof',
    alternates: { ru: '/berlin/Hauptbahnhof', en: '/en/berlin/Hauptbahnhof' },
    description: 'x',
  })
})

test('page seo: Russian text served under /en belongs to the Russian address', () => {
  const seo = seoForPage({ owner: 'berlin', slug: 'Hauptbahnhof', shown: 'ru', hasEn: false, description: '' })
  assert.deepEqual(seo, { canonical: '/berlin/Hauptbahnhof', alternates: undefined, description: undefined })
})

test('page seo: a page shown on a sibling site is indexed under its owner', () => {
  const seo = seoForPage({ owner: 'balaton', slug: 'Mátyás király', shown: 'ru', hasEn: true })
  assert.equal(seo.canonical, '/balaton/M%C3%A1ty%C3%A1s%20kir%C3%A1ly')
})

test('robots: keeps crawlers off the form endpoint and names the sitemap', () => {
  const robots = renderRobots('http://localhost:4848')
  assert.match(robots, /^User-agent: \*$/m)
  assert.match(robots, /^Disallow: \/note$/m)
  assert.match(robots, /^Sitemap: https?:\/\/.+\/sitemap\.xml$/m)
})

test('absoluteUrl joins an origin and a path without doubling the slash', () => {
  assert.equal(absoluteUrl('/berlin', 'https://example.org'), 'https://example.org/berlin')
  assert.equal(absoluteUrl('/', 'https://example.org'), 'https://example.org/')
})
