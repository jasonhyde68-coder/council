import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {appWith} from './helpers/stand-ins.mjs'
import {loadSavedRun} from '../src/synthesizer.mjs'
import {executeReconvene} from '../src/reconvene.mjs'

test('a temporary folder cannot establish missing history in either round', async t => {
  const home=fs.mkdtempSync(path.join(os.tmpdir(),'folder-review-'))
  const repo=path.join(home,'project')
  fs.mkdirSync(repo)
  const old=process.env.COUNCIL_RUNS_DIR
  process.env.COUNCIL_RUNS_DIR=path.join(home,'runs')
  t.after(()=>{
    if(old===undefined) delete process.env.COUNCIL_RUNS_DIR
    else process.env.COUNCIL_RUNS_DIR=old
    fs.rmSync(home,{recursive:true,force:true})
  })
  const falseClaim='The project has no change history.'
  const limitation='No project was given.'
  const warning=/no project.*temporary folder.*not evidence/i
  const {call,options,sent}=await appWith(t,{home,repo,say:{
    review(id,text,{systemPrompt}){
      const verdict=text.includes(falseClaim) ? falseClaim : id==='codex'
        ? (warning.test(systemPrompt) ? limitation : falseClaim) : 'Ask about the intended change.'
      return {verdict,recommended_action:verdict}
    },
    compare(id,text){
      const point=text.includes(falseClaim)?falseClaim:limitation
      return {do_first:point===falseClaim?'Back up the project.':'Ask for context.',only_one:[{point,reviewer:'Codex',severity:'high'}]}
    }
  }})
  const question='How should I plan a change?'
  const {review}=await call('council_ask',{question,scope:'general'})
  const second=await executeReconvene({runId:review.runId,approved:true,customCallers:options.callers})
  const after=loadSavedRun(second.runId)
  assert.equal(after.synthesis.do_first,'Ask for context.')
  const rounds=sent.filter(s=>s.job==='review')
  assert.ok(rounds.some(s=>s.prompt.includes('SECOND ROUND') && s.text.includes(limitation)))
  assert.ok(rounds.every(s=>warning.test(s.prompt) && !s.text.includes(falseClaim)))
  sent.length=0
  await call('council_ask',{question})
  assert.ok(sent.some(s=>s.job==='review' && s.prompt.includes('can open every file')))
  assert.ok(sent.every(s=>!warning.test(s.prompt)))
})
