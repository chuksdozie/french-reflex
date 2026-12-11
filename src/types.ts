import type { Card as FSRSCard } from 'ts-fsrs'

export type PracticeMode = 'english-french' | 'french-english' | 'recall-structure' | 'fill-blank' | 'spot-error' | 'sentence' | 'speaking'
export type Theme = 'system' | 'light' | 'dark'
export type RatingValue = 1 | 2 | 3 | 4

export interface Deck {
  id: string
  name: string
  description: string
  color: string
  createdAt: string
  updatedAt: string
  isSeed?: boolean
}

export interface Flashcard {
  id: string
  sourceId?: string
  deckId: string
  category: string
  meaning: string
  construction: string
  structures: string[]
  example: string
  translation: string
  explanation: string
  preposition?: string
  tags: string[]
  difficulty: 1 | 2 | 3
  blankSentence?: string
  blankAnswer?: string
  incorrectSentence?: string
  correction?: string
  alternatives?: string[]
  createdAt: string
  updatedAt: string
}

export interface ReviewState {
  cardId: string
  fsrs: FSRSCard
  lastRating?: RatingValue
  mastered: boolean
  difficult: boolean
}

export interface ReviewLog {
  id?: number
  cardId: string
  deckId: string
  rating: RatingValue
  reviewedAt: string
  mode: PracticeMode
  scheduled: boolean
}

export interface PracticeSession {
  id: string
  startedAt: string
  completedAt?: string
  mode: PracticeMode
  total: number
  reviewed: number
  correct: number
  cardIds?: string[]
  currentIndex?: number
}

export interface CommonMistake {
  cardId: string
  count: number
  lastSeenAt: string
}

export interface UserSettings {
  id: 'settings'
  theme: Theme
  dailyGoal: number
  defaultMode: PracticeMode
  sessionSize: number
  speechRate: number
  seedVersion: number
  contentVersion: number
}

export interface ContentManifestDataset {
  id: string
  version: number
  url: string
  sha256: string
  count: number
}

export interface ContentManifest {
  schemaVersion: 1
  contentVersion: number
  publishedAt: string
  datasets: ContentManifestDataset[]
}

export interface ContentDataset {
  schemaVersion: 1
  id: string
  version: number
  decks: Deck[]
  flashcards: Flashcard[]
}

export interface ImportBundle {
  version: number
  exportedAt: string
  decks: Deck[]
  flashcards: Flashcard[]
  reviewStates?: ReviewState[]
  reviewLogs?: ReviewLog[]
  sessions?: PracticeSession[]
  mistakes?: CommonMistake[]
  settings?: UserSettings
}
