import test from 'node:test';
import assert from 'node:assert/strict';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

test('the table moves original shortcuts into + and returns them in compact view',()=>{
  const html=renderInteractiveFlightCard();
  const source=html.slice(html.indexOf('const toolsMenu ='),html.indexOf('new MutationObserver(placeComposerTools)'));
  let wide=false;
  const node=()=>({
    classList:{contains:()=>wide,add(){}}, querySelectorAll:()=>[],
    before(n){n.parentNode=this.parentNode;}, after(n){n.parentNode=this.parentNode;},
    append(...nodes){for (const n of nodes) n.parentNode=this;},
    prepend(...nodes){this.append(...nodes);},
    replaceWith(n){n.parentNode=this.parentNode;this.parentNode=null;}
  });
  const bar=node(), ids={};
  const doc={getElementById:id=>ids[id]??=Object.assign(node(),{parentNode:bar}),createComment:node,createElement:node};
  const place=Function('document','renderWorkStart',source+'; return placeComposerTools')(doc,()=>{});
  for (const mode of [false,true,true,false,true,false]){
    wide=mode;place();
    for (const id of ['startLine','craftPromptBtn','clearDraftBtn'])
      assert.equal(ids[id].parentNode,wide?ids.contextMenu:bar);
    assert.equal(ids.depthSelect.parentNode===bar,!wide);
  }
  assert.match(html,/padding-inline:clamp\(0px,calc\(15% - 32px\),86px\)/);
});

test('the prompt caret is decorative only while empty and unfocused',()=>{
  const html=renderInteractiveFlightCard();
  assert.match(html,/#northStar:placeholder-shown:enabled:not\(:focus\):not\(\[readonly\]\)/);
  assert.match(html,/@media \(prefers-reduced-motion:no-preference\)\{[^{}]+\{\s*animation:promptCaret/);
  assert.match(html,/#northStar\{caret-color:var\(--accent\)/);
});
