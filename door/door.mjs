/**
 * Council's door to the outside: the address a chat such as ChatGPT connects to. It never answers a question itself. It
 * keeps the question until Council on that person's computer picks it up, and hands the answer back.
 *
 * Only questions and answers go through: no files, no work, no keys. Whoever wants in needs the code that Council shows on
 * the computer. When Council is not open there, the chat is told so, and told not to answer in Council's name.
 *
 * createDoor returns a function from a web Request to a Response, so it runs wherever those exist. `store` keeps small
 * records: get(key), set(key, value), delete(key) and list(prefix), which gives the keys.
 */
import crypto from 'node:crypto';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // nothing that reads like something else
const MCP_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];
const CHATGPT = [/^https:\/\/chatgpt\.com\/connector_platform_oauth_redirect$/, /^https:\/\/chatgpt\.com\/connector\/oauth\/[\w-]+$/];

const hash = (text) => crypto.createHash('sha256').update(String(text)).digest('hex');
const same = (a, b) => crypto.timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const escape = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

export function createDoor({ address, secret, store, now = Date.now, hold = 25_000, every = 1000, perDay = 40, redirects = CHATGPT }) {
  if (String(secret || '').length < 32) throw new Error('The door needs a secret of at least 32 characters.');
  const home = address.replace(/\/+$/, '');
  const resource = `${home}/mcp`;
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // What the door hands out is signed, so it recognizes its own papers without having to keep them
  const sign = (text) => crypto.createHmac('sha256', secret).update(text).digest('base64url');
  const paper = (kind, about, lasts) => {
    const text = Buffer.from(JSON.stringify({ ...about, kind, until: lasts ? now() + lasts : 0 })).toString('base64url');
    return `${text}.${sign(text)}`;
  };
  const read = (kind, given) => {
    const [text, seal, more] = String(given || '').split('.');
    if (!text || !seal || more !== undefined || !same(seal, sign(text))) return null;
    const about = JSON.parse(Buffer.from(text, 'base64url').toString('utf8'));
    return about.kind === kind && (!about.until || about.until > now()) ? about : null;
  };

  // ---- Signing in, the way ChatGPT does it: OAuth with PKCE ----
  const metadata = {
    issuer: home,
    authorization_endpoint: `${home}/authorize`,
    token_endpoint: `${home}/token`,
    registration_endpoint: `${home}/register`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['ask', 'offline_access'],
    authorization_response_iss_parameter_supported: true,
  };
  const about = { resource, authorization_servers: [home], scopes_supported: ['ask', 'offline_access'], bearer_methods_supported: ['header'], resource_name: 'Council' };
  const refuse = (error, error_description, status = 400) => json({ error, error_description }, status);

  async function register(request) {
    const asked = await request.json().catch(() => null);
    const back = Array.isArray(asked?.redirect_uris) ? asked.redirect_uris.map(String) : [];
    if (!back.length || back.length > 5 || !back.every((uri) => redirects.some((known) => known.test(uri)))) {
      return refuse('invalid_redirect_uri', 'Council only signs in chats it knows.');
    }
    return json({
      client_id: paper('client', { back }), client_id_issued_at: Math.floor(now() / 1000), redirect_uris: back, client_name: String(asked.client_name || 'Chat').slice(0, 60),
      token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'],
    }, 201);
  }

  const page = (inside, status, back = '') => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Connect to Council</title><style>${PAGE_CSS}</style></head><body><main>${MARK}<h1>Council</h1>${inside}</main></body></html>`, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff',
      'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${back}; frame-ancestors 'none'; base-uri 'none'`,
    },
  });

  async function authorize(request) {
    const sent = request.method === 'POST';
    const q = sent ? new URLSearchParams(await request.text()) : new URL(request.url).searchParams;
    const client = read('client', q.get('client_id'));
    const back = q.get('redirect_uri') || '';
    // Without a chat it knows there is nowhere safe to send anyone back to
    if (!client || !client.back.includes(back)) return page('<p>This link is not complete. Start again from your chat.</p>', 400);
    const goBack = (answer) => {
      const to = new URL(back);
      for (const [name, value] of Object.entries({ ...answer, state: q.get('state'), iss: home })) if (value) to.searchParams.set(name, value);
      return new Response(null, { status: 302, headers: { location: to.href, 'cache-control': 'no-store' } });
    };
    if (q.get('response_type') !== 'code') return goBack({ error: 'unsupported_response_type' });
    if (q.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(q.get('code_challenge') || '')) return goBack({ error: 'invalid_request' });
    if (q.get('resource') && q.get('resource') !== resource) return goBack({ error: 'invalid_target' });

    const chat = new URL(back).hostname === 'chatgpt.com' ? 'ChatGPT' : 'this chat';
    const form = (problem, status) => page(`<p>Type the code that Council shows on your computer. ${chat} can then ask Council questions. It gets no files and no keys.</p>
<form method="post" action="${home}/authorize">${['client_id', 'redirect_uri', 'response_type', 'code_challenge', 'code_challenge_method', 'resource', 'state', 'scope'].map((name) => (q.get(name) ? `<input type="hidden" name="${name}" value="${escape(q.get(name))}">` : '')).join('')}
<label for="code">Code</label><input id="code" name="code" required autofocus autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="ABCD-2345"${problem ? ' aria-describedby="problem" aria-invalid="true"' : ''}>
${problem ? `<p id="problem" role="alert">${problem}</p>` : ''}<button>Connect</button></form>`, status, new URL(back).origin);
    if (!sent) return form('', 200);

    const tries = `tries/${Math.floor(now() / MINUTE)}`;
    const count = ((await store.get(tries)) || 0) + 1;
    await store.set(tries, count);
    if (count > 30) return form('Too many tries at the moment. Wait a minute.', 429);
    const key = `code/${hash(plainCode(q.get('code')))}`;
    const pair = await store.get(key);
    if (!pair || pair.until < now() || !(await stillWelcome(pair))) return form('That code does not work. Council shows the current one.', 400);
    await store.delete(key);
    return goBack({ code: paper('grant', { id: crypto.randomUUID(), computer: pair.computer, round: pair.round, back, client: hash(q.get('client_id')), proof: q.get('code_challenge') }, MINUTE) });
  }

  function papersFor({ computer, round }) {
    const holder = { computer, round };
    return json({ access_token: paper('access', holder, 60 * MINUTE), token_type: 'Bearer', expires_in: 3600, refresh_token: paper('refresh', holder, 90 * DAY), scope: 'ask offline_access' });
  }

  async function token(request) {
    const q = new URLSearchParams(await request.text());
    if (q.get('resource') && q.get('resource') !== resource) return refuse('invalid_target', 'That is not this Council.');
    if (q.get('grant_type') === 'refresh_token') {
      const holder = await stillWelcome(read('refresh', q.get('refresh_token')));
      return holder ? papersFor(holder) : refuse('invalid_grant', 'Connect to Council again.');
    }
    if (q.get('grant_type') !== 'authorization_code') return refuse('unsupported_grant_type', 'Not offered here.');
    const grant = read('grant', q.get('code'));
    const proof = crypto.createHash('sha256').update(q.get('code_verifier') || '').digest('base64url');
    if (!grant || grant.back !== q.get('redirect_uri') || grant.client !== hash(q.get('client_id')) || !same(grant.proof, proof) || !(await stillWelcome(grant))) return refuse('invalid_grant', 'Connect to Council again.');
    if (await store.get(`used/${grant.id}`)) return refuse('invalid_grant', 'That was used already.');
    await store.set(`used/${grant.id}`, now());
    await store.set(`chats/${grant.computer}`, { round: grant.round, signedIn: (await chatsOf(grant)) + 1 });
    return papersFor(grant);
  }

  /** How often a chat has signed in since the door was last closed. Council shows "Connected" by it. */
  async function chatsOf({ computer, round }) {
    const chats = await store.get(`chats/${computer}`);
    return chats?.round === round ? chats.signedIn : 0;
  }

  /**
   * Closing the door on the computer starts a new round, and every code and paper from an earlier round is worth nothing.
   * The round has a record of its own that only closing writes, so nothing that happens at the same moment can undo it.
   */
  const roundOf = async (computer) => (await store.get(`round/${computer}`)) || 'first';
  const stillWelcome = async (holder) => (holder && (await roundOf(holder.computer)) === holder.round ? holder : null);

  // ---- What the chat can do: ask, and fetch the answer ----
  const day = () => new Date(now()).toISOString().slice(0, 10);
  const say = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });

  async function ask(holder, { question, background }) {
    const text = String(question || '').trim();
    if (text.length < 3) return say('There is no question in this. Ask the person what Council should look at.', true);
    if (text.length > 6000 || String(background || '').length > 6000) return say('Too long for Council: at most 6,000 characters each for the question and the background. Shorten it and ask again.', true);
    if (((await store.get(`there/${holder.computer}`))?.seen || 0) < now() - 1.5 * MINUTE) return say(NOT_THERE, true);
    const today = `question/${holder.computer}/${day()}/`;
    if ((await store.list(today)).length >= perDay) return say(`Council has had ${perDay} questions from outside today, and that is the limit. Nobody has seen this one. Tell the person so. Do not answer in Council's name.`, true);
    const id = `${day()}/${crypto.randomUUID()}`;
    await store.set(`question/${holder.computer}/${id}`, { question: text, background: String(background || '').trim(), state: 'waiting', at: now() });
    return answer(holder, { question_id: id });
  }

  async function answer(holder, { question_id: id }) {
    const key = `question/${holder.computer}/${id}`;
    for (const from = now(); ; await wait(every)) {
      const it = /^\d{4}-\d\d-\d\d\/[\w-]{36}$/.test(String(id)) ? await store.get(key) : null;
      if (!it) return say('Council does not know this question. Ask it again with council_ask.', true);
      if (it.state === 'done') return say(it.answer);
      if (it.state === 'failed') return say(`Council could not answer: ${it.answer} Tell the person so. Do not answer in Council's name.`, true);
      if (it.state === 'gone') return say('Council no longer has this one. Ask it again with council_ask if the person still wants it.', true);
      if (it.state === 'waiting' && now() - it.at > 1.5 * MINUTE) {
        await store.set(key, { state: 'gone', at: it.at });
        return say(NOT_THERE, true);
      }
      if (now() - it.at > 6 * MINUTE) return say('Council did not finish this one. Tell the person so. Do not answer in Council\'s name.', true);
      if (now() - from >= hold) return say(`Council is still working on it. This takes up to 2 minutes. Call council_answer now with question_id "${id}". Do not answer in Council's name meanwhile.`);
    }
  }

  async function mcp(request) {
    const holder = await stillWelcome(read('access', (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')));
    if (!holder) {
      return json({ error: 'invalid_token' }, 401, { 'www-authenticate': `Bearer resource_metadata="${home}/.well-known/oauth-protected-resource", scope="ask"` });
    }
    if (request.method !== 'POST') return json({ error: 'Only POST here.' }, 405, { allow: 'POST' });
    const body = await request.json().catch(() => null);
    if (!body || Array.isArray(body) || body.jsonrpc !== '2.0') return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Not a request' } }, 400);
    if (body.id === undefined) return new Response(null, { status: 202 });
    const reply = (result) => json({ jsonrpc: '2.0', id: body.id, result });
    if (body.method === 'initialize') {
      const version = MCP_VERSIONS.includes(body.params?.protocolVersion) ? body.params.protocolVersion : MCP_VERSIONS[0];
      return reply({ protocolVersion: version, capabilities: { tools: {} }, serverInfo: { name: 'council', title: 'Council', version: '1.0.0' }, instructions: RULES });
    }
    if (body.method === 'ping') return reply({});
    if (body.method === 'tools/list') return reply({ tools: TOOLS });
    const tool = { council_ask: ask, council_answer: answer }[body.params?.name];
    if (body.method === 'tools/call' && tool) return reply(await tool(holder, body.params.arguments || {}));
    return json({ jsonrpc: '2.0', id: body.id, error: { code: -32601, message: 'Council does not offer that.' } });
  }

  // ---- What Council on the computer does: pick up questions, bring back answers, show a code, close the door ----
  async function computer(request) {
    const key = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (request.method !== 'POST' || !/^[0-9a-f]{64}$/.test(key)) return json({ error: 'Not a computer.' }, 401);
    const id = hash(key).slice(0, 40);
    const body = (await request.json().catch(() => null)) || {};
    if (body.do === 'close') await store.set(`round/${id}`, crypto.randomUUID());
    if (body.do === 'leave') await store.set(`there/${id}`, { seen: 0 });
    const known = { computer: id, round: await roundOf(id) };
    const mine = `question/${id}/`;
    // Nobody answers after this, so nothing that was said stays behind. The empty records count for the day's limit.
    if (body.do === 'close' || body.do === 'leave') {
      for (const name of await store.list(mine)) await store.set(name, { state: 'gone', at: (await store.get(name))?.at || now() });
    }

    if (body.do === 'code') {
      const code = Array.from({ length: 8 }, () => CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)]).join('');
      const until = now() + 10 * MINUTE;
      await store.set(`code/${hash(code)}`, { ...known, until });
      return json({ code: `${code.slice(0, 4)}-${code.slice(4)}`, until, chats: await chatsOf(known) });
    }
    if (body.do === 'answer') {
      const it = await store.get(mine + body.id);
      if (it?.state !== 'taken') return json({ ok: false }, 404);
      await store.set(mine + body.id, { state: body.failed ? 'failed' : 'done', answer: String(body.answer || '').slice(0, 60_000), at: it.at, ended: now() });
      return json({ ok: true });
    }
    if (body.do !== 'pull') return json({ ok: true });
    // Council may have been closed or started again while this waits here, and then a question would go to nobody
    const turn = crypto.randomUUID();
    await store.set(`there/${id}`, { seen: now(), turn });
    for (const from = now(); ; await wait(every)) {
      const questions = [];
      if ((await store.get(`there/${id}`))?.turn !== turn) return json({ questions, chats: await chatsOf(known) });
      for (const name of await store.list(mine)) {
        const it = await store.get(name);
        if (!it) continue;
        if (now() - it.at > 2 * DAY) await store.delete(name);
        // What was said does not stay here. The empty record counts for the day's limit.
        else if (it.answer && now() - it.ended > 10 * MINUTE) await store.set(name, { state: 'gone', at: it.at });
        else if (it.state === 'waiting') {
          const late = now() - it.at > 1.5 * MINUTE;
          await store.set(name, { state: late ? 'gone' : 'taken', at: it.at });
          if (!late) questions.push({ id: name.slice(mine.length), question: it.question, background: it.background });
        }
      }
      const chats = await chatsOf(known);
      if (questions.length || chats !== body.chats || now() - from >= hold) return json({ questions, chats });
    }
  }

  return async function door(request) {
    const { pathname } = new URL(request.url);
    const post = request.method === 'POST';
    if (/^\/\.well-known\/oauth-protected-resource(\/mcp)?$/.test(pathname)) return json(about);
    if (/^\/\.well-known\/oauth-authorization-server(\/mcp)?$/.test(pathname)) return json(metadata);
    if (Number(request.headers.get('content-length') || 0) > 200_000) return json({ error: 'Too much at once.' }, 413);
    if (pathname === '/mcp') return mcp(request);
    if (pathname === '/computer') return computer(request);
    if (pathname === '/register' && post) return register(request);
    if (pathname === '/token' && post) return token(request);
    if (pathname === '/authorize' && (post || request.method === 'GET')) return authorize(request);
    return json({ error: 'Nothing here.' }, 404);
  };
}

const plainCode = (typed) => String(typed || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const NOT_THERE = 'Council is not open on this person\'s computer, so nobody has seen the question. Tell them that, and that it works again as soon as Council is open there. Do not answer in Council\'s name.';
const RULES = 'Council asks several AIs the same question without them seeing each other\'s answers, compares what they say and gives one next step. Use it when the person asks for Council, types /council, or wants a second opinion from several AIs. Show its answer as it is. Never write an answer in Council\'s name: when it cannot be reached, say so.';
const TOOLS = [
  {
    name: 'council_ask',
    title: 'Ask Council',
    description: 'Sends one question to Council, where several AIs answer it separately and their answers are compared. Use it when the person asks for Council or types /council. Council sees only what is sent here, so put what it needs to know in background. It takes up to 2 minutes: when the reply says it is still working, call council_answer. Show the answer as it is, and never answer in Council\'s name.',
    inputSchema: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'The question or decision, in the person\'s own words.' },
        background: { type: 'string', description: 'What Council has to know from this chat to answer it: the facts, limits and options that matter. Leave out passwords and keys.' },
      },
      required: ['question'],
      additionalProperties: false,
    },
    annotations: { title: 'Ask Council', readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  },
  {
    name: 'council_answer',
    title: 'Get Council\'s answer',
    description: 'Fetches the answer to a question that council_ask said is still being worked on.',
    inputSchema: { type: 'object', properties: { question_id: { type: 'string', description: 'The question_id from council_ask.' } }, required: ['question_id'], additionalProperties: false },
    annotations: { title: 'Get Council\'s answer', readOnlyHint: true, destructiveHint: false, openWorldHint: false },
  },
];

const RING = '<ellipse cx="40" cy="23" rx="18" ry="21"/><ellipse cx="40" cy="23" rx="12.5" ry="15.5" opacity=".6"/>';
const MARK = `<svg viewBox="0 0 80 74" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2">${[0, 120, 240].map((turn) => `<g transform="rotate(${turn} 40 38)">${RING}</g>`).join('')}</g><circle cx="40" cy="38" r="3" fill="currentColor"/></svg>`;
const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#003740;color:#f1f9fb;font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
main{width:min(380px,100%);text-align:center}svg{width:72px;height:67px;color:#ff9c5a}h1{margin:8px 0 10px;font-size:26px;line-height:1.2}p{margin:0 0 18px;color:#cfe6eb}
form{display:grid;gap:10px;text-align:left}label{font-weight:650}input#code{width:100%;padding:12px;border:1px solid #5f97a2;border-radius:10px;background:#002a31;color:inherit;font:600 22px/1.2 ui-monospace,Consolas,monospace;letter-spacing:.12em;text-align:center;text-transform:uppercase}
input#code::placeholder{color:#6fa0aa}input#code:focus-visible,button:focus-visible{outline:3px solid #ff9c5a;outline-offset:2px}#problem{margin:0;color:#ffc2ad;font-weight:600}
button{padding:12px;border:0;border-radius:999px;background:#ff9c5a;color:#002a31;font:inherit;font-weight:700;cursor:pointer}`;
