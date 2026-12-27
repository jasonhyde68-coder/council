import test from 'node:test';
import assert from 'node:assert/strict';
import { preferences, sceneAt, orbitScript, orbitControls } from '../src/living-orbit.mjs';
import { SPACE_STYLES } from '../src/space-look.mjs';

const prefs = input => preferences(input, SPACE_STYLES, .25);
const at = (hour,p,offset=0,dark=false)=>sceneAt(Date.UTC(2026,11,31,hour),offset,prefs(p),'spa',dark);

test('saved appearance is defensive and manual stays put',()=>{
  assert.deepEqual(prefs({mode:'bad',seed:2,motion:'fast',journey:[null]}),prefs(null));
  assert.equal(at(2,{}).style,'spa');
  assert.equal(at(12,{motion:'still'}).strength,0);
  assert.equal(at(13,{mode:'system',pair:'classic'},0,true).style,'dark');
  assert.equal(at(13,{mode:'system'}).style,'orbitday');
  assert.equal(at(13,{mode:'system'},0,true).style,'orbit');
});

test('local schedule, midnight rollover, DST and absolute movement',()=>{
  const p={mode:'adaptive'};
  assert.deepEqual([5,6,12,18,24].map(h=>at(h,p).style),['orbit','orbitday','orbitday','orbit','orbit']);
  assert.equal(at(10,p,300).style,'orbit');
  assert.equal(at(10,p,240).style,'orbitday');
  assert.equal(at(10,p,300).orbit,at(10,p,240).orbit);
  assert.deepEqual(at(10,p),at(10,JSON.parse(JSON.stringify(prefs(p)))));
  for(const key of ['orbit','tide','season']) assert.notEqual(at(21,p)[key],at(24,p)[key]);
});

test('Journey only visits chosen styles and keeps one selected',()=>{
  const p={mode:'journey',journey:['orbit','orbit','aurora','light']};
  assert.deepEqual([0,12,23,24].map(h=>at(h,p).style),['orbit','aurora','aurora','orbit']);
  assert.equal(prefs({journey:[]}).journey.length,1);
  assert.equal((orbitControls.match(/type="checkbox" value=/g)||[]).length,5);
});

test('embedded chat skips renderer, no model or network client in motion code',()=>{
  const script=orbitScript();
  Function('inChat',script)(()=>true);
  assert.doesNotMatch(script,/fetch\(|callTool\(|postMessage\(|requestAnimationFrame/);
});
