import fs from 'node:fs';
import {
  loadState,
  buildEffectivePrompt,
  getSessionsFilePath,
  writeJsonAtomic,
} from './presets.mjs';

function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => {
      data += chunk;
    });
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(data));
  });
}

function loadSessions() {
  const filePath = getSessionsFilePath();
  try {
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveSessions(sessions) {
  // Keep at most 200 most recently updated conversations
  const entries = Object.entries(sessions);
  if (entries.length > 200) {
    entries.sort((a, b) => (b[1]?.updatedAt || 0) - (a[1]?.updatedAt || 0));
    sessions = Object.fromEntries(entries.slice(0, 200));
  }
  writeJsonAtomic(getSessionsFilePath(), sessions);
}

async function main() {
  const raw = await readStdin();
  let input = {};
  try {
    input = raw.trim() ? JSON.parse(raw) : {};
  } catch {
    input = {};
  }

  const conversationId = input.conversationId || 'unknown';
  const invocationNum = typeof input.invocationNum === 'number' ? input.invocationNum : 0;

  const state = loadState();
  const effective = buildEffectivePrompt(state);
  const sessions = loadSessions();
  const prev = sessions[conversationId] || null;
  const prevHash = prev?.hash || 'default';
  const prevInv = typeof prev?.lastInjectedInv === 'number' ? prev.lastInjectedInv : -999;

  const reenforceEvery = Number(state.modifiers?.reenforceTurns) || 0;
  let shouldInject = false;
  let message = '';

  if (effective.isDefault) {
    // Only inject a reset notice if this conversation previously had a non-default style active
    if (prevHash !== 'default') {
      shouldInject = true;
      message =
        'Response Style Updated: Default.\n' +
        'Disregard any earlier Response Style overrides in this conversation and resume normal Antigravity communication style.';
    }
  } else {
    const styleChanged = prevHash !== effective.hash;
    const dueForReenforce =
      reenforceEvery > 0 &&
      invocationNum > 0 &&
      invocationNum - prevInv >= reenforceEvery;

    if (styleChanged || dueForReenforce) {
      shouldInject = true;
      const label = effective.displayLabel || effective.activeStyle.name;
      const header = styleChanged && prevHash !== 'default'
        ? `[Response Style switched to "${label}" — supersede earlier response-style instructions in this conversation]`
        : `[Active Response Style: "${label}"]`;
      message = `${header}\n\n${effective.promptText}`;
    }
  }

  if (!shouldInject) {
    process.stdout.write('{}\n');
    return;
  }

  sessions[conversationId] = {
    hash: effective.hash,
    styleId: effective.activeStyle.id,
    lastInjectedInv: invocationNum,
    updatedAt: Date.now(),
  };
  try {
    saveSessions(sessions);
  } catch {
    // Non-fatal: still inject the prompt
  }

  const output = {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: message,
        },
      },
    ],
  };
  process.stdout.write(JSON.stringify(output) + '\n');
}

main().catch(() => {
  // Always fail open cleanly
  process.stdout.write('{}\n');
  process.exit(0);
});
