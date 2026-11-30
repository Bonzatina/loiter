import { CITIES } from './cities'

// Prints `{subproject dir}<TAB>{card image}` for every site, one per line.
//
// For the nightly content job (.github/workflows/bump-content.yml), which fetches
// each subproject WITHOUT its photographs to run the content check — and the check
// wants to see that every picker card's image exists. These are the only images it
// has to download: sixteen files instead of some 200 MB.

for (const city of CITIES) console.log(`${city.dir}\t${city.cardImage}`)
