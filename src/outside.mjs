/**
 * Council's side of the door to the outside (door/door.mjs). While Council is open it asks the door for questions from a
 * chat such as ChatGPT, has the members answer them, and takes the answer back. Nothing on this computer is opened to the
 * internet for it: every connection starts here.
 *
 * Only questions come in. They get no project, no files and no work, and only members on a plan answer them, so a question
 * from outside never costs anything extra.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { checkProviderStatus } from './providers.mjs';
import { planPays } from './usage.mjs';
import { buildAutoRoster, getCouncilHome, loadDeveloperMemory, writeJsonAtomic } from './workspace.mjs';

/** Where the door stands. As long as it is not online this is empty, and then nothing about it shows in Council. */
export const DOOR_ADDRESS = process.env.COUNCIL_DOOR_ADDRESS || '';

/** Who answers a question from outside: the person's own table without anyone who is paid per question, or else their plans. */
export function seatsForOutside(providers, own = []) {
  const covered = (seat) => {
    const provider = String(seat.provider || seat.id).toLowerCase();
    return providers[provider]?.billingType === 'plan' && planPays(seat.model, provider, providers[provider]);
  };
  const table = (own || []).filter(covered);
  if (table.length >= 2) return table;
  const auto = buildAutoRoster(providers).seats.filter(covered);
  return auto.length >= 2 ? auto : [];
}

/**
 * Asks the members, through the same entrance as every other AI app. Throws with words for the person when it can't. With
 * `preview` nobody is asked, and the text says what would be sent to whom.
 */
export async function askMembers({ question, background = '' }, { providers = checkProviderStatus(), preview = false } = {}) {
  const seats = seatsForOutside(providers, loadDeveloperMemory().preferredSeats);
  if (!seats.length) throw new Error('No AI plan is connected on this computer, and paid keys are not used for questions from outside.');
  const { createCouncilMcpServer } = await import('./server.mjs');
  const server = createCouncilMcpServer({ readOnlyRemote: true, remoteDefaultGeneral: true });
  const client = new Client({ name: 'council-outside', version: '1.0.0' });
  const [here, there] = InMemoryTransport.createLinkedPair();
  try {
    await Promise.all([server.connect(there), client.connect(here)]);
    const said = await client.callTool({ name: 'council_ask', arguments: { question, context_summary: background, seats, preview } }, undefined, { timeout: 5 * 60_000 });
    const text = said.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
    if (said.isError) throw new Error(text);
    return text;
  } finally {
    await client.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

/**
 * Keeps in touch with the door until stop() is called. `key` is this computer's own secret, 64 hexadecimal characters: the
 * door knows the computer by it, and nobody else ever gets it.
 */
export function keepDoor({ address, key, ask = askMembers, pause = 5000 }) {
  const leaving = new AbortController();
  const tell = async (body, signal) => {
    const res = await fetch(`${address.replace(/\/+$/, '')}/computer`, {
      method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify(body), signal,
    });
    if (!res.ok) throw new Error(`The door answered ${res.status}.`);
    return res.json();
  };
  const state = { connected: undefined, chats: undefined }; // unknown until the door was tried once
  let turn = Promise.resolve(); // one question at a time, while the door goes on hearing that Council is there
  const answer = async ({ id, question, background }) => {
    let done;
    try {
      done = { answer: await ask({ question, background }) };
    } catch (err) {
      done = { failed: true, answer: err?.message || 'Something went wrong.' };
    }
    for (let tries = 0; tries < 3 && !leaving.signal.aborted; tries++) {
      try {
        await tell({ do: 'answer', id, ...done }, leaving.signal);
        return;
      } catch {
        await rest(pause);
      }
    }
  };
  const rest = (ms) => new Promise((go) => {
    if (leaving.signal.aborted) return go();
    const clock = setTimeout(go, ms);
    leaving.signal.addEventListener('abort', () => { clearTimeout(clock); go(); }, { once: true });
  });
  const round = async () => {
    while (!leaving.signal.aborted) {
      try {
        const { questions, chats } = await tell({ do: 'pull', chats: state.chats }, AbortSignal.any([leaving.signal, AbortSignal.timeout(60_000)]));
        Object.assign(state, { connected: true, chats });
        for (const one of questions) turn = turn.then(() => answer(one));
      } catch {
        state.connected = false;
        await rest(pause);
      }
    }
  };
  const going = round();
  return {
    state,
    /** A new code for connecting one chat. It works once, for ten minutes. */
    code: () => tell({ do: 'code' }, AbortSignal.timeout(10_000)),
    /** Every chat that was connected is out, at once. A new code is needed to come back in. */
    close: () => tell({ do: 'close' }, AbortSignal.timeout(10_000)),
    async stop() {
      leaving.abort();
      await going;
      await tell({ do: 'leave' }, AbortSignal.timeout(3000)).catch(() => {});
    },
  };
}

/**
 * The door as Council's own window uses it: open it and show a code, see whether a chat has signed in, close it. It stays
 * open while Council runs, and opens again the next time, until the person closes it.
 */
export function outsideDoor({ address = DOOR_ADDRESS, councilHome = getCouncilHome(), ask, pause } = {}) {
  const file = path.join(councilHome, 'door.json'); // this computer's secret for the door
  const saved = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
  let keeper = null;
  let code = null;
  let before = 0; // the sign-ins there were when the code was made: one more means this code was used
  const start = (key) => { keeper = keepDoor({ address, key, ask, pause }); };
  const newCode = async () => {
    const made = await keeper.code();
    before = made.chats;
    code = made;
  };
  const view = () => {
    if (!keeper) return { state: 'off' };
    const { connected, chats = 0 } = keeper.state;
    if (code && chats > before) code = null;
    if (code) return { state: 'waiting', address: address.replace(/\/+$/, '') + '/mcp', code: code.code, until: code.until };
    return { state: connected === undefined ? 'starting' : !connected ? 'lost' : chats ? 'connected' : 'idle' };
  };
  const stop = async () => {
    const was = keeper;
    keeper = code = null;
    await was?.stop();
  };
  return {
    offered: Boolean(address),
    view,
    /** After a start of Council: open again if it was open. */
    resume() {
      const { key, address: at } = saved();
      if (address && key && at === address && !keeper) start(key);
    },
    /** Opens the door if needed and shows a code for one chat. */
    async open() {
      if (!address) throw new Error('Council has no address on the internet yet.');
      const isNew = !keeper;
      const key = saved().key || crypto.randomBytes(32).toString('hex');
      if (isNew) start(key);
      try {
        await newCode();
      } catch {
        if (isNew) await stop();
        return { ...view(), problem: true };
      }
      writeJsonAtomic(file, { address, key });
      return view();
    },
    /** What the window shows now. A code that ran out makes place for a new one. */
    async look() {
      if (code && code.until < Date.now() + 15_000) await newCode().catch(() => {});
      return view();
    },
    /** Puts every chat out. The secret goes too, so what they still hold is worth nothing even if the door was out of reach. */
    async close() {
      const was = keeper;
      keeper = code = null;
      fs.rmSync(file, { force: true });
      const told = was?.close().catch(() => {}).finally(() => was.stop());
      await Promise.race([told, new Promise((go) => setTimeout(go, 1000).unref())]); // the person does not wait for a slow door
      return view();
    },
    stop,
  };
}
