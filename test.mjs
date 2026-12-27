import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pluginRoot = __dirname;
const tmpStateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'resp-style-test-'));

async function testMcpServer() {
  const child = spawn('node', [path.join(pluginRoot, 'scripts', 'server.mjs')], {
    env: { ...process.env, RESPONSE_STYLE_STATE_DIR: tmpStateDir },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  let stderr = '';
  child.stderr.on('data', (d) => (stderr += d.toString()));

  const pending = new Map();
  let buf = '';
  child.stdout.on('data', (chunk) => {
    buf += chunk.toString('utf8');
    let idx;
    while ((idx = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id !== undefined && pending.has(msg.id)) {
        pending.get(msg.id)(msg);
        pending.delete(msg.id);
      }
    }
  });

  let nextId = 1;
  function send(method, params = {}) {
    const id = nextId++;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timeout on ${method}. stderr=${stderr}`)), 5000);
      pending.set(id, (res) => {
        clearTimeout(timer);
        resolve(res);
      });
      child.stdin.write(payload);
    });
  }

  try {
    const init = await send('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0' },
    });
    assert.ok(init.result?.capabilities?.resources, 'resources capability missing');
    assert.ok(init.result?.capabilities?.tools, 'tools capability missing');

    const tools = await send('tools/list', {});
    const toolNames = tools.result.tools.map((t) => t.name);
    assert.deepEqual(
      toolNames.sort(),
      ['delete_custom_style', 'get_response_style', 'open_response_style', 'save_custom_style', 'set_response_style'],
    );

    const openTool = tools.result.tools.find((t) => t.name === 'open_response_style');
    assert.equal(openTool._meta?.ui?.resourceUri, 'ui://response-style/app.html');
    assert.equal(openTool._meta?.['com.google.antigravity/ui']?.entrypoints?.length, 2);

    const resources = await send('resources/list', {});
    assert.equal(resources.result.resources[0].uri, 'ui://response-style/app.html');

    const readRes = await send('resources/read', { uri: 'ui://response-style/app.html' });
    const html = readRes.result.contents[0].text;
    assert.equal(readRes.result.contents[0].mimeType, 'text/html;profile=mcp-app');
    assert.ok(html.includes('<!doctype html>') && html.includes('Response Style'), 'HTML invalid');

    const openRes = await send('tools/call', { name: 'open_response_style', arguments: {} });
    assert.equal(openRes.result.structuredContent.activeStyleId, 'default');
    assert.equal(openRes.result.structuredContent.styles.length, 8);

    const setRes = await send('tools/call', {
      name: 'set_response_style',
      arguments: { styleId: 'caveman', modifiers: { noPreamble: true } },
    });
    assert.equal(setRes.result.structuredContent.activeStyleId, 'caveman');
    assert.equal(setRes.result.structuredContent.modifiers.noPreamble, true);

    const saveCustom = await send('tools/call', {
      name: 'save_custom_style',
      arguments: { name: 'My Pirate', description: 'Ahoy', prompt: 'Talk like a pirate.' },
    });
    assert.equal(saveCustom.result.structuredContent.activeStyleId, 'my-pirate');

    const delCustom = await send('tools/call', {
      name: 'delete_custom_style',
      arguments: { id: 'my-pirate' },
    });
    assert.equal(delCustom.result.structuredContent.activeStyleId, 'default');

    // Bug #4: rapid consecutive atomic writes leave valid JSON and zero .tmp files
    for (let i = 0; i < 10; i++) {
      const r = await send('tools/call', {
        name: 'set_response_style',
        arguments: { modifiers: { extraNotes: `Note iteration ${i}` } },
      });
      assert.equal(r.result.structuredContent.modifiers.extraNotes, `Note iteration ${i}`);
    }
    const tmpFiles = fs.readdirSync(tmpStateDir).filter((f) => f.endsWith('.tmp'));
    assert.equal(tmpFiles.length, 0, `Leftover .tmp files found: ${tmpFiles.join(', ')}`);
    const parsedState = JSON.parse(fs.readFileSync(path.join(tmpStateDir, 'state.json'), 'utf8'));
    assert.equal(parsedState.modifiers.extraNotes, 'Note iteration 9');

    console.log('MCP SERVER TEST: PASSED (all 5 tools, ui:// resource, custom CRUD, atomic writes)');
  } finally {
    child.kill();
  }
}

function runHook(payload) {
  return new Promise((resolve, reject) => {
    const child = spawn('node', ['./scripts/hook.mjs'], {
      cwd: pluginRoot,
      env: { ...process.env, RESPONSE_STYLE_STATE_DIR: tmpStateDir },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d.toString()));
    child.stderr.on('data', (d) => (err += d.toString()));
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`Hook exited ${code}: ${err}`));
      resolve(JSON.parse(out.trim()));
    });
    child.stdin.end(JSON.stringify(payload));
  });
}

async function testHook() {
  const conv = 'conv-test-123';
  const statePath = path.join(tmpStateDir, 'state.json');

  // 1. Default mode -> no-op
  fs.writeFileSync(statePath, JSON.stringify({ activeStyleId: 'default', modifiers: {}, customStyles: [] }));
  const r1 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 1 });
  assert.deepEqual(r1, {}, 'Default mode should be no-op');

  // 2. Switch to caveman -> injects once
  fs.writeFileSync(statePath, JSON.stringify({ activeStyleId: 'caveman', modifiers: {}, customStyles: [] }));
  const r2 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 2 });
  assert.equal(r2.injectSteps?.length, 1, 'Should inject caveman style');
  assert.ok(r2.injectSteps[0].systemMessage.systemMessage.includes('Caveman'));

  // 3. Same conversation next turn -> no duplicate injection
  const r3 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 3 });
  assert.deepEqual(r3, {}, 'Same style on next turn should not duplicate');

  // 4. Switch mid-conversation to executive -> injects supersede notice
  fs.writeFileSync(statePath, JSON.stringify({ activeStyleId: 'executive', modifiers: {}, customStyles: [] }));
  const r4 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 4 });
  assert.equal(r4.injectSteps?.length, 1);
  assert.ok(r4.injectSteps[0].systemMessage.systemMessage.includes('supersede earlier'));

  // 5. Switch back to default -> injects reset notice once
  fs.writeFileSync(statePath, JSON.stringify({ activeStyleId: 'default', modifiers: {}, customStyles: [] }));
  const r5 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 5 });
  assert.equal(r5.injectSteps?.length, 1);
  assert.ok(r5.injectSteps[0].systemMessage.systemMessage.includes('Default'));

  // 6. Next turn still default -> no-op
  const r6 = await runHook({ hookEventName: 'PreInvocation', conversationId: conv, invocationNum: 6 });
  assert.deepEqual(r6, {}, 'After reset, default should be no-op');

  // 7. Bug #7: Default + active modifiers uses "Default + Modifiers" label and includes chat-only scope fence
  fs.writeFileSync(
    statePath,
    JSON.stringify({ activeStyleId: 'default', modifiers: { noPreamble: true }, customStyles: [] }),
  );
  const r7 = await runHook({ hookEventName: 'PreInvocation', conversationId: 'conv-mod-header', invocationNum: 1 });
  assert.equal(r7.injectSteps?.length, 1);
  assert.ok(
    r7.injectSteps[0].systemMessage.systemMessage.includes('[Active Response Style: "Default + Modifiers"]'),
    `Unexpected header: ${r7.injectSteps[0].systemMessage.systemMessage.slice(0, 100)}`,
  );
  assert.ok(
    r7.injectSteps[0].systemMessage.systemMessage.includes('Response Style Scope (Strict — Chat Replies Only)'),
    'Default + modifiers should include strict chat-only scope block',
  );

  // 8. Non-default preset with no other modifiers still includes chat-only scope fence (and keeps clean preset label)
  assert.ok(
    r2.injectSteps[0].systemMessage.systemMessage.includes('[Active Response Style: "Caveman"]'),
    'Preset alone should keep clean preset label',
  );
  assert.ok(
    r2.injectSteps[0].systemMessage.systemMessage.includes('Response Style Scope (Strict — Chat Replies Only)'),
    'Preset alone should include strict chat-only scope block by default',
  );

  // 9. Custom style alone also includes chat-only scope fence
  fs.writeFileSync(
    statePath,
    JSON.stringify({
      activeStyleId: 'custom-terse',
      modifiers: {},
      customStyles: [{ id: 'custom-terse', name: 'Custom Terse', prompt: 'Be ultra brief.' }],
    }),
  );
  const r9 = await runHook({ hookEventName: 'PreInvocation', conversationId: 'conv-custom-scope', invocationNum: 1 });
  assert.equal(r9.injectSteps?.length, 1);
  assert.ok(
    r9.injectSteps[0].systemMessage.systemMessage.includes('Response Style Scope (Strict — Chat Replies Only)'),
    'Custom style alone should include strict chat-only scope block',
  );

  // 10. Language modifier scopes strictly to chat replies and protects files/external drafts
  fs.writeFileSync(
    statePath,
    JSON.stringify({
      activeStyleId: 'default',
      modifiers: { language: 'Simplified Chinese (简体中文)' },
      customStyles: [],
    }),
  );
  const r10 = await runHook({ hookEventName: 'PreInvocation', conversationId: 'conv-lang-scope', invocationNum: 1 });
  assert.equal(r10.injectSteps?.length, 1);
  assert.ok(
    r10.injectSteps[0].systemMessage.systemMessage.includes('Write your chat replies to the user in Simplified Chinese'),
    'Language modifier should scope to chat replies',
  );
  assert.ok(
    r10.injectSteps[0].systemMessage.systemMessage.includes('Response Style Scope (Strict — Chat Replies Only)'),
    'Language modifier should include strict chat-only scope block',
  );

  // 11. Explicitly disabling codeUntouched omits the chat-only scope block
  fs.writeFileSync(
    statePath,
    JSON.stringify({ activeStyleId: 'executive', modifiers: { codeUntouched: false }, customStyles: [] }),
  );
  const r11 = await runHook({ hookEventName: 'PreInvocation', conversationId: 'conv-scope-off', invocationNum: 1 });
  assert.equal(r11.injectSteps?.length, 1);
  assert.ok(
    !r11.injectSteps[0].systemMessage.systemMessage.includes('Response Style Scope (Strict — Chat Replies Only)'),
    'Disabling codeUntouched should omit the chat-only scope block',
  );

  const hookTmpFiles = fs.readdirSync(tmpStateDir).filter((f) => f.endsWith('.tmp'));
  assert.equal(hookTmpFiles.length, 0, `Hook left .tmp files: ${hookTmpFiles.join(', ')}`);

  console.log('HOOK TEST: PASSED (all 11 lifecycle, header & chat-only scope transitions)');
}

function testUiBundleAndReadme() {
  const html = fs.readFileSync(path.join(pluginRoot, 'ui', 'app.html'), 'utf8');
  assert.ok(html.includes('Confirm?'), 'Bug #2: two-click delete confirmation missing');
  assert.ok(html.includes('Escape'), 'Bug #3: Escape key modal dismissal missing');
  assert.ok(html.includes('execCommand'), 'Bug #5: clipboard execCommand fallback missing');
  assert.ok(html.includes('visibilitychange'), 'Bug #6: visibilitychange refresh missing');
  assert.ok(html.includes('inspector-prompt-code'), 'Bug #5: inspector pre element ID missing');
  assert.ok(html.includes('modifiers-tab-badge'), 'Bug #1: in-place topbar sync element missing');

  const readme = fs.readFileSync(path.join(pluginRoot, 'README.md'), 'utf8');
  assert.ok(readme.includes('Prompt Sources & Attribution'), 'README attribution section missing');
  assert.ok(readme.includes('smixs/awesome-claude-output-styles'), 'smixs source link missing');
  assert.ok(readme.includes('anthropics/claude-plugins-official'), 'Anthropic source link missing');
  assert.ok(readme.includes('JuliusBrussee/caveman'), 'Caveman source link missing');

  console.log('UI & README CONTRACT TEST: PASSED');
}

try {
  await testMcpServer();
  await testHook();
  testUiBundleAndReadme();
} finally {
  fs.rmSync(tmpStateDir, { recursive: true, force: true });
}
