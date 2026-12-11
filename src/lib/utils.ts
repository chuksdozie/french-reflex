import type { Flashcard, ImportBundle } from '../types'
import { db } from './db'

export const categoryColor = (category: string) => {
  const palette = ['#4f46e5','#0d9488','#ea580c','#db2777','#7c3aed','#0284c7']
  let hash = 0
  for (const char of category) hash = char.charCodeAt(0) + ((hash << 5) - hash)
  return palette[Math.abs(hash) % palette.length]
}

export const shuffle = <T,>(items: T[]) => {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function speakFrench(text: string, rate: number) {
  if (!('speechSynthesis' in window)) return false
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = 'fr-FR'
  utterance.rate = rate
  const voice = window.speechSynthesis.getVoices().find((item) => item.lang.toLowerCase().startsWith('fr'))
  if (voice) utterance.voice = voice
  window.speechSynthesis.speak(utterance)
  return true
}

export async function exportData() {
  const settings = await db.settings.get('settings')
  const bundle: ImportBundle = {
    version: 1, exportedAt: new Date().toISOString(),
    decks: await db.decks.toArray(), flashcards: await db.flashcards.toArray(),
    reviewStates: await db.reviewStates.toArray(), reviewLogs: await db.reviewLogs.toArray(),
    sessions: await db.sessions.toArray(), mistakes: await db.mistakes.toArray(), settings,
  }
  downloadFile(JSON.stringify(bundle, null, 2), `french-reflex-${new Date().toISOString().slice(0,10)}.json`, 'application/json')
}

export function downloadFile(content: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a')
  anchor.href = url; anchor.download = name; anchor.click()
  URL.revokeObjectURL(url)
}

export function parseCsv(source: string, deckId: string): Flashcard[] {
  const lines = source.trim().split(/\r?\n/)
  const headers = lines.shift()?.split(',').map((h) => h.trim().toLowerCase()) ?? []
  const value = (parts: string[], key: string) => parts[headers.indexOf(key)]?.trim().replace(/^"|"$/g, '') ?? ''
  const now = new Date().toISOString()
  return lines.filter(Boolean).map((line, index) => {
    const parts = line.match(/("[^"]*(?:""[^"]*)*"|[^,]*)(?:,|$)/g)?.map((item) => item.replace(/,$/, '').replace(/""/g, '"')) ?? []
    const construction = value(parts,'construction')
    const structures = value(parts,'structures').split('|').map((item)=>item.trim()).filter(Boolean)
    return {
      id: crypto.randomUUID(), deckId, category: value(parts,'category') || 'Imported',
      meaning: value(parts,'meaning'), construction, structures:structures.length ? structures : construction ? [construction] : [], example: value(parts,'example'),
      translation: value(parts,'translation'), explanation: value(parts,'explanation'),
      preposition: value(parts,'preposition') || undefined, tags: value(parts,'tags').split('|').filter(Boolean),
      difficulty: Math.min(3, Math.max(1, Number(value(parts,'difficulty')) || 1)) as 1|2|3,
      createdAt: now, updatedAt: now + index,
    }
  })
}

export const modeLabels = {
  'english-french':'English → French', 'french-english':'French → English', 'fill-blank':'Fill in the blank',
  'recall-structure':'Recall the structure', 'spot-error':'Spot the error', sentence:'Build a sentence', speaking:'Speaking practice',
} as const
