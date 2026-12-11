import { create } from 'zustand'
import type { PracticeMode } from './types'

interface SessionDraft {
  mode: PracticeMode
  category: string
  size: number
  dueOnly: boolean
  difficultOnly: boolean
  shuffled: boolean
  scheduled: boolean
  setDraft: (patch: Partial<Omit<SessionDraft, 'setDraft'>>) => void
}

export const useSessionDraft = create<SessionDraft>((set) => ({
  mode: 'english-french', category: 'All categories', size: 10, dueOnly: false, difficultOnly: false, shuffled: true, scheduled: true,
  setDraft: (patch) => set(patch),
}))
