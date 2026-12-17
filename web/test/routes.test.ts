import { test } from 'node:test'
import assert from 'node:assert/strict'
import { directionsPrefix, directionsUrl } from '../src/routes'
import { CITY_TAXONOMY, RURAL_TAXONOMY, spotTypes } from '../src/taxonomy'

test('directionsUrl: the destination only, never an origin', () => {
  const url = new URL(directionsUrl([47.4979, 19.0402], 'walking'))
  assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/')
  assert.equal(url.searchParams.get('api'), '1')
  assert.equal(url.searchParams.get('destination'), '47.4979,19.0402')
  assert.equal(url.searchParams.get('travelmode'), 'walking')
  // Google starts from the reader's position when no origin is named; naming one
  // would mean we had sent it.
  assert.equal(url.searchParams.has('origin'), false)
})

test('directionsUrl: no travel mode where the taxonomy asks for none', () => {
  const url = new URL(directionsUrl([46.9, 17.89], null))
  assert.equal(url.searchParams.has('travelmode'), false)
  assert.equal(url.searchParams.get('destination'), '46.9,17.89')
})

test('directionsPrefix: what map.js appends a destination to', () => {
  // The client builds the same address as the server from this string.
  assert.equal(
    directionsPrefix('walking') + encodeURIComponent('52.5163,13.3777'),
    directionsUrl([52.5163, 13.3777], 'walking'),
  )
})

test('spotTypes: things that stand at one spot, not areas', () => {
  assert.deepEqual(spotTypes(CITY_TAXONOMY), ['place', 'quarter'])
  assert.deepEqual(spotTypes(RURAL_TAXONOMY), ['place', 'settlement', 'railway', 'ferry'])
  assert.equal(spotTypes(CITY_TAXONOMY).includes(CITY_TAXONOMY.areaType), false)
  assert.equal(spotTypes(RURAL_TAXONOMY).includes(RURAL_TAXONOMY.areaType), false)
})
