import { startStandaloneWebApp } from '../../src/web-app.mjs';

const ready = (id) => ({ ready: true, cliAvailable: true, cliSignedIn: true, billingType: 'plan', billingLabel: 'Plan', planName: 'Pro', model: `${id}-cli` });

/**
 * Made-up members and a made-up worker for the real app: nothing leaves this computer. `sent` holds what each member was
 * given. Change `say` to change what they answer, and `say.work` to change what the worker does in its copy.
 */
export function standIns(say = {}) {
  const sent = [];
  const member = (id) => async (text, opts) => {
    const job = /"council":/.test(opts.systemPrompt) ? 'lead' : /"directive_body":/.test(opts.systemPrompt) ? 'instructions' : /"do_first":/.test(opts.systemPrompt) ? 'compare' : 'review';
    sent.push({ id, job, text, prompt: opts.systemPrompt, model: opts.modelOverride });
    const said = say[job] instanceof Function ? say[job](id, text, opts) : say[job];
    if (said instanceof Error) throw said;
    const usual = {
      lead: { answer: 'Start with the price.', next: 'Show the price in euros' },
      review: { verdict: 'Works, with one gap.', recommended_action: 'Show the price in euros', confidence: 'high' },
      instructions: { directive_type: 'implementation', recommended_executor: 'Any coding agent', rationale: 'Small and clear.', directive_body: 'Show the price in euros in price.txt.', verified_findings: [], unresolved_concerns: [], acceptance_criteria: ['The price is in euros'], preserved_constraints: [] },
      compare: { do_first: 'Show the price in euros in price.txt.', agree: [], only_one: [], conflicts: [], missing_context: [] },
    }[job];
    return { provider: id[0].toUpperCase() + id.slice(1), model: opts.modelOverride || `${id}-cli`, billing: 'subscription', usage: null, parsed: { ...usual, ...said } };
  };
  const ids = ['claude', 'codex', 'gemini'];
  return {
    sent,
    say,
    options: {
      callers: Object.fromEntries(ids.map((id) => [id, member(id)])),
      providers: Object.fromEntries(ids.map((id) => [id, ready(id)])),
      doWork: async (worker, job) => ({ code: 0, err: '', out: JSON.stringify(/Look at that work before its owner decides/.test(job.prompt) ? say.look?.(job.cwd, job.prompt, worker) || { points: [] } : say.work?.(job.cwd, job.prompt) || { changed: 'Prices now show in euros.', decide: '' }) }),
    },
  };
}

/** The real app on a free port with those members, and a way to ask it things as its page does. */
export async function appWith(t, { repo, home, say, port = 0 }) {
  const members = standIns(say);
  const app = await startStandaloneWebApp({ port, allowedWorkspaces: [repo], councilHome: home, standIns: members.options });
  t?.after(() => app.server.close());
  // A new connection every time: the app runs in this same process, and a kept one can time out while Git holds both up
  const ask = async (name, args = {}) => (await fetch(app.url + '/api/tool', {
    method: 'POST', headers: { connection: 'close', 'content-type': 'application/json', 'x-council-token': app.sessionToken },
    body: JSON.stringify({ name, arguments: { repo_path: repo, ...args } }),
  })).json();
  const call = async (name, args) => {
    const out = await ask(name, args);
    if (!out.ok) throw new Error(out.error);
    return out.result.structuredContent;
  };
  return { ...members, app, ask, call };
}
