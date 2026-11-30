import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stripLeadingH1, processWikilinks, processAssetPaths, renderBody, lazyImages } from '../src/markdown'
import { esc } from '../src/html'
import { versioned, LEAFLET_CSS, LEAFLET_JS } from '../src/static-files'

const here = (): string => '/berlin'

test('stripLeadingH1 removes the opening heading and nothing else', () => {
  assert.equal(stripLeadingH1('# Title\n\nBody'), 'Body')
  assert.equal(stripLeadingH1('\n\n# Title\r\n\r\nBody'), 'Body')
  assert.equal(stripLeadingH1('Intro\n\n# Later\n'), 'Intro\n\n# Later\n')
  // A second-level heading is not the page title.
  assert.equal(stripLeadingH1('## Section\n\nBody'), '## Section\n\nBody')
  // Only the first of two.
  assert.equal(stripLeadingH1('# One\n\n# Two\n'), '# Two\n')
})

test('wikilinks: bare, labelled, and with the pipe escaped for a table cell', () => {
  assert.equal(processWikilinks('[[Hauptbahnhof]]', here), '[Hauptbahnhof](/berlin/Hauptbahnhof)')
  assert.equal(processWikilinks('[[Hauptbahnhof|вокзал]]', here), '[вокзал](/berlin/Hauptbahnhof)')
  assert.equal(processWikilinks('[[Hauptbahnhof\\|вокзал]]', here), '[вокзал](/berlin/Hauptbahnhof)')
})

test('wikilinks: the slug is trimmed and percent-encoded, the label kept as written', () => {
  assert.equal(
    processWikilinks('[[ Mátyás-templom ]]', here),
    '[ Mátyás-templom ](/berlin/M%C3%A1ty%C3%A1s-templom)',
  )
  assert.equal(processWikilinks('[[A B|x]]', here), '[x](/berlin/A%20B)')
})

test('wikilinks: several on one line stay separate', () => {
  assert.equal(
    processWikilinks('[[A]] и [[B|бэ]], затем [[C]]', here),
    '[A](/berlin/A) и [бэ](/berlin/B), затем [C](/berlin/C)',
  )
})

test('wikilinks: the prefix is chosen per target, with the trimmed slug', () => {
  const seen: string[] = []
  const prefixFor = (slug: string): string => {
    seen.push(slug)
    return slug === 'Tihany' ? '/balaton' : '/dunakanyar'
  }
  assert.equal(
    processWikilinks('[[ Tihany ]] и [[Visegrád|Вышеград]]', prefixFor),
    '[ Tihany ](/balaton/Tihany) и [Вышеград](/dunakanyar/Visegr%C3%A1d)',
  )
  assert.deepEqual(seen.sort(), ['Tihany', 'Visegrád'])
})

test('wikilinks: ordinary markdown links are left alone', () => {
  const text = '[сайт](https://example.org/a) и ![фото](/assets/a.jpg)'
  assert.equal(processWikilinks(text, here), text)
})

test('asset paths: root-relative images move into the site namespace', () => {
  assert.equal(
    processAssetPaths('![Фото](/assets/a.jpg) ![](/assets/b.png)', '/berlin/assets'),
    '![Фото](/berlin/assets/a.jpg) ![](/berlin/assets/b.png)',
  )
})

test('asset paths: other hosts and plain links are not touched', () => {
  const text = '![x](https://example.org/assets/a.jpg) [файл](/assets/a.jpg)'
  assert.equal(processAssetPaths(text, '/berlin/assets'), text)
})

test('renderBody: title stripped, links and images rewritten, markdown rendered', () => {
  const html = renderBody(
    '# Заголовок\n\nСм. [[Zwinger|Цвингер]].\n\n![Вид](/assets/zwinger.jpg)\n',
    () => '/en/dresden',
    '/dresden/assets',
  )
  assert.doesNotMatch(html, /<h1/)
  assert.match(html, /<a href="\/en\/dresden\/Zwinger">Цвингер<\/a>/)
  assert.match(html, /<img src="\/dresden\/assets\/zwinger\.jpg" alt="Вид">/)
})

test('renderBody: a wikilink with an escaped pipe survives inside a table', () => {
  const html = renderBody(
    '| Объект |\n|---|\n| [[Zwinger\\|Цвингер]] |\n',
    () => '/dresden',
    '/dresden/assets',
  )
  assert.match(html, /<td><a href="\/dresden\/Zwinger">Цвингер<\/a><\/td>/)
})

test('lazyImages: the first image stays eager, the rest are deferred', () => {
  assert.equal(
    lazyImages('<p><img src="a.jpg" alt=""></p><p><img src="b.jpg" alt=""><img src="c.jpg" alt=""></p>'),
    '<p><img src="a.jpg" alt=""></p><p><img loading="lazy" decoding="async" src="b.jpg" alt="">' +
    '<img loading="lazy" decoding="async" src="c.jpg" alt=""></p>',
  )
  assert.equal(lazyImages('<p>без картинок</p>'), '<p>без картинок</p>')
})

test('renderBody: an <img typed inside a code block is not counted as an image', () => {
  const html = renderBody(
    '`<img src="x">`\n\n![А](/assets/a.jpg)\n\n![Б](/assets/b.jpg)\n',
    () => '/dresden',
    '/dresden/assets',
  )
  assert.match(html, /<img src="\/dresden\/assets\/a\.jpg"/)
  assert.match(html, /<img loading="lazy" decoding="async" src="\/dresden\/assets\/b\.jpg"/)
})

test('versioned: own stylesheets and scripts get a fingerprint, the rest pass through', () => {
  assert.match(versioned('/styles/shared.css'), /^\/styles\/shared\.css\?v=[0-9a-f]{8}$/)
  assert.match(versioned('/scripts/map.js'), /^\/scripts\/map\.js\?v=[0-9a-f]{8}$/)
  assert.equal(versioned('/styles/shared.css'), versioned('/styles/shared.css'))
  assert.notEqual(versioned('/styles/shared.css').split('?')[1], versioned('/styles/map.css').split('?')[1])
  assert.equal(versioned('/styles/no-such-file.css'), '/styles/no-such-file.css')
  assert.equal(versioned('https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'), 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css')
  assert.equal(versioned('/berlin/assets/a.jpg'), '/berlin/assets/a.jpg')
  // The map library comes out of the installed package; no fingerprint here would
  // mean the package is missing or its dist has moved.
  assert.match(versioned(LEAFLET_JS), /^\/vendor\/leaflet\/leaflet\.js\?v=[0-9a-f]{8}$/)
  assert.match(versioned(LEAFLET_CSS), /^\/vendor\/leaflet\/leaflet\.css\?v=[0-9a-f]{8}$/)
})

test('esc neutralises markup and both kinds of quote', () => {
  assert.equal(
    esc(`<img src=x onerror="a('1')">&`),
    '&lt;img src=x onerror=&quot;a(&#39;1&#39;)&quot;&gt;&amp;',
  )
})
