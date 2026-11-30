import { test } from 'node:test'
import assert from 'node:assert/strict'
import { plainText, fold, stem, queryStems, snippet, searchDocs, docsFrom } from '../src/search'

test('plainText: what a reader sees, on one line', () => {
  const md = [
    '# Заголовок',
    '',
    '![Фото](/assets/a.jpg)',
    '',
    '## Раздел',
    '',
    'Построен **Вальтером** [[Gropius|Гропиусом]] в [1926](https://example.org) году. ★★★',
    '',
    '| Год | Событие |',
    '|---|---|',
    '| 1926 | открытие |',
  ].join('\n')
  assert.equal(plainText(md), 'Раздел. Построен Вальтером Гропиусом в 1926 году. Год Событие 1926 открытие')
  // A heading that already ends a sentence is left as it is.
  assert.equal(plainText('## Что это?\n\nТекст.'), 'Что это? Текст.')
})

test('fold: case, diacritics and ё, one character for one character', () => {
  assert.equal(fold('Mátyás Templom'), 'matyas templom')
  assert.equal(fold('Ёлка'), 'елка')
  assert.equal(fold('Wrocław'), 'wrocław'.replace('ł', 'ł'))   // ł has no decomposition: kept
  for (const s of ['Mátyás', 'Ёлка, йод', 'Škoda', 'áb', '😀 x']) {
    assert.equal(fold(s).length, s.normalize('NFC').length, `length differs for ${JSON.stringify(s)}`)
  }
})

test('stem: one ending off a long word, short words left alone', () => {
  assert.equal(stem('музеи'), 'музе')
  assert.equal(stem('музея'), 'музе')
  assert.equal(stem('церковь'), 'церков')
  assert.equal(stem('готическои'), 'готическ')     // folded «готической»
  assert.equal(stem('мост'), 'мост')
  assert.equal(stem('дом'), 'дом')
  assert.equal(stem('churches'), 'church')
  assert.equal(stem('bridges'), 'bridg')
  assert.equal(stem('bus'), 'bus')
})

test('queryStems: folded, split, deduplicated; too short is nothing', () => {
  assert.deepEqual(queryStems('Гропиус'), ['гропиус'])
  assert.deepEqual(queryStems('  Готическая   церковь '), ['готическ', 'церков'])
  assert.deepEqual(queryStems('ab'), [])
  assert.deepEqual(queryStems('а б'), [])
  assert.deepEqual(queryStems(''), [])
  assert.deepEqual(queryStems('музей музея'), ['музе'])
})

const docs = docsFrom([
  { slug: 'bauhaus', content: '# Баухаус\n\nШкола основана Вальтером Гропиусом в 1919 году. Гропиус руководил ею до 1928 года.' },
  { slug: 'church', content: '# Церковь\n\nГотическая церковь XIV века с музеем в крипте.' },
  { slug: 'museum', content: '# Музей\n\nВ музее хранится модель, которую Гропиус подарил городу; рядом готические своды.' },
  { slug: 'matyas', content: '# Mátyás\n\nA Mátyás-templom tornya.' },
])

test('search: finds a mention, more mentions first', () => {
  const r = searchDocs(docs, queryStems('гропиус'))
  assert.deepEqual(r.hits.map(h => h.slug), ['bauhaus', 'museum'])
  assert.equal(r.more, false)
})

test('search: a page about the thing outranks a long page that mentions it more', () => {
  const filler = 'Район велик и разнообразен, в нём много улиц, площадей и парков. '.repeat(60)
  const ranked = docsFrom([
    { slug: 'district', content: `Здесь жил Гропиус. ${filler} Гропиус строил тут. ${filler} И снова Гропиус.` },
    { slug: 'house', content: 'Дом построил Гропиус в 1926 году; Гропиус жил в нём до отъезда.' },
  ])
  assert.deepEqual(searchDocs(ranked, queryStems('гропиус')).hits.map(h => h.slug), ['house', 'district'])
})

test('search: another form of the word still matches', () => {
  assert.deepEqual(searchDocs(docs, queryStems('музеи')).hits.map(h => h.slug).sort(), ['church', 'museum'])
  assert.deepEqual(searchDocs(docs, queryStems('готический')).hits.map(h => h.slug).sort(), ['church', 'museum'])
})

test('search: every word of the query must be on the page', () => {
  assert.deepEqual(searchDocs(docs, queryStems('готическая церковь')).hits.map(h => h.slug), ['church'])
  assert.deepEqual(searchDocs(docs, queryStems('гропиус церковь')).hits, [])
})

test('search: a stem matches the start of a word, not its middle', () => {
  // «род» must not find «городу»
  assert.deepEqual(searchDocs(docs, ['род']).hits, [])
})

test('search: diacritics are ignored on both sides', () => {
  assert.deepEqual(searchDocs(docs, queryStems('matyas')).hits.map(h => h.slug), ['matyas'])
  assert.deepEqual(searchDocs(docs, queryStems('MÁTYÁS')).hits.map(h => h.slug), ['matyas'])
})

test('search: the limit is respected and reported', () => {
  const many = docsFrom(Array.from({ length: 5 }, (_, i) => ({ slug: `p${i}`, content: 'Здесь упомянут Гропиус.' })))
  const r = searchDocs(many, queryStems('гропиус'), 3)
  assert.equal(r.hits.length, 3)
  assert.equal(r.more, true)
})

test('snippet: the matched words are marked and the text is escaped', () => {
  const [hit] = searchDocs(docs, queryStems('гропиус')).hits
  assert.match(hit.snippet, /Вальтером <mark>Гропиусом<\/mark> в 1919/)
  assert.match(hit.snippet, /<mark>Гропиус<\/mark> руководил/)
  const risky = docsFrom([{ slug: 'x', content: 'Табличка <b>Гропиус</b> & "друзья" у входа.' }])
  const s = searchDocs(risky, queryStems('друзья')).hits[0].snippet
  assert.match(s, /&amp; &quot;<mark>друзья<\/mark>&quot;/)
  assert.doesNotMatch(s, /<b>/)
})

test('snippet: a long text is cut at words, with an ellipsis on each cut side', () => {
  const long = `${'начало '.repeat(40)}Гропиус ${'конец '.repeat(60)}`
  const s = snippet(long, [[long.indexOf('Гропиус'), long.indexOf('Гропиус') + 7]])
  assert.match(s, /^…начало /)
  assert.match(s, /конец…$/)
  assert.ok(s.replace(/<\/?mark>/g, '').length < 230)
})
