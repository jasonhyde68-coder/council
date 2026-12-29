import test from 'node:test';
import assert from 'node:assert/strict';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('the table moves original shortcuts into + and returns them in compact view',()=>{
  const html=renderInteractiveFlightCard();
  const source=html.slice(html.indexOf('const toolsMenu ='),html.indexOf('new MutationObserver(placeComposerTools)'));
  let wide=false,chat=false;
  const pane={matches:false,addEventListener(){}};
  const node=()=>({
    classList:{contains:(name)=>name==='chatting'?chat:wide,add(){}}, querySelectorAll:()=>[],
    before(n){n.parentNode=this.parentNode;}, after(n){n.parentNode=this.parentNode;},
    append(...nodes){for (const n of nodes) n.parentNode=this;},
    prepend(...nodes){this.append(...nodes);},
    replaceWith(n){n.parentNode=this.parentNode;this.parentNode=null;},
    addEventListener(){}
  });
  const bar=node(), ids={};
  const doc={getElementById:id=>ids[id]??=Object.assign(node(),{parentNode:bar}),createComment:node,createElement:node};
  const flow={on:false};
  const place=Function('document','renderWorkStart','window','flow',source+'; return placeComposerTools')(doc,()=>{},{matchMedia:()=>pane},flow);
  for (const mode of [false,true,true,false,true,false]){
    wide=mode;place();
    for (const id of ['startLine','craftPromptBtn','clearDraftBtn'])
      assert.equal(ids[id].parentNode,wide?ids.contextMenu:bar);
    assert.equal(ids.depthSelect.parentNode===bar,!wide);
  }
  // In a chat the speed is the small arrow only in a side pane, and it goes back to its own place when the window is wide again
  wide=false;chat=true;
  for (const narrow of [true,false,true]){
    pane.matches=narrow;place();
    assert.equal(ids.depthSelect.parentNode===bar,!narrow);
    assert.equal(ids.startLine.parentNode,bar);
  }
  assert.match(html,/padding-inline:clamp\(0px,calc\(15% - 32px\),86px\)/);
});

test('the prompt caret is decorative only while empty and unfocused',()=>{
  const html=renderInteractiveFlightCard();
  assert.match(html,/#northStar:placeholder-shown:enabled:not\(:focus\):not\(\[readonly\]\)/);
  assert.match(html,/@media \(prefers-reduced-motion:no-preference\)\{[^{}]+\{\s*animation:promptCaret/);
  assert.match(html,/#northStar\{caret-color:var\(--accent\)/);
});
