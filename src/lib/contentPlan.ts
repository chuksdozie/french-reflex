import type { ContentDataset, Deck, Flashcard } from '../types'

export interface ContentSyncPlan { decks: Deck[]; flashcards: Flashcard[]; added: number }

export function planContentSync(existingDecks: Deck[], existingCards: Flashcard[], datasets: ContentDataset[]): ContentSyncPlan {
  const incomingDecks = new Map<string, Deck>()
  const incomingCards = new Map<string, Flashcard>()
  for (const dataset of datasets) {
    for (const deck of dataset.decks) incomingDecks.set(deck.id, deck)
    for (const card of dataset.flashcards) {
      const stableId = card.sourceId ?? card.id
      if (incomingCards.has(stableId)) throw new Error(`Duplicate content ID: ${stableId}`)
      incomingCards.set(stableId, card)
    }
  }
  const existingDeckById = new Map(existingDecks.map((deck) => [deck.id, deck]))
  const existingById = new Map(existingCards.map((card) => [card.id, card]))
  const existingBySource = new Map(existingCards.filter((card) => card.sourceId).map((card) => [card.sourceId as string, card]))
  const decks = [...incomingDecks.values()].map((incoming) => {
    const existing = existingDeckById.get(incoming.id)
    if (!existing) return incoming
    return existing.isSeed === false ? existing : { ...incoming, createdAt:existing.createdAt }
  })
  let added = 0
  const flashcards = [...incomingCards.values()].map((incoming) => {
    const stableId = incoming.sourceId ?? incoming.id
    const existing = existingBySource.get(stableId) ?? existingById.get(incoming.id)
    if (!existing) { added += 1; return incoming }
    return { ...incoming, id:existing.id, createdAt:existing.createdAt }
  })
  return { decks, flashcards, added }
}
