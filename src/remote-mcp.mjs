import crypto from 'node:crypto';
import http from 'node:http';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createCouncilMcpServer } from './server.mjs';

const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2 MB

function constantTimeMatch(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://chatgpt.com',
  'https://chat.openai.com',
  'https://claude.ai',
]);

function extractBearerToken(req) {
  const rawAuth = req.headers.authorization;
  const auth = typeof rawAuth === 'string' ? rawAuth.trim() : '';
  if (/^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, '').trim();
  }
  const rawAlt = req.headers['x-council-token'];
  const alt = typeof rawAlt === 'string' ? rawAlt.trim() : '';
  return alt || '';
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    req.on('data', (chunk) => {
      if (settled) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        settled = true;
        const err = new Error('Payload too large');
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (settled) return;
      settled = true;
      if (chunks.length === 0) return resolve(undefined);
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve(undefined);
      try {
        resolve(JSON.parse(raw));
      } catch {
        const err = new Error('Invalid JSON body');
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

function setCorsHeaders(req, res, allowedOrigins = DEFAULT_ALLOWED_ORIGINS) {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : '';
  if (origin && (allowedOrigins.has(origin) || /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(origin))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, Accept, Mcp-Session-Id, x-council-token');
  res.setHeader('Access-Control-Expose-Headers', 'Mcp-Session-Id');
}

/**
 * Starts an authenticated Streamable HTTP Remote MCP gateway for Council.
 * Exposes the exact Council MCP engine at /mcp so browser-based hosts
 * (ChatGPT Web, Claude.ai Web, cloud IDEs) can invoke real Council reviews
 * through an HTTPS tunnel (Cloudflare Tunnel, Tailscale Funnel, ngrok).
 */
export async function startRemoteMcpGateway({
  port = 4174,
  host = '127.0.0.1',
  token = process.env.COUNCIL_REMOTE_TOKEN || '',
  allowWrites = false,
  allowedWorkspaces = null,
  allowedOrigins = null,
} = {}) {
  const trimmedToken = typeof token === 'string' ? token.trim() : '';
  const isLoopback = host === '127.0.0.1' || host === '::1' || host === 'localhost';
  if (!isLoopback && trimmedToken.length < 16) {
    throw new Error('Refusing to bind Remote MCP gateway to a non-loopback address without an explicit token (>= 16 chars).');
  }
  const authToken = trimmedToken || crypto.randomBytes(32).toString('hex');
  const originSet = Array.isArray(allowedOrigins) && allowedOrigins.length
    ? new Set([...DEFAULT_ALLOWED_ORIGINS, ...allowedOrigins])
    : DEFAULT_ALLOWED_ORIGINS;
  const hasExplicitWorkspaces = Array.isArray(allowedWorkspaces) && allowedWorkspaces.length > 0;

  const httpServer = http.createServer(async (req, res) => {
    setCorsHeaders(req, res, originSet);

    // This runs before the token check, so a bad address must never throw out of the handler.
    let pathname;
    try {
      pathname = new URL(req.url || '/', `http://${req.headers.host || '127.0.0.1'}`).pathname;
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Bad request' }));
      return;
    }

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (pathname === '/health' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          service: 'council-remote-mcp',
          transport: 'streamable-http',
          mode: allowWrites ? 'read-write' : 'read-only',
          endpoint: '/mcp',
        })
      );
      return;
    }

    if (pathname !== '/mcp') {
      res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Not found. Use POST /mcp for MCP Streamable HTTP.' }));
      return;
    }

    const supplied = extractBearerToken(req);
    if (!constantTimeMatch(supplied, authToken)) {
      res.writeHead(401, {
        'Content-Type': 'application/json; charset=utf-8',
        'WWW-Authenticate': 'Bearer realm="council-mcp"',
      });
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          error: { code: -32001, message: 'Unauthorized: valid Bearer token required.' },
          id: null,
        })
      );
      return;
    }

    let parsedBody;
    if (req.method === 'POST') {
      try {
        parsedBody = await readJsonBody(req);
      } catch (err) {
        const status = err?.statusCode || 400;
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32700, message: err?.message || 'Bad request' },
            id: null,
          })
        );
        return;
      }
    }

    const mcpServer = createCouncilMcpServer({
      allowedWorkspaces: hasExplicitWorkspaces ? allowedWorkspaces : null,
      readOnlyRemote: !allowWrites,
      remoteDefaultGeneral: !hasExplicitWorkspaces,
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });

    res.on('close', () => {
      try { transport.close(); } catch {}
      try { mcpServer.close(); } catch {}
    });

    try {
      await mcpServer.connect(transport);
      await transport.handleRequest(req, res, parsedBody);
    } catch (err) {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(
          JSON.stringify({
            jsonrpc: '2.0',
            error: { code: -32603, message: err?.message || 'Internal MCP gateway error' },
            id: null,
          })
        );
      }
    }
  });

  await new Promise((resolve, reject) => {
    httpServer.once('error', reject);
    httpServer.listen(port, host, () => resolve());
  });

  const addr = httpServer.address();
  const actualPort = typeof addr === 'object' && addr ? addr.port : port;
  const baseUrl = `http://${host}:${actualPort}`;

  return {
    server: httpServer,
    port: actualPort,
    host,
    url: `${baseUrl}/mcp`,
    healthUrl: `${baseUrl}/health`,
    token: authToken,
    mode: allowWrites ? 'read-write' : 'read-only',
    close: () => new Promise((resolve) => httpServer.close(() => resolve())),
  };
}
