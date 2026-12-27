import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { glide, preferences, sceneAt, orbitScript, orbitControls } from '../src/living-orbit.mjs';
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
  assert.match(script,/requestAnimationFrame\(paint\)/);
  assert.match(script,/cancelAnimationFrame\(frame\)/);
  Function('inChat',script)(()=>true);
  assert.doesNotMatch(script,/fetch\(|callTool\(|postMessage\(/);
});

test('drift stays in time at 60Hz and glides through delayed frames',()=>{
  let pos = glide(undefined,1000,0);
  for (let i=1;i<=60;i++) pos = glide(pos,1000+i*1000/60,1000/60);
  assert.ok(Math.abs(pos-2000)<.001);
  pos = glide(pos,3000,1000);
  assert.ok(pos>2000 && pos<=2080.001);
  assert.ok(glide(pos,0,16)>pos);
  for(let i=1;i<=600;i++) pos=glide(pos,3000+i*16,16);
  assert.ok(Math.abs(pos-12600)<.001);
});

test('three-hour flight keeps one sky and smoothly advances a tracked star', async () => {
  const noop = () => {};
  let time = 0, layers = 0, next, dots = [];
  const ctx = new Proxy({
    clearRect(){ dots = []; },
    arc(x,y){ dots.push([x,y]); },
    createRadialGradient:()=>({addColorStop:noop}),
  },{get:(o,k)=>o[k] || noop});
  const body = {
    dataset:{style:'orbit'}, classList:{contains:()=>false,toggle:noop},
    style:{setProperty:noop,removeProperty:noop}, prepend(){ layers++; }
  };
  const document = {
    body, addEventListener:noop, querySelectorAll:()=>[],
    getElementById:()=>({matches:()=>true,querySelectorAll:()=>[]}),
    createElement:()=>({getContext:()=>ctx,setAttribute:noop,remove:noop})
  };
  const window = {addEventListener:noop};
  runInNewContext(orbitScript(),{
    inChat:()=>false, pickStyle:noop, window, document, URLSearchParams,
    location:{search:'?orbitPreview'}, innerWidth:1366, innerHeight:768,
    localStorage:{getItem:()=>'{"seed":0.34}',setItem:noop},
    Image:class { naturalWidth=1920; naturalHeight=1000; set src(url){this.onload();} },
    requestAnimationFrame(fn){next=fn;},cancelAnimationFrame:noop,clearTimeout:noop,
    MutationObserver:class {observe(){}}, matchMedia:()=>({addEventListener:noop}),
    Date:class extends Date {static now(){return 1700000000000+time;}},
    performance:{now:()=>time},
  });
  window.advanceOrbit();
  let last=dots[0], total=0;
  for(time=16;time<=12032;time+=16){
    next();
    const nearest=dots.reduce((a,b)=>Math.abs(b[0]-last[0])+Math.abs(b[1]-last[1]) <
      Math.abs(a[0]-last[0])+Math.abs(a[1]-last[1]) ? b:a);
    const delta=Math.hypot(last[0]-nearest[0],last[1]-nearest[1]);
    assert.ok(delta<1,'star jumped '+delta+' pixels');
    total+=delta;
    last=nearest;
  }
  assert.ok(total>10);
  assert.equal(layers,1);
});

test('the haze follows the middle of the tray and leaves the seats operable', async () => {
  const { orbitCss } = await import('../src/living-orbit.mjs');
  const { renderInteractiveFlightCard } = await import('../src/card-ui.mjs');
  const html = renderInteractiveFlightCard();
  assert.match(html, /class="table-center-surface">\s*<span class="track-haze" aria-hidden="true"/);
  assert.match(orbitCss,/track-haze\{display:none;pointer-events:none/);
  assert.match(orbitCss,/prefers-reduced-motion:no-preference/);
  assert.doesNotMatch(orbitCss,/offset-path/);
  assert.match(orbitCss,/will-change:transform/);
  assert.match(orbitCss,/mask-composite:exclude/);
  assert.match(html,/duration:40000/);
});

test('the haze takes its color from each socket and blends across the lap boundary',async()=>{
  const {ORBS_TABLE_JS}=await import('../src/orbs-table.mjs');
  const colors=Function(ORBS_TABLE_JS+';return trackColors')();
  const lights=[{x:500,y:4,color:'gold'},{x:980,y:200,color:'teal'},{x:15,y:200,color:'violet'}];
  const stops=colors(1000,400,125,lights,'white');
  assert.deepEqual(stops.filter(s=>['gold','teal','violet'].includes(s.color)).map(s=>s.color),['gold','teal','violet']);
  assert.equal(stops[0].color,stops.at(-1).color);
  assert.ok(stops.every((s,i)=>s.offset>=0 && s.offset<=1 && (!i || s.offset>=stops[i-1].offset)));
  assert.ok(colors(1000,400,125,[],'white').every(s=>s.color==='white'));
});

test('haze follows the tray at constant speed across corners and closes the lap',async()=>{
  const {ORBS_TABLE_JS}=await import('../src/orbs-table.mjs');
  const path=Function(ORBS_TABLE_JS+';return trackPath')();
  for(const [w,h,r] of [[1000,400,125],[780,212,106],[650,310,105]]){
    const frames=path(w,h,r,21,18);
    const xy=f=>f.transform.slice(12).split(',').slice(0,2).map(parseFloat);
    const dist=(a,b)=>Math.hypot(...xy(a).map((v,i)=>v-xy(b)[i]));
    assert.ok(dist(frames.at(-1),frames[0])<.0001);
    const length=2*(w+h-4*r)+2*Math.PI*r;
    for(let i=1;i<frames.length;i++){
      const change=frames[i].offset-frames[i-1].offset;
      const travel=dist(frames[i],frames[i-1]);
      if (change<1e-8) assert.ok(travel<.0001);
      else assert.ok(Math.abs(travel/change/length-1)<.0002);
    }
  }
});

test('only transform and opacity animate, without restarting on seat edits',async()=>{
  const {ORBS_TABLE_JS}=await import('../src/orbs-table.mjs');
  const calls=[];
  const animate=frames=>{
    const anim={frames,currentTime:13200,cancel(){},effect:{setKeyframes(next){anim.frames=next}}};
    calls.push(anim);
    return anim;
  };
  const track={firstElementChild:{animate,appendChild(){}}};
  const doc={body:{classList:{contains:()=>true}},createElement:()=>({style:{},animate,remove(){}})};
  const shade=Function('document','getComputedStyle',ORBS_TABLE_JS+';return shadeTrack')(doc,()=>({paddingLeft:'40px',paddingTop:'40px'}));
  const draw=lights=>shade({querySelector:()=>track},1042,442,146,lights);
  const red={color:'red',x:500,y:0}, green={color:'green',x:1000,y:200};
  draw([red,green, {...red,y:400}]);
  draw([red,green, {...red,y:400}]);
  assert.equal(calls.length,4);
  const original=track.travel;
  draw([green]);
  assert.equal(track.travel,original);
  assert.equal(track.layers.size,2);
  for(const call of calls) for(const frame of call.frames)
    assert.ok(Object.keys(frame).every(k=>['offset','transform','opacity'].includes(k)));
});

test('while nothing changes, the sky writes nothing to the page: every change makes Council measure the whole screen again', () => {
  const noop = () => {}; let writes = 0; const seen = []; const heard = {};
  const parts = {};
  const part = (id) => parts[id] ??= { matches: () => true, querySelectorAll: () => [], set textContent(v) { writes++; }, set hidden(v) { writes++; }, set onchange(go) { heard.change = go; } };
  const settings = { mode: 'manual', motion: 'still' };
  runInNewContext(orbitScript(), {
    inChat: () => false, pickStyle: noop, window: { addEventListener: noop }, URLSearchParams, location: { search: '' }, innerWidth: 1366, innerHeight: 768,
    document: { body: { dataset: { style: 'dark' }, classList: { contains: () => false, toggle: noop }, style: { removeProperty: noop } }, addEventListener: noop, querySelectorAll: () => [], getElementById: part },
    localStorage: { getItem: () => JSON.stringify(settings), setItem: noop }, cancelAnimationFrame: noop, clearTimeout: noop, setTimeout: noop, performance,
    MutationObserver: class { constructor(go) { seen.push(go); } observe() {} disconnect() {} }, matchMedia: () => ({ addEventListener: noop }), Date,
  });
  const first = writes;
  assert.ok(first > 0, 'the settings are filled in at the start');
  for (let i = 0; i < 5; i++) seen[0]();
  assert.equal(writes, first);
  Object.assign(part('skyMode'), { value: 'manual' }); Object.assign(part('skyMotion'), { value: 'drift' }); Object.assign(part('skyPair'), { value: 'space' });
  heard.change();
  assert.ok(writes > first, 'a new choice shows at once');
});
