import grammarSource from './french-reflex-grammar.json' with { type: 'json' }
import type { Deck, Flashcard } from '../types'

interface GrammarSourceItem {
  id: string
  category: 'none' | 'de' | 'a' | 'person' | 'expressions'
  english: string
  french: string
  example: string
  preposition: 'none' | 'de' | 'à'
  structures: string[]
}

export const GRAMMAR_SEED_VERSION = 3
const seededAt = '2026-12-11T00:00:00.000Z'

const deckConfig = {
  none: { id:'grammar-no-preposition', name:'Verbs Without Prepositions', description:'Verbs followed directly by an infinitive.', color:'#4f46e5' },
  de: { id:'grammar-verbs-de', name:'Verbs Followed by DE', description:'Build an automatic reflex for de before an infinitive.', color:'#0d9488' },
  a: { id:'grammar-verbs-a', name:'Verbs Followed by À', description:'Master verbs and constructions that require à.', color:'#0284c7' },
  person: { id:'grammar-person-constructions', name:'Verbs Involving Another Person', description:'Choose the correct pattern when another person is involved.', color:'#db2777' },
  expressions: { id:'grammar-expressions', name:'Grammar Expressions', description:'High-frequency verbal expressions and useful contrasts.', color:'#7c3aed' },
} as const

export const grammarDecks: Deck[] = Object.values(deckConfig).map((deck) => ({ ...deck, createdAt:seededAt, updatedAt:seededAt, isSeed:true }))

const translations = [
  'I want to improve.','I can come.','We must act.','She knows how to drive.','I like reading.','He loves cooking.','I hate waiting.','I prefer to stay.','I wish to participate.','I hope to succeed.','I am going to study.','He is coming to help us.','We need to think.','I intend to leave.','She dares to speak.','I wish to learn.','I intend to come.','He seems to understand.','She appears to hesitate.','I almost fell.','That makes you think.','Let me speak.','I see him running.','I hear him singing.',
  'We risk forgetting.','I am trying to understand.','He decides to leave.','Let us avoid wasting.','He stops smoking.','She stops speaking.','I finish working.','I forget to reply.','He refuses to pay.','She agrees to come.','I choose to stay.','We are considering moving.','I promise to come back.','I regret having lied.','He threatens to leave.','She attempts to negotiate.','He deserves to win.','I am taking the liberty of writing to you.','He is content just to observe.','I am striving to improve.','It is advisable to check.','I suggest postponing.','She dreams of travelling.','Hurry up and finish.','He neglects to check.','I have just eaten.','I remember having called.','He refrains from commenting.','He pretends to be asleep.',
  'I am learning to speak.','It is beginning to rain.','I am trying to understand.','She succeeds in convincing them.','We are managing to move forward.','I manage to understand.','He hesitates to answer.','I continue studying.','That helps reduce costs.','I am getting used to speaking.','She is preparing to leave.','He gives up travelling.','We commit to taking action.','Let us make sure to follow the rules.','That tends to disappear.','The aim is to inform.','I would like to thank you.','She aspires to succeed.','This measure aims to help.','Remember to close the door.','That is used for measuring.','He starts laughing.','I expect to succeed.','She is about to go out.','He agrees to negotiate.','He makes up his mind to act.','They have fun drawing.','I have to finish this file.',
  'I help him understand.','I encourage him to read.','They are encouraged to vote.','They are forced to come.','I allow him to go out.','I invite him to participate.','That leads us to reflect.','That pushes him to act.','That enables him to improve.','I advise him to read.','I ask him to come.','They are forbidden to smoke.','I tell him to leave.','He orders them to go out.','I suggest that he come.','I teach him to swim.','That prevents him from sleeping.','I convince him to stay.','She persuades him to come.','Please wait.','Thank you for coming.','He is accused of having lied.',
  'I need to sleep.','I feel like going out.','He is afraid of failing.','We tend to forget.','I struggle to speak.','I am capable of succeeding.','I am ready to leave.','I have to leave.','I am happy to see you.','It is important to act.','The point is to protect nature.','Let us take the time to think.','I spend time reading.','He wastes time hesitating.','I intend to leave tomorrow.','Remember to call your mother.','I am coming to see you.','I have just finished.','She continues working.','She continues working.',
] as const

const categoryNames: Record<GrammarSourceItem['category'], string> = {
  none:'Verbs without prepositions', de:'Verbs followed by DE', a:'Verbs followed by À',
  person:'Verbs involving another person', expressions:'Grammar expressions and contrasts',
}

function explanation(item: GrammarSourceItem) {
  if (item.category === 'none') return `${item.french} takes a following infinitive directly, without à or de.`
  if (item.category === 'de') return `${item.french} is followed by de before an infinitive; de becomes d’ before a vowel or mute h.`
  if (item.category === 'a') return `${item.french} is followed by à before an infinitive.`
  if (item.category === 'person') return `${item.french} uses the person as an object and introduces the following action with ${item.preposition}.`
  if (item.preposition === 'none') return `${item.french} is followed directly by an infinitive in this expression.`
  return `${item.french} requires ${item.preposition} before a following infinitive.`
}

function findLastInfinitive(example: string) {
  const matches = [...example.matchAll(/\b[\p{L}’'-]+(?:er|ir|re)\b/giu)]
  return matches.at(-1)
}

function replaceLast(source: string, search: RegExp, replacement: string) {
  const matches = [...source.matchAll(search)]
  const match = matches.at(-1)
  if (!match || match.index === undefined) return undefined
  return source.slice(0, match.index) + replacement + source.slice(match.index + match[0].length)
}

function exercises(item: GrammarSourceItem) {
  if (item.preposition === 'de') {
    const blank = replaceLast(item.example, /\bde\s|d[’']/giu, '___ ')
    const incorrect = item.id === 'grammar-122' ? undefined : replaceLast(item.example, /\bde\s|d[’']/giu, 'à ')
    return { blankSentence:blank, blankAnswer:item.example.includes('d’') ? "d'" : 'de', incorrectSentence:incorrect, correction:item.example }
  }
  if (item.preposition === 'à') {
    const blank = replaceLast(item.example, /\bà\s/giu, '___ ')
    const incorrect = item.id === 'grammar-061' || item.id === 'grammar-123' ? undefined : replaceLast(item.example, /\bà\s/giu, 'de ')
    return { blankSentence:blank, blankAnswer:'à', incorrectSentence:incorrect, correction:incorrect ? item.example : undefined }
  }
  const infinitive = findLastInfinitive(item.example)
  if (!infinitive || infinitive.index === undefined) return {}
  const before = item.example.slice(0, infinitive.index)
  const blankSentence = `${before}___ ${item.example.slice(infinitive.index)}`
  const incorrectSentence = `${before}de ${item.example.slice(infinitive.index)}`
  return { blankSentence, blankAnswer:'no preposition', incorrectSentence, correction:item.example }
}

const source = grammarSource as GrammarSourceItem[]
const structureCount = source.reduce((total,item)=>total+item.structures.length,0)
if (source.length !== 123 || structureCount !== 191 || translations.length !== source.length) throw new Error('Grammar seed must contain exactly 123 cards and 191 structures.')

export const grammarCards: Flashcard[] = source.map((item, index) => ({
  id:item.id, sourceId:item.id, deckId:deckConfig[item.category].id, category:categoryNames[item.category],
  meaning:item.english, construction:item.french, structures:item.structures, example:item.example, translation:translations[index], explanation:explanation(item),
  preposition:item.preposition, tags:['grammar', item.category, item.preposition === 'none' ? 'no-preposition' : item.preposition],
  difficulty:item.category === 'none' ? 1 : item.category === 'person' || item.category === 'expressions' ? 3 : 2,
  ...exercises(item), createdAt:seededAt, updatedAt:seededAt,
}))

export const legacyStarterMatches: Record<string, string> = {
  'grammar-025':'starter-001', 'grammar-029':'starter-002', 'grammar-027':'starter-003', 'grammar-028':'starter-004',
  'grammar-056':'starter-005', 'grammar-059':'starter-006', 'grammar-060':'starter-007', 'grammar-055':'starter-008',
  'grammar-010':'starter-009', 'grammar-008':'starter-010', 'grammar-092':'starter-011', 'grammar-082':'starter-012',
}
