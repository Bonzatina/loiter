import { test } from 'node:test'
import assert from 'node:assert/strict'
import { distanceKm, nearest, formatDistance } from '../src/nearby'
import type { WikiPage } from '../src/wiki'

const page = (slug: string, coords: [number, number] | undefined, type = 'place'): WikiPage => ({
  site: 'x', slug, filePath: `/${slug}.md`, title: slug, hasEn: false, type, coords,
})

// Around the Brandenburg Gate; one degree of latitude is 111.2 km.
const here = page('here', [52.5163, 13.3777])

test('distanceKm: known distances, and zero to itself', () => {
  assert.equal(distanceKm([52.5163, 13.3777], [52.5163, 13.3777]), 0)
  // Brandenburg Gate → Reichstag, about 300 m
  assert.ok(Math.abs(distanceKm([52.5163, 13.3777], [52.5186, 13.3762]) - 0.275) < 0.03)
  // Berlin → Dresden, about 165 km
  assert.ok(Math.abs(distanceKm([52.52, 13.405], [51.05, 13.7373]) - 165) < 3)
})

test('nearest: closest first, the page itself left out', () => {
  const pages = [
    here,
    page('far', [52.5463, 13.3777]),
    page('near', [52.5173, 13.3777]),
    page('middle', [52.5263, 13.3777]),
  ]
  assert.deepEqual(nearest(here, pages, ['place']).map(n => n.page.slug), ['near', 'middle', 'far'])
})

test('nearest: only the given types, only pages with coordinates', () => {
  const pages = [
    here,
    page('district', [52.5164, 13.3777], 'district'),
    page('person', [52.5164, 13.3777], 'person'),
    page('no-coords', undefined),
    page('quarter', [52.5180, 13.3777], 'quarter'),
    page('place', [52.5190, 13.3777]),
  ]
  assert.deepEqual(nearest(here, pages, ['place', 'quarter']).map(n => n.page.slug), ['quarter', 'place'])
})

test('nearest: capped by count and by distance', () => {
  const pages = [here, ...Array.from({ length: 10 }, (_, i) => page(`p${i}`, [52.5163 + (i + 1) * 0.001, 13.3777]))]
  assert.equal(nearest(here, pages, ['place'], 6).length, 6)
  // 0.1° north is ~11 km: past the 10 km limit, so not a neighbour at all;
  // 0.08° is ~8.9 km and still is.
  assert.deepEqual(nearest(here, [here, page('too-far', [52.6163, 13.3777])], ['place']), [])
  assert.equal(nearest(here, [here, page('in-reach', [52.5963, 13.3777])], ['place']).length, 1)
})

test('nearest: a page without coordinates has no neighbours', () => {
  assert.deepEqual(nearest(page('nowhere', undefined), [here], ['place']), [])
})

test('formatDistance: metres to 50, one decimal, then whole kilometres', () => {
  assert.equal(formatDistance(0.012, 'ru'), '50 м')
  assert.equal(formatDistance(0.34, 'ru'), '350 м')
  assert.equal(formatDistance(0.96, 'ru'), '950 м')
  assert.equal(formatDistance(0.98, 'ru'), '1,0 км')
  assert.equal(formatDistance(2.34, 'ru'), '2,3 км')
  assert.equal(formatDistance(2.34, 'en'), '2.3 km')
  assert.equal(formatDistance(9.96, 'ru'), '10 км')
  assert.equal(formatDistance(17.4, 'en'), '17 km')
  assert.equal(formatDistance(0.34, 'en'), '350 m')
})
