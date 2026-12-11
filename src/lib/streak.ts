export interface DatedReview {
  reviewedAt: string
  rating: number
}

export interface StreakSummary {
  current: number
  longest: number
  studiedToday: boolean
  studyDays: string[]
}

export function localDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dayOrdinal(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000)
}

export function calculateStreak(reviews: DatedReview[], now = new Date()): StreakSummary {
  const days = new Set(
    reviews
      .filter((review) => Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 4)
      .map((review) => new Date(review.reviewedAt))
      .filter((date) => !Number.isNaN(date.getTime()))
      .map(localDateKey),
  )
  const studyDays = [...days].sort()
  let longest = 0
  let run = 0
  let previous: number | undefined
  for (const key of studyDays) {
    const ordinal = dayOrdinal(key)
    run = previous !== undefined && ordinal === previous + 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = ordinal
  }

  const today = localDateKey(now)
  const yesterdayDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  let cursor = days.has(today) ? new Date(now.getFullYear(), now.getMonth(), now.getDate()) : yesterdayDate
  let current = 0
  while (days.has(localDateKey(cursor))) {
    current += 1
    cursor = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() - 1)
  }
  return { current, longest, studiedToday:days.has(today), studyDays }
}
