import assert from 'node:assert/strict'
import test from 'node:test'
import { calculateStreak, localDateKey } from '../src/lib/streak.ts'

const review = (date: Date, rating = 3) => ({ reviewedAt:date.toISOString(), rating })

test('counts each local calendar day once and crosses midnight correctly', () => {
  const now = new Date(2026, 6, 12, 0, 10)
  const result = calculateStreak([review(new Date(2026,6,10,9)),review(new Date(2026,6,11,23,58)),review(new Date(2026,6,11,12)),review(new Date(2026,6,12,0,2))],now)
  assert.equal(result.current,3);assert.equal(result.longest,3);assert.equal(result.studyDays.length,3);assert.equal(result.studiedToday,true)
})

test('keeps a current streak through yesterday and calculates the longest run independently', () => {
  const now = new Date(2026,8,10,8)
  const result = calculateStreak([review(new Date(2026,7,1,8)),review(new Date(2026,7,2,8)),review(new Date(2026,7,3,8)),review(new Date(2026,8,8,8)),review(new Date(2026,8,9,23))],now)
  assert.equal(result.current,2);assert.equal(result.longest,3);assert.equal(result.studiedToday,false)
})

test('ignores invalid and ungraded review records', () => {
  const now = new Date(2026,10,5,12)
  const result = calculateStreak([review(now,0),{reviewedAt:'not-a-date',rating:3},review(now,4),review(now,2)],now)
  assert.deepEqual(result.studyDays,[localDateKey(now)]);assert.equal(result.current,1)
})
