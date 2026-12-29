import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import { pageWords } from './helpers/page-words.mjs';
import {renderInteractiveFlightCard} from '../src/card-ui.mjs';
import { DESIGN_GUIDE } from '../src/design-taste.mjs';

const page = renderInteractiveFlightCard();
const slice = (a,b) => page.slice(page.indexOf(a),page.indexOf(b,page.indexOf(a)));
function fixture(){
  const state={view:'review',objective:'long directive',review:{question:'long directive',runId:'original',doFirst:'Check answer visibility'}};
  const els={},alerts=[],opened=[],flow={on:false};
  function element() {
    return {style:{},focus(){},scrollIntoView(){},append(){},select(){},showModal(){this.open=true;}};
  }
  const getElementById = id => els[id] ??= element();
  const navigator={clipboard:{}};
  const document={getElementById,createElement:element,body:{append(el){els.dialog=el;}}};
  const api=runInNewContext([
    slice('function previousRecommendation()', "document.getElementById('reviewCodeBtn').onclick"),
    slice('function toAnswer(', 'let checkingContext'),
    slice('function openLate(', "document.getElementById('dismissLateReviewBtn')"),
    slice('const DESIGN_GUIDE = ', "document.getElementById('copyReviewBtn').onclick"),
    '({beginFollowUp, previousRecommendation, presentAnswer, copyReviewText})'
  ].join('\n'),{document,state,...pageWords(state),navigator,flow,answerOnLines(){state.view='start';state.tablePlayback=true;},standaloneCfg:true,inEditor:false,renderAll(){},takeLens(l){state.lens=l||null;},setToast(words,news){if(news)alerts.push([words,news]);},
    folderKey:p=>p,currentFolder:()=>state.repoPath,selectFolder:(...a)=>opened.push(a),
    applyStructuredPayload(payload,{autoSwitchView}){
      state.review=payload.review;
      if(autoSwitchView) state.view=payload.view;
    }});
  return {...api,state,els,navigator,alerts,opened,flow};
}

test('a follow-up starts blank, references the recommendation and opens its own answer',()=>{
  const f=fixture();
  f.beginFollowUp();
  assert.equal(f.els.northStar.value,'');
  assert.equal(f.previousRecommendation(),'Check answer visibility');
  f.state.objective='Where did it go?';
  f.presentAnswer({review:{runId:'response',parentRunId:'original'}},f.state.objective,'original');
  assert.equal(f.state.review.runId,'response');
  assert.equal(f.state.view,'review');
  assert.equal(f.state.objective,'');
  assert.equal(f.state.parentRunId,'');
});
test('late results preserve work in progress, expose Open review notice, and do not replace an open historical review',()=>{
  const f=fixture();
  f.presentAnswer({review:{runId:'late'}},'old','');
  assert.equal(f.state.review.runId,'original');
  assert.equal(f.state.lateReview?.runId,'late');
  // The alert's own button opens that answer, from this project or from another one
  f.state.repoPath='/shop';
  f.presentAnswer({review:{runId:'late'}},'old','');
  const [label,go]=f.alerts.at(-1)[1];
  assert.equal(label,'Open review');
  go();
  assert.deepEqual([f.state.review.runId,f.state.view,f.state.lateReview],['late','review',null]);
  f.flow.on=true;
  go();
  assert.deepEqual([f.state.view,f.state.tablePlayback],['start',true],'on the main screen, its step first');
  f.state.repoPath='/other';
  go();
  assert.deepEqual(f.opened,[['/shop','late']]);
  f.state.lateReview=null;
  f.state.view='start';
  f.state.objective='different question';
  f.presentAnswer({review:{runId:'late2'}},'old','');
  assert.equal(f.state.objective,'different question');
  assert.equal(f.state.view,'start');
  assert.equal(f.state.lateReview?.runId,'late2');
});
test('clipboard success requires confirmation and failure presents a manual copy dialog',async()=>{
  const f=fixture();
  let resolve;
  f.navigator.clipboard.writeText=()=>new Promise(r=>resolve=r);
  const copy=f.copyReviewText('prompt');
  assert.ok(!f.els.clipboardFeedback.textContent);
  resolve();await copy;
  assert.match(f.els.clipboardFeedback.textContent,/Copied/);
  f.navigator.clipboard.writeText=async()=>{};
  await f.copyReviewText('Make the page\n\n'+DESIGN_GUIDE);
  assert.match(f.els.clipboardFeedback.textContent,/Copied with the design guide/);
  f.navigator.clipboard.writeText=async()=>{throw Error('denied');};
  await f.copyReviewText('prompt');
  assert.equal(f.els.dialog.open,true);
  assert.match(f.els.clipboardFeedback.textContent,/The text is selected/);
});
