import assert from 'node:assert/strict'
import test from 'node:test'
import grammarSource from '../src/data/french-reflex-grammar.json' with { type:'json' }

test('the grammar dataset contains 123 cards and 191 structures',()=>{
  assert.equal(grammarSource.length,123)
  assert.equal(grammarSource.reduce((total,card)=>total+card.structures.length,0),191)
  assert.ok(grammarSource.every((card)=>card.structures.length>0&&card.structures.every(Boolean)))
})

test('multiple grammatical constructions remain separate values',()=>{
  const vouloir=grammarSource.find((card)=>card.id==='grammar-001')
  assert.deepEqual(vouloir?.structures,['vouloir + infinitif','vouloir + nom'])
})
