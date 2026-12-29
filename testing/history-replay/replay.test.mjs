import test from 'node:test'
import assert from 'node:assert/strict'
import { OUR_LENSES } from '../../src/our-lenses.mjs'
import { standaloneAsk } from '../../test/helpers/ask-once.mjs'
import { cases, pair, lenses } from './brief.mjs'
import { score } from './score.mjs'

test('a net score cannot hide a regression',()=>{
  assert.deepEqual(score('1100','1011'),{plain:2,lens:3,change:1,gained:[3,4],lost:[2]})
  assert.throws(()=>score('111','0000'))
  assert.equal(score('0000','0000').change,0)
})
for(const {id} of cases){
  const [plain,focused]=pair(id)
  test(id+' only lens selection changes',()=>{
    assert.deepEqual(focused,{...plain,lens_id:lenses[id]})
    assert.equal(plain.seats.length,1)
    assert.doesNotMatch(plain.question,/grader-only|97e076b|9092fa3|aaff6e5|5115500/)
  })
  for(const request of [plain,focused])test(id+' '+(request.lens_id||'plain'),async t=>{
    const {call,sent}=await standaloneAsk(t,{review:{verdict:'Sample reply.'}})
    await call('council_ask',request)
    const reviews=sent.filter(s=>s.job==='review')
    assert.deepEqual(reviews.map(s=>s.id),['codex'])
    const s=reviews[0]
    assert.ok(s.text.includes(request.question))
    const lens=OUR_LENSES.find(l=>l.id===lenses[id])
    assert.ok(lens.everyone && lens.members)
    for(const part of [lens.everyone,lens.members])
      assert.equal(s.prompt.split(JSON.stringify(part).slice(1,-1)).length-1,Number(Boolean(request.lens_id)))
  })
}

import {curve,compare} from './discovery.mjs'
test('all sizes, all orders, no duplicate credit',()=>{
  for(let n=1;n<=8;n++){
    const identical=curve(Array.from({length:n},()=>['x','x']))
    assert.equal(identical[0].chance,1)
    for(const r of identical.slice(1))assert.equal(r.chance,0)
    for(const r of curve(Array.from({length:n},(_,i)=>[String(i)]))){
      assert.equal(r.chance,1);assert.equal(r.total,r.size)
    }
  }
  const a=[['x'],['x'],['y']]
  assert.deepEqual(curve(a),curve(a.reverse()))
  assert.equal(curve(a)[1].chance,2/3)
  assert.equal(curve(a)[2].chance,1/3)
  assert.equal(curve([[]])[0].chance,0)
  assert.throws(()=>curve([null]))
  assert.throws(()=>compare({plain:{A:[]},lens:{B:[]}}))
  assert.equal(compare({plain:{A:[]},lens:{A:['x']}})[0].changePoints,100)
})
