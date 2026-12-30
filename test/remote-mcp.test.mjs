import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { startRemoteMcpGateway } from '../src/remote-mcp.mjs';
import { renderInteractiveFlightCard } from '../src/card-ui.mjs';

function parseMcpResponse(text, contentType) {
  if (String(contentType || '').includes('text/event-stream')) {
    const dataLines = text
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    return JSON.parse(dataLines[dataLines.length - 1]);
  }
  return JSON.parse(text);
}

async function mcpPost(url, token, body) {
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    headers: res.headers,
    data: text ? parseMcpResponse(text, res.headers.get('content-type')) : null,
  };
}

test('Remote MCP gateway enforces Bearer auth, read-only default tool ceiling, and executes council_status over Streamable HTTP', async () => {
  const gw = await startRemoteMcpGateway({ port: 0, allowWrites: false });
  try {
    // 1. Health check
    const healthRes = await fetch(gw.healthUrl);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.ok, true);
    assert.equal(health.mode, 'read-only');
    assert.equal(health.endpoint, '/mcp');

    // 2. Missing & wrong tokens are rejected with 401
    const noAuth = await mcpPost(gw.url, '', { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    assert.equal(noAuth.status, 401);
    assert.match(noAuth.headers.get('www-authenticate') || '', /Bearer/i);

    const badAuth = await mcpPost(gw.url, 'wrong-token', { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    assert.equal(badAuth.status, 401);

    // 3. Authenticated tools/list uses strict fail-closed read-only allowlist
    const listRes = await mcpPost(gw.url, gw.token, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    assert.equal(listRes.status, 200);
    const toolNames = (listRes.data?.result?.tools || []).map((t) => t.name);
    assert.ok(toolNames.includes('council_ask'), 'expected council_ask');
    assert.ok(toolNames.includes('council_status'), 'expected council_status');
    assert.ok(toolNames.includes('council_inspect'), 'expected council_inspect');
    for (const blocked of ['council_merge', 'council_start', 'council_handoff', 'council_teams', 'council_resume', 'council_direct', 'council_verify', 'council_open_panel']) {
      assert.ok(!toolNames.includes(blocked), `${blocked} must be excluded by strict read-only allowlist`);
    }

    // 4. Default folder isolation: local repo_path rejected when --workspace was not explicitly granted
    const folderProbe = await mcpPost(gw.url, gw.token, {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'council_status', arguments: { repo_path: process.cwd() } },
    });
    assert.equal(folderProbe.status, 200);
    assert.ok(
      folderProbe.data?.result?.isError || /no local workspace authorized/i.test(JSON.stringify(folderProbe.data)),
      'expected remote gateway to reject arbitrary local repo_path by default'
    );

    // 5. Authenticated tools/call executes council_status cleanly in General mode
    const statusRes = await mcpPost(gw.url, gw.token, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'council_status', arguments: {} },
    });
    assert.equal(statusRes.status, 200);
    const contentText = statusRes.data?.result?.content?.[0]?.text || '';
    assert.match(contentText, /COUNCIL/i);
  } finally {
    await gw.close();
  }
});

test('Remote MCP gateway answers 400 to an unreadable web address and keeps running', async () => {
  const gw = await startRemoteMcpGateway({ port: 0 });
  try {
    // http.get sends the path exactly as written, with no token.
    const status = await new Promise((resolve, reject) => {
      http.get({ host: gw.host, port: gw.port, path: '//', agent: false }, (res) => {
        res.resume();
        resolve(res.statusCode);
      }).on('error', reject);
    });
    assert.equal(status, 400);

    const healthRes = await fetch(gw.healthUrl);
    assert.equal(healthRes.status, 200);
  } finally {
    await gw.close();
  }
});

test('Remote MCP gateway exposes write tools only when allowWrites: true', async () => {
  const gw = await startRemoteMcpGateway({ port: 0, allowWrites: true });
  try {
    const listRes = await mcpPost(gw.url, gw.token, { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} });
    assert.equal(listRes.status, 200);
    const toolNames = (listRes.data?.result?.tools || []).map((t) => t.name);
    assert.ok(toolNames.includes('council_start'));
    assert.ok(toolNames.includes('council_merge'));
  } finally {
    await gw.close();
  }
});

test('the guide still has how to use Council in ChatGPT or Claude in a web browser', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /<summary>ChatGPT or Claude in a web browser<\/summary>/);
  assert.match(html, /data-copy-cmd="council remote"/);
  assert.match(html, /cloudflared tunnel --url http:\/\/127\.0\.0\.1:4174/);
});
