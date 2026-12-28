import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import { pageWords } from './helpers/page-words.mjs';
import {startStandaloneWebApp} from '../src/web-app.mjs';
import {renderInteractiveFlightCard} from '../src/card-ui.mjs';

const script = renderInteractiveFlightCard().split('<script>')[1].split('</script>')[0];
new Function(script);
test('detect explicit workspace intent without triggering on a casual mention', () => {
  const target = runInNewContext(script.slice(script.indexOf('function reviewTarget('), script.indexOf('async function checkReviewContext('))+';reviewTarget');
  const known = [{name:'council',path:'/c'},{name:'STOMEL',path:'/s'}];
  assert.equal(target('Use the Council repository, not its STOMEL parent.',known,'/s').path,'/c');
  assert.equal(target('Use the Council repository.',known,'/c'),null);
  assert.equal(target('What does council mean?',known,'/s'),null);
});

test('standalone restores drafts and alerts per folder and ignores a late folder response',async()=>{
  const field={value:'council draft'};
  const state={repoPath:'/c',scope:'repo',objective:field.value,view:'start',knownWorkspaces:[],driftAlerts:['changed'],parentRunId:'abc'};
  let delay;
  const select = runInNewContext(script.slice(script.indexOf('const folderSessions ='),script.indexOf('async function openHistoricalRun'))+';selectFolder',{
    state, setTimeout(){}, ...pageWords(state), toggleRail(){},setToast(){},renderAll(){},document:{getElementById:()=>field},
    callMcpTool:async(_,args)=>{
      if(args.repo_path==='/slow') await new Promise(resolve=>delay=resolve);
      return {ok:true,result:{structuredContent:{repoPath:args.repo_path,driftAlerts:args.repo_path==='/c'?['changed']:[],review:{runId:'latest',question:'saved '+args.repo_path}}}};
    }
  });
  await select('/s');
  assert.equal(field.value,'','the question of the answer that opens was asked already');
  assert.equal(state.view,'review');
  assert.equal(state.driftAlerts.length,0);
  assert.equal(state.parentRunId,'');
  field.value=state.objective='stomel draft';
  const slow=select('/slow');
  await select('/c');
  delay();await slow;
  assert.equal(state.repoPath,'/c');
  assert.equal(field.value,'council draft');
  assert.equal(state.parentRunId,'abc');
  await select('/s');
  assert.equal(field.value,'stomel draft');
});

test('loopback preview and saved review lookup are local and scoped',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'council-preview-'));
  const old=process.env.COUNCIL_RUNS_DIR;
  const runs=process.env.COUNCIL_RUNS_DIR=join(dir,'runs');
  t.after(()=>{if(old===undefined)delete process.env.COUNCIL_RUNS_DIR;else process.env.COUNCIL_RUNS_DIR=old;rmSync(dir,{recursive:true,force:true});});
  const repo=join(dir,'council');
  mkdirSync(repo);
  execFileSync('git',['init','-q'],{cwd:repo});
  writeFileSync(join(repo,'fresh.mjs'),'const x=1;');
  writeFileSync(join(repo,'.env'),'private');
  for(const [runId,workspacePath] of [['sample1',repo],['sample2',dir]]){
    mkdirSync(join(runs,runId),{recursive:true});
    writeFileSync(join(runs,runId,'run.json'),JSON.stringify({runId,workspacePath,decisionBrief:{},results:[],question:runId}));
  }
  const app=await startStandaloneWebApp({port:0,allowedWorkspaces:[dir,repo],councilHome:join(dir,'home')});
  try {
    const call=async(name,args={})=>(await fetch(app.url+'/api/tool',{method:'POST',headers:{'x-council-token':app.sessionToken},body:JSON.stringify({name,arguments:{repo_path:repo,...args}})})).json();
    const preview=async files=>(await call('council_preview',{check_context:true,question:'inspect repo',files,diff_mode:'none'})).result.structuredContent;
    const empty=await preview([]);
    assert.deepEqual((await call('council_preview',{work_only:true})).result.structuredContent.work.fresh,['fresh.mjs']);
    assert.equal(empty.includedFiles.length,0);
    const full=await preview(['fresh.mjs']);
    assert.deepEqual(full.includedFiles,['fresh.mjs']);
    assert.notEqual(full.previewKey,empty.previewKey);
    writeFileSync(join(repo,'fresh.mjs'),'const x=2;');
    assert.notEqual((await preview(['fresh.mjs'])).previewKey,full.previewKey);
    const local=await call('council_workspace_view');
    assert.equal(local.result?.structuredContent.review?.runId,'sample1',local.error);
    assert.equal((await call('council_workspace_view',{run_id:'sample2'})).ok,false);
  } finally {app.server.close();}
});

test('two tabs in one workspace stay isolated on restoration and live state never leaks across workspaces', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'council-twotab-'));
  const old = process.env.COUNCIL_RUNS_DIR;
  const runs = process.env.COUNCIL_RUNS_DIR = join(dir, 'runs');
  t.after(() => {
    if (old === undefined) delete process.env.COUNCIL_RUNS_DIR;
    else process.env.COUNCIL_RUNS_DIR = old;
    rmSync(dir, { recursive: true, force: true });
  });
  const repoA = join(dir, 'repo-a');
  const repoB = join(dir, 'repo-b');
  mkdirSync(repoA);
  mkdirSync(repoB);
  execFileSync('git', ['init', '-q'], { cwd: repoA });
  execFileSync('git', ['init', '-q'], { cwd: repoB });

  for (const [runId, workspacePath, sessionId, createdAt] of [
    ['run_tab_a1', repoA, 'sess-tab-1', '2026-12-24T12:00:01Z'],
    ['run_tab_a2', repoA, 'sess-tab-2', '2026-12-24T12:00:02Z'],
    ['run_repo_b', repoB, 'sess-tab-b', '2026-12-24T12:00:03Z'],
  ]) {
    mkdirSync(join(runs, runId), { recursive: true });
    writeFileSync(
      join(runs, runId, 'run.json'),
      JSON.stringify({ runId, workspacePath, sessionId, createdAt, decisionBrief: {}, results: [], question: runId })
    );
  }

  const app = await startStandaloneWebApp({ port: 0, allowedWorkspaces: [repoA, repoB], councilHome: join(dir, 'home') });
  try {
    const call = async (name, args = {}) =>
      (await fetch(app.url + '/api/tool', {
        method: 'POST',
        headers: { 'x-council-token': app.sessionToken },
        body: JSON.stringify({ name, arguments: args }),
      })).json();

    // 1. Each session in repoA restores only its own review; a fresh third session gets null (never leaks tab 1 or 2)
    const tab1 = await call('council_workspace_view', { repo_path: repoA, session_id: 'sess-tab-1' });
    const tab2 = await call('council_workspace_view', { repo_path: repoA, session_id: 'sess-tab-2' });
    const tab3 = await call('council_workspace_view', { repo_path: repoA, session_id: 'sess-tab-3' });
    assert.equal(tab1.result?.structuredContent.review?.runId, 'run_tab_a1');
    assert.equal(tab2.result?.structuredContent.review?.runId, 'run_tab_a2');
    assert.equal(tab3.result?.structuredContent.review, null);

    // 2. Explicit run_id restores that exact review when workspace matches, and fails closed across workspaces
    const explicit = await call('council_workspace_view', { repo_path: repoA, run_id: 'run_tab_a1', session_id: 'sess-tab-3' });
    assert.equal(explicit.result?.structuredContent.review?.runId, 'run_tab_a1');
    const crossWs = await call('council_workspace_view', { repo_path: repoB, run_id: 'run_tab_a1', session_id: 'sess-tab-b' });
    assert.equal(crossWs.ok, false);

    // 3. Opening a run in repoA must NOT leak into council_live_state for repoB or for a different session in repoA
    await call('council_open_run', { run_id: 'run_tab_a1', session_id: 'sess-tab-1' });
    const liveOtherWs = await call('council_live_state', { repo_path: repoB, since_rev: 0, session_id: 'sess-tab-b' });
    assert.equal(liveOtherWs.result?.structuredContent.review, null);
    const liveOtherSession = await call('council_live_state', { repo_path: repoA, since_rev: 0, session_id: 'sess-tab-2' });
    assert.equal(liveOtherSession.result?.structuredContent.review, null);
    const liveOwner = await call('council_live_state', { repo_path: repoA, since_rev: 0, session_id: 'sess-tab-1' });
    assert.equal(liveOwner.result?.structuredContent.review?.runId, 'run_tab_a1');
  } finally {
    app.server.close();
  }
});
