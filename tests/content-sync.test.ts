import assert from 'node:assert/strict'
import test from 'node:test'
import { planContentSync } from '../src/lib/contentPlan.ts'
import type { ContentDataset, Deck, Flashcard } from '../src/types.ts'

const stamp='2026-01-01T00:00:00.000Z'
const deck:Deck={id:'built-in',name:'Built in',description:'',color:'#000',createdAt:stamp,updatedAt:stamp,isSeed:true}
const card=(number:number,builtIn=true):Flashcard=>({id:builtIn?`card-${number}`:`custom-${number}`,sourceId:builtIn?`source-${number}`:undefined,deckId:builtIn?deck.id:'custom-deck',category:'Test',meaning:`Meaning ${number}`,construction:`Construction ${number}`,structures:[`Construction ${number} + infinitif`],example:`Example ${number}`,translation:`Translation ${number}`,explanation:'Explanation',tags:['test'],difficulty:1,createdAt:stamp,updatedAt:stamp})
const dataset=(count:number):ContentDataset=>({schemaVersion:1,id:'core',version:3,decks:[deck],flashcards:Array.from({length:count},(_,index)=>card(index+1))})
const merge=(existing:Flashcard[],updates:Flashcard[])=>{const byId=new Map(existing.map((item)=>[item.id,item]));for(const item of updates)byId.set(item.id,item);return [...byId.values()]}

test('repeated updates are idempotent and create no duplicate flashcards',()=>{
  const existing=Array.from({length:123},(_,index)=>card(index+1));const first=planContentSync([deck],existing,[dataset(150)]);assert.equal(first.added,27)
  const afterFirst=merge(existing,first.flashcards);const second=planContentSync([deck],afterFirst,[dataset(150)]);assert.equal(second.added,0);assert.equal(merge(afterFirst,second.flashcards).length,150);assert.equal(new Set(second.flashcards.map((item)=>item.sourceId)).size,150)
})

test('an existing 129-card user reaches 200 cards without losing custom cards or progress identity',()=>{
  const builtIn=Array.from({length:123},(_,index)=>card(index+1));const custom=Array.from({length:6},(_,index)=>card(index+1,false));const existing=[...builtIn,...custom]
  const reviewState=new Map(builtIn.slice(0,20).map((item,index)=>[item.id,{reps:index+1}]))
  const plan=planContentSync([deck],existing,[dataset(194)]);const updated=merge(existing,plan.flashcards)
  assert.equal(plan.added,71);assert.equal(updated.length,200);assert.equal(updated.filter((item)=>!item.sourceId).length,6);assert.equal(reviewState.get('card-1')?.reps,1);assert.equal(plan.flashcards.find((item)=>item.sourceId==='source-1')?.id,'card-1')
})

test('rejects duplicate stable IDs before a transaction is planned',()=>{const duplicate=dataset(2);duplicate.flashcards[1]={...duplicate.flashcards[1],sourceId:duplicate.flashcards[0].sourceId};assert.throws(()=>planContentSync([],[],[duplicate]),/Duplicate content ID/)})
