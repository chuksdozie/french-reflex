import Dexie, { type EntityTable } from 'dexie'
import { createEmptyCard, fsrs, type Card as FSRSCard, type Grade } from 'ts-fsrs'
import { grammarCards, grammarDecks, GRAMMAR_SEED_VERSION, legacyStarterMatches } from '../data/grammarSeed'
import type { CommonMistake, Deck, Flashcard, PracticeMode, PracticeSession, RatingValue, ReviewLog, ReviewState, UserSettings } from '../types'

class FrenchReflexDB extends Dexie {
  decks!: EntityTable<Deck, 'id'>
  flashcards!: EntityTable<Flashcard, 'id'>
  reviewStates!: EntityTable<ReviewState, 'cardId'>
  reviewLogs!: EntityTable<ReviewLog, 'id'>
  sessions!: EntityTable<PracticeSession, 'id'>
  mistakes!: EntityTable<CommonMistake, 'cardId'>
  settings!: EntityTable<UserSettings, 'id'>

  constructor() {
    super('FrenchReflexDB')
    this.version(1).stores({
      decks: 'id, name, updatedAt',
      flashcards: 'id, deckId, category, difficulty, updatedAt, *tags',
      reviewStates: 'cardId, mastered, difficult, [mastered+difficult]',
      reviewLogs: '++id, cardId, deckId, reviewedAt, rating, mode',
      sessions: 'id, startedAt, completedAt, mode',
      mistakes: 'cardId, count, lastSeenAt',
      settings: 'id',
    })
  }
}

export const db = new FrenchReflexDB()

export const defaultSettings: UserSettings = {
  id: 'settings', theme: 'system', dailyGoal: 20, defaultMode: 'english-french', sessionSize: 10, speechRate: 1, seedVersion: 0, contentVersion: 0,
}

export async function initializeDatabase() {
  await db.transaction('rw', db.decks, db.flashcards, db.settings, async () => {
    const settings = await db.settings.get('settings')
    if ((settings?.seedVersion ?? 0) >= GRAMMAR_SEED_VERSION) return

    const existingDeckIds = new Set((await db.decks.toArray()).map((deck) => deck.id))
    await db.decks.bulkAdd(grammarDecks.filter((deck) => !existingDeckIds.has(deck.id)))

    const existingCards = await db.flashcards.toArray()
    const byId = new Map(existingCards.map((card) => [card.id, card]))
    const bySourceId = new Map(existingCards.filter((card) => card.sourceId).map((card) => [card.sourceId, card]))
    const normalize = (value: string) => value.toLocaleLowerCase('fr').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]/g, '')
    const byConstruction = new Map(existingCards.map((card) => [normalize(card.construction), card]))

    const migratedCards = grammarCards.map((canonical) => {
      const existing = bySourceId.get(canonical.sourceId) ?? byId.get(canonical.id) ?? byId.get(legacyStarterMatches[canonical.sourceId ?? '']) ?? byConstruction.get(normalize(canonical.construction))
      if (!existing) return canonical
      return { ...canonical, id:existing.id, createdAt:existing.createdAt }
    })
    const migratedIds = new Set(migratedCards.map((card) => card.id))
    const backfilledCards = existingCards
      .filter((card) => !migratedIds.has(card.id) && !Array.isArray(card.structures))
      .map((card) => ({ ...card, structures:card.construction ? [card.construction] : [], updatedAt:new Date().toISOString() }))
    await db.flashcards.bulkPut([...backfilledCards, ...migratedCards])
    await db.settings.put({ ...defaultSettings, ...settings, seedVersion:GRAMMAR_SEED_VERSION })
  })
}

function normalizedCard(card?: FSRSCard): FSRSCard {
  if (!card) return createEmptyCard(new Date())
  return {
    ...card,
    due: new Date(card.due),
    last_review: card.last_review ? new Date(card.last_review) : undefined,
  }
}

export async function recordReview(card: Flashcard, rating: RatingValue, mode: PracticeMode, scheduled: boolean) {
  const reviewedAt = new Date()
  await db.transaction('rw', db.reviewStates, db.reviewLogs, db.mistakes, async () => {
    const previous = await db.reviewStates.get(card.id)
    const result = fsrs({ enable_fuzz: true }).next(normalizedCard(previous?.fsrs), reviewedAt, rating as Grade)
    await db.reviewStates.put({
      cardId: card.id,
      fsrs: scheduled ? result.card : normalizedCard(previous?.fsrs),
      lastRating: rating,
      mastered: scheduled ? result.card.stability >= 21 && result.card.reps >= 3 : Boolean(previous?.mastered),
      difficult: rating <= 2 || Boolean(previous?.difficult && rating < 4),
    })
    await db.reviewLogs.add({ cardId: card.id, deckId: card.deckId, rating, reviewedAt: reviewedAt.toISOString(), mode, scheduled })
    if (rating <= 2) {
      const mistake = await db.mistakes.get(card.id)
      await db.mistakes.put({ cardId: card.id, count: (mistake?.count ?? 0) + 1, lastSeenAt: reviewedAt.toISOString() })
    }
  })
}

export async function resetProgress() {
  await db.transaction('rw', db.reviewStates, db.reviewLogs, db.sessions, db.mistakes, async () => {
    await Promise.all([db.reviewStates.clear(), db.reviewLogs.clear(), db.sessions.clear(), db.mistakes.clear()])
  })
}

export async function resetApplication() {
  await db.delete()
  await db.open()
  await initializeDatabase()
}

export function isDue(state?: ReviewState) {
  return !state || new Date(state.fsrs.due).getTime() <= Date.now()
}
