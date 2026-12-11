import { db, defaultSettings } from './db'
import type { ContentDataset, ContentManifest, ContentManifestDataset, Deck, Flashcard } from '../types'
import { planContentSync } from './contentPlan'

export interface ContentSyncResult {
  status: 'current' | 'updated'
  added: number
  version: number
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isStringArray = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string')

function isDeck(value: unknown): value is Deck {
  return isObject(value) && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.description === 'string' && typeof value.color === 'string' && typeof value.createdAt === 'string' && typeof value.updatedAt === 'string'
}

function isFlashcard(value: unknown): value is Flashcard {
  return isObject(value) && typeof value.id === 'string' && typeof value.sourceId === 'string' && typeof value.deckId === 'string' && typeof value.category === 'string' && typeof value.meaning === 'string' && typeof value.construction === 'string' && isStringArray(value.structures) && value.structures.length > 0 && typeof value.example === 'string' && typeof value.translation === 'string' && typeof value.explanation === 'string' && isStringArray(value.tags) && (value.difficulty === 1 || value.difficulty === 2 || value.difficulty === 3) && typeof value.createdAt === 'string' && typeof value.updatedAt === 'string'
}

function validateManifest(value: unknown): ContentManifest {
  if (!isObject(value) || value.schemaVersion !== 1 || !Number.isInteger(value.contentVersion) || Number(value.contentVersion) < 1 || typeof value.publishedAt !== 'string' || !Array.isArray(value.datasets)) throw new Error('Invalid content manifest.')
  const datasets = value.datasets as unknown[]
  if (!datasets.every((item): item is ContentManifestDataset => isObject(item) && typeof item.id === 'string' && Number.isInteger(item.version) && typeof item.url === 'string' && /^[a-f0-9]{64}$/.test(String(item.sha256)) && Number.isInteger(item.count) && Number(item.count) >= 0)) throw new Error('Invalid content manifest dataset entry.')
  return value as unknown as ContentManifest
}

function validateDataset(value: unknown, expected: ContentManifestDataset): ContentDataset {
  if (!isObject(value) || value.schemaVersion !== 1 || value.id !== expected.id || value.version !== expected.version || !Array.isArray(value.decks) || !Array.isArray(value.flashcards) || !value.decks.every(isDeck) || !value.flashcards.every(isFlashcard) || value.flashcards.length !== expected.count) throw new Error(`Invalid content dataset: ${expected.id}.`)
  return value as unknown as ContentDataset
}

async function sha256(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export async function synchronizeContent(manifestPath = `${import.meta.env.BASE_URL}content/manifest.json`): Promise<ContentSyncResult> {
  if (!navigator.onLine) throw new Error('Offline')
  const separator = manifestPath.includes('?') ? '&' : '?'
  const manifestUrl = `${manifestPath}${separator}check=${Date.now()}`
  const response = await fetch(manifestUrl, { cache:'no-store', headers:{ 'Cache-Control':'no-cache', Pragma:'no-cache' } })
  if (!response.ok) throw new Error(`Content manifest request failed: ${response.status}`)
  const manifest = validateManifest(await response.json())
  const settings = await db.settings.get('settings')
  if ((settings?.contentVersion ?? 0) >= manifest.contentVersion) return { status:'current', added:0, version:manifest.contentVersion }

  const baseUrl = new URL(manifestPath, window.location.href)
  const datasets = await Promise.all(manifest.datasets.map(async (entry) => {
    const datasetUrl = new URL(entry.url, baseUrl)
    const datasetResponse = await fetch(datasetUrl, { cache:'no-store' })
    if (!datasetResponse.ok) throw new Error(`Content dataset request failed: ${datasetResponse.status}`)
    const text = await datasetResponse.text()
    if (await sha256(text) !== entry.sha256) throw new Error(`Content checksum failed: ${entry.id}`)
    return validateDataset(JSON.parse(text) as unknown, entry)
  }))

  const [existingDecks, existingCards] = await Promise.all([db.decks.toArray(), db.flashcards.toArray()])
  const plan = planContentSync(existingDecks, existingCards, datasets)
  await db.transaction('rw', db.decks, db.flashcards, db.settings, async () => {
    await db.decks.bulkPut(plan.decks)
    await db.flashcards.bulkPut(plan.flashcards)
    await db.settings.put({ ...defaultSettings, ...settings, contentVersion:manifest.contentVersion })
  })
  return { status:'updated', added:plan.added, version:manifest.contentVersion }
}
