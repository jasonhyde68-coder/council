import http from 'node:http';
import { createDoor } from '../../door/door.mjs';

/** The door on this computer, with its records in memory. In real life it stands on the internet and keeps them there. */
export async function doorAtHome({ port = 0, ...options } = {}) {
  const records = new Map();
  const store = {
    get: async (key) => structuredClone(records.get(key)),
    set: async (key, value) => void records.set(key, structuredClone(value)),
    delete: async (key) => void records.delete(key),
    list: async (prefix) => [...records.keys()].filter((key) => key.startsWith(prefix)),
  };
  let door;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const answer = await door(new Request(`http://${req.headers.host}${req.url}`, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }));
    res.writeHead(answer.status, Object.fromEntries(answer.headers));
    res.end(Buffer.from(await answer.arrayBuffer()));
  });
  await new Promise((up) => server.listen(port, '127.0.0.1', up));
  const address = `http://127.0.0.1:${server.address().port}`;
  door = createDoor({ address, secret: 'only-for-tests-'.repeat(4), store, hold: 400, every: 10, redirects: [/^http:\/\/127\.0\.0\.1:9\/back$/], ...options });
  return { address, records, close: () => new Promise((down) => { server.close(down); server.closeAllConnections(); }) };
}
