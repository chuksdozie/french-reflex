import { createHash } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { grammarCards, grammarDecks, GRAMMAR_SEED_VERSION } from '../src/data/grammarSeed.ts'

const directory = new URL('../public/content/decks/', import.meta.url)
await mkdir(directory, { recursive:true })
const dataset = {
  schemaVersion:1,
  id:'grammar-core',
  version:GRAMMAR_SEED_VERSION,
  decks:grammarDecks,
  flashcards:grammarCards,
}
const datasetText = `${JSON.stringify(dataset, null, 2)}\n`
const filename = `grammar-v${GRAMMAR_SEED_VERSION}.json`
await writeFile(new URL(filename, directory), datasetText)
const sha256 = createHash('sha256').update(datasetText).digest('hex')
const manifest = {
  schemaVersion:1,
  contentVersion:GRAMMAR_SEED_VERSION,
  publishedAt:'2026-12-11T00:00:00.000Z',
  datasets:[{ id:dataset.id, version:dataset.version, url:`./decks/${filename}`, sha256, count:grammarCards.length }],
}
await writeFile(new URL('../public/content/manifest.json', import.meta.url), `${JSON.stringify(manifest, null, 2)}\n`)
