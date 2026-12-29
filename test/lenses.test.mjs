import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {appWith} from './helpers/stand-ins.mjs'
import {withGuide, DESIGN_GUIDE} from '../src/design-taste.mjs'
import {loadSavedRun} from '../src/synthesizer.mjs'
import {buildWorkPrompt} from '../src/do-work.mjs'
import {executeReconvene} from '../src/reconvene.mjs'

const marker='Find the overlooked door.'
const question='Which entrance should be open?'
async function setup(t) {
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'lens-'))
  const repo=path.join(home,'project')
  fs.mkdirSync(repo)
  const before=process.env.COUNCIL_RUNS_DIR
  process.env.COUNCIL_RUNS_DIR=path.join(home,'runs')
  t.after(()=>{
    if(before===undefined)delete process.env.COUNCIL_RUNS_DIR
    else process.env.COUNCIL_RUNS_DIR=before
    fs.rmSync(home,{recursive:true,force:true})
  })
  return appWith(t,{repo,home})
}
test('no lens leaves prompts unchanged and role instructions stay separate',()=>{
  assert.equal(withGuide('  A\n','',null),'  A\n')
  assert.equal(withGuide('A',DESIGN_GUIDE),DESIGN_GUIDE+'\n\nA')
  const lens={everyone:'common',members:'independent',combining:'combine-only'}
  const first=withGuide('A',DESIGN_GUIDE,lens)
  assert.equal(withGuide(first,DESIGN_GUIDE,lens),first)
  assert.doesNotMatch(first,/combine-only/)
  assert.match(withGuide('A','',lens,'combining'),/common\\ncombine-only/)
})
test('only local personal lenses, no secret or run options accepted',async t=>{
  const {call,sent}=await setup(t)
  assert.equal((await call('council_lenses')).lenses.filter(l=>l.own).length,0)
  for(const key of ['name','text']) await assert.rejects(call('council_lenses',{op:'save',name:'test',text:'x',[key]:'sk-ant-'+'z'.repeat(40)}),/secret/i)
  await assert.rejects(call('council_ask',{question,lens_id:'fake'}),/lens is gone/)
  assert.equal(sent.length,0)
  const {lens}=await call('council_lenses',{op:'save',name:'Mine',text:marker,models:['paid'],tools:true})
  assert.deepEqual(Object.keys(lens).sort(),['id','name','text','version'])
})
test('same perspective once per member and comparison, frozen through edits, deletion, work and follow-up',async t=>{
  const {call,sent}=await setup(t)
  const {lens}=await call('council_lenses',{op:'save',name:'Doors',text:marker})
  const {review}=await call('council_ask',{question,lens_id:lens.id})
  assert.ok(sent.some(x=>x.job==='compare'))
  assert.ok(sent.filter(x=>x.job==='review').length>1)
  for(const s of sent)assert.equal(s.prompt.split(marker).length,2)
  const {lens:newer}=await call('council_lenses',{...lens,op:'save',text:'Changed'})
  assert.equal(newer.version,2)
  await assert.rejects(call('council_lenses',{op:'delete',...lens}),/changed/)
  await call('council_lenses',{op:'delete',...newer})
  const run=loadSavedRun(review.runId)
  assert.deepEqual(run.lens,lens)
  assert.ok(buildWorkPrompt(run).includes(marker))
  sent.length=0
  await call('council_ask',{question:'And why?',parent_run_id:run.runId,context_summary:'Entrances'})
  assert.ok(sent.length && sent.every(s=>s.prompt.includes(marker)))
  sent.length=0
  await call('council_ask',{question,parent_run_id:run.runId,lens_id:null})
  assert.ok(sent.every(s=>!s.prompt.includes(marker)))
  run.synthesis.only_one=[{point:'A side entrance is locked',reviewer:'Claude',severity:'high'}]
  fs.writeFileSync(path.join(process.env.COUNCIL_RUNS_DIR,run.runId,'run.json'),JSON.stringify(run))
  const heard=[]
  const customCallers=Object.fromEntries(run.allowedProviders.map(id=>[id,async (_,opt)=>{
    heard.push(opt.systemPrompt)
    return {provider:id,model:'stand-in',parsed:{verdict:'Check the lock.',do_first:'Check the lock.'}}
  }]))
  const second=await executeReconvene({runId:run.runId,approved:true,customCallers})
  assert.ok(heard.length>1 && heard.every(prompt=>prompt.split(marker).length===2))
  assert.deepEqual(loadSavedRun(second.runId).lens,lens)
})
test('Lead keeps the version across turns',async t=>{
  const {call,sent}=await setup(t)
  const {lens}=await call('council_lenses',{op:'save',name:'Doors',text:marker})
  const seats=[{provider:'claude',model:'claude-cli'}]
  const {chat}=await call('council_lead',{question,seats,lens_id:lens.id})
  await call('council_lenses',{op:'delete',...lens})
  await call('council_lead',{question:'How?',seats,chat_id:chat.id})
  assert.ok(sent.length>=2 && sent.every(s=>s.prompt.includes(marker)))
})
test('a ready-made lens reaches every member and the comparison, each with its own part, and the question stays as written',async t=>{
  const {call,sent}=await setup(t)
  const {OUR_LENSES}=await import('../src/our-lenses.mjs')
  const says=(s,part)=>s.prompt.includes(JSON.stringify(part).slice(1,-1))
  await call('council_ask',{question})
  const plain=sent.filter(s=>s.job==='review').map(s=>s.prompt)
  for(const l of OUR_LENSES)assert.ok(sent.every(s=>!says(s,l.everyone)),'nothing is chosen by itself')
  for(const l of OUR_LENSES.filter(l=>l.form!=='lead-chat')){
    sent.length=0
    const {review}=await call('council_ask',{question,lens_id:l.id})
    const members=sent.filter(s=>s.job==='review'), compare=sent.filter(s=>s.job==='compare')
    assert.ok(members.length>1&&compare.length)
    for(const [i,s] of members.entries()){
      assert.ok(says(s,l.everyone)&&says(s,l.members)&&!says(s,l.combining))
      assert.ok(s.prompt.endsWith(plain[i]),'the rest is what goes out without a lens')
    }
    for(const s of compare)assert.ok(says(s,l.everyone)&&says(s,l.combining)&&!says(s,l.members))
    assert.equal(review.lens.name,l.name)
    assert.equal(loadSavedRun(review.runId).question,question)
  }
})
test('a lens that asks one question at a time is for the Lead only',async t=>{
  const {call,sent}=await setup(t)
  await assert.rejects(call('council_ask',{question,lens_id:'socratic-teacher'}),/talk with your Lead/)
  assert.equal(sent.length,0)
  const seats=[{provider:'claude',model:'claude-cli'}]
  const {chat}=await call('council_lead',{question,seats,lens_id:'socratic-teacher'})
  assert.match(sent[0].prompt,/Ask one question per turn and wait/)
  sent.length=0
  await call('council_lead',{question:'Now without it',seats,chat_id:chat.id,lens_id:null})
  assert.doesNotMatch(sent[0].prompt,/Ask one question per turn and wait/)
})
test('nothing calls a lens tested, and an answer opens when its lens cannot be read',async t=>{
  const {call}=await setup(t)
  const {LENS_JS}=await import('../src/lens-page.mjs')
  assert.match(LENS_JS,/has not been measured yet/)
  assert.doesNotMatch(LENS_JS,/proven|tested/i)
  const {review}=await call('council_ask',{question,lens_id:'find-blind-spots'})
  const file=path.join(process.env.COUNCIL_RUNS_DIR,review.runId,'run.json')
  const run=JSON.parse(fs.readFileSync(file,'utf8'))
  assert.equal(run.lens.version,2)
  run.lens={id:'find-blind-spots',version:'?'}
  fs.writeFileSync(file,JSON.stringify(run))
  assert.equal(loadSavedRun(review.runId).lens,undefined)
})
