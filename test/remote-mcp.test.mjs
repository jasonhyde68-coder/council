import { test } from 'node:test';
import assert from 'node:assert/strict';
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

    // 3. Authenticated tools/list exposes review/read tools and blocks write tools
    const listRes = await mcpPost(gw.url, gw.token, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    assert.equal(listRes.status, 200);
    const toolNames = (listRes.data?.result?.tools || []).map((t) => t.name);
    assert.ok(toolNames.includes('council_ask'), 'expected council_ask');
    assert.ok(toolNames.includes('council_status'), 'expected council_status');
    assert.ok(toolNames.includes('council_teams'), 'expected council_teams');
    assert.ok(!toolNames.includes('council_merge'), 'council_merge must be blocked in read-only mode');
    assert.ok(!toolNames.includes('council_start'), 'council_start must be blocked in read-only mode');
    assert.ok(!toolNames.includes('council_handoff'), 'council_handoff must be blocked in read-only mode');

    // 4. Authenticated tools/call executes council_status cleanly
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

test('Quick Start Guide includes Web Connectors tab for ChatGPT Web & Claude.ai Web', () => {
  const html = renderInteractiveFlightCard();
  const script = html.split('<script>')[1].split('</script>')[0];
  assert.doesNotThrow(() => new Function(script));
  assert.match(html, /data-guide-tab="web"/);
  assert.match(html, /data-copy-cmd="council remote"/);
  assert.match(html, /cloudflared tunnel --url http:\/\/127\.0\.0\.1:4174/);
});
