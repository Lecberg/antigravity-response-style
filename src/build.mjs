import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const syncLocal = process.argv.includes('--sync');
const installedRoot = path.join(
  process.env.USERPROFILE || process.env.HOME,
  '.gemini',
  'config',
  'plugins',
  'response-style',
);

fs.mkdirSync(path.join(repoRoot, 'scripts'), { recursive: true });
fs.mkdirSync(path.join(repoRoot, 'ui'), { recursive: true });

await esbuild.build({
  entryPoints: [path.join(__dirname, 'server.mjs')],
  bundle: true,
  minify: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: path.join(repoRoot, 'scripts', 'server.mjs'),
  banner: {
    js: `import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);`,
  },
});

await esbuild.build({
  entryPoints: [path.join(__dirname, 'hook.mjs')],
  bundle: true,
  minify: true,
  platform: 'node',
  target: 'node20',
  format: 'esm',
  outfile: path.join(repoRoot, 'scripts', 'hook.mjs'),
});

const uiBuild = await esbuild.build({
  entryPoints: [path.join(__dirname, 'ui.mjs')],
  bundle: true,
  platform: 'browser',
  target: 'es2022',
  format: 'iife',
  minify: true,
  write: false,
});

const uiJs = uiBuild.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

const css = `
:root {
  --bg-1: var(--color-background-primary, #111318);
  --bg-2: var(--color-background-secondary, #181b22);
  --bg-3: var(--color-background-tertiary, #222632);
  --bg-info: var(--color-background-info, rgba(59, 130, 246, 0.14));
  --fg-1: var(--color-text-primary, #eef0f4);
  --fg-2: var(--color-text-secondary, #a3aab8);
  --fg-3: var(--color-text-tertiary, #747c8c);
  --fg-info: var(--color-text-info, #60a5fa);
  --fg-danger: var(--color-text-danger, #f87171);
  --fg-success: var(--color-text-success, #34d399);
  --border-1: var(--color-border-primary, rgba(255, 255, 255, 0.09));
  --border-2: var(--color-border-secondary, rgba(255, 255, 255, 0.16));
  --accent: var(--color-ring-primary, #3b82f6);
  --font: var(--font-sans, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif);
  --radius: 12px;
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.14);
  --shadow-md: 0 8px 28px rgba(0, 0, 0, 0.28);
}

:root[data-theme="light"] {
  --bg-1: var(--color-background-primary, #f7f8fa);
  --bg-2: var(--color-background-secondary, #ffffff);
  --bg-3: var(--color-background-tertiary, #eef0f4);
  --bg-info: var(--color-background-info, rgba(37, 99, 235, 0.1));
  --fg-1: var(--color-text-primary, #14171f);
  --fg-2: var(--color-text-secondary, #525a6b);
  --fg-3: var(--color-text-tertiary, #7a8394);
  --fg-info: var(--color-text-info, #2563eb);
  --fg-danger: var(--color-text-danger, #dc2626);
  --fg-success: var(--color-text-success, #059669);
  --border-1: var(--color-border-primary, rgba(15, 23, 42, 0.09));
  --border-2: var(--color-border-secondary, rgba(15, 23, 42, 0.16));
  --shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
  --shadow-md: 0 10px 28px rgba(15, 23, 42, 0.12);
}

* { box-sizing: border-box; }
html, body {
  margin: 0;
  padding: 0;
  background: var(--bg-1);
  color: var(--fg-1);
  font-family: var(--font);
  font-size: 13px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
}

.shell {
  max-width: 960px;
  margin: 0 auto;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 240px;
  color: var(--fg-2);
  gap: 10px;
}
.spinner {
  width: 22px;
  height: 22px;
  border: 2px solid var(--border-2);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* Sticky top bar */
.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  background: var(--bg-1);
  border-bottom: 1px solid var(--border-1);
  padding: 14px 18px 0;
}
.topbar-main {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 12px;
}
.brand {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
h1 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 650;
  letter-spacing: -0.015em;
}
h2 {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.active-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  border: 1px solid var(--border-2);
  background: var(--bg-2);
  color: var(--fg-2);
}
.active-badge.is-active {
  background: var(--bg-info);
  border-color: var(--accent);
  color: var(--fg-info);
}
.pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}
.badge-sub {
  font-size: 10.5px;
  opacity: 0.85;
  padding-left: 4px;
  border-left: 1px solid currentColor;
}
.saving-text {
  font-size: 11.5px;
  color: var(--fg-3);
  opacity: 0;
  transition: opacity 0.15s ease;
}
.saving-text.visible { opacity: 1; }

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Primary tabs */
.main-tabs {
  display: flex;
  gap: 18px;
}
.main-tab {
  appearance: none;
  background: none;
  border: none;
  border-bottom: 2px solid transparent;
  padding: 6px 2px 10px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 550;
  color: var(--fg-2);
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: color 0.15s, border-color 0.15s;
}
.main-tab:hover { color: var(--fg-1); }
.main-tab.active {
  color: var(--fg-1);
  border-bottom-color: var(--accent);
}
.main-tab-badge {
  font-size: 10.5px;
  font-weight: 600;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bg-3);
  color: var(--fg-2);
}
.main-tab-badge.accent {
  background: var(--bg-info);
  color: var(--fg-info);
}

.content {
  flex: 1;
  padding: 16px 18px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Buttons */
.btn {
  appearance: none;
  border: 1px solid var(--border-2);
  background: var(--bg-2);
  color: var(--fg-1);
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12.5px;
  font-weight: 550;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, opacity 0.15s;
}
.btn:hover:not(:disabled) { background: var(--bg-3); }
.btn:disabled { opacity: 0.42; cursor: not-allowed; }
.btn-primary {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}
.btn-primary:hover:not(:disabled) { filter: brightness(1.08); background: var(--accent); }
.btn-ghost { background: transparent; border-color: transparent; color: var(--fg-2); }
.btn-ghost:hover:not(:disabled) { background: var(--bg-2); color: var(--fg-1); }
.btn-sm { padding: 5px 10px; font-size: 12px; }

/* Category filter pills */
.pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.filter-pill {
  appearance: none;
  border: 1px solid var(--border-1);
  background: transparent;
  color: var(--fg-2);
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.filter-pill:hover { background: var(--bg-2); color: var(--fg-1); }
.filter-pill.active {
  background: var(--bg-3);
  border-color: var(--border-2);
  color: var(--fg-1);
  font-weight: 600;
}
.pill-count { font-size: 10.5px; color: var(--fg-3); }

/* Preset Cards */
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(225px, 1fr));
  gap: 10px;
}

.card {
  background: var(--bg-2);
  border: 1px solid var(--border-1);
  border-radius: var(--radius);
  padding: 13px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  cursor: pointer;
  box-shadow: var(--shadow-sm);
  transition: transform 0.14s ease, border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
  outline: none;
}
.card:hover {
  border-color: var(--border-2);
  transform: translateY(-1px);
}
.card:focus-visible { box-shadow: 0 0 0 2px var(--accent); }
.card.selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.icon-chip {
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.icon-chip.sm { width: 28px; height: 28px; border-radius: 8px; }
.icon-chip svg { width: 17px; height: 17px; }
.icon-chip.sm svg { width: 15px; height: 15px; }

.tone-blue { background: rgba(59, 130, 246, 0.14); color: #60a5fa; }
.tone-amber { background: rgba(245, 158, 11, 0.14); color: #f59e0b; }
.tone-emerald { background: rgba(16, 185, 129, 0.14); color: #10b981; }
.tone-violet { background: rgba(139, 92, 246, 0.15); color: #a78bfa; }
.tone-pink { background: rgba(236, 72, 153, 0.14); color: #f472b6; }
:root[data-theme="light"] .tone-blue { color: #2563eb; }
:root[data-theme="light"] .tone-amber { color: #d97706; }
:root[data-theme="light"] .tone-emerald { color: #059669; }
:root[data-theme="light"] .tone-violet { color: #7c3aed; }
:root[data-theme="light"] .tone-pink { color: #db2777; }

.card-heading { min-width: 0; flex: 1; }
.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.card-title {
  font-weight: 620;
  font-size: 13.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.active-check {
  font-size: 10px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bg-info);
  color: var(--fg-info);
  flex-shrink: 0;
}
.card-vibe {
  font-size: 11px;
  color: var(--fg-3);
  margin-top: 1px;
}
.card-desc {
  margin: 0;
  font-size: 12px;
  color: var(--fg-2);
  flex: 1;
}
.card-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 7px;
  border-top: 1px solid var(--border-1);
}
.card-foot-right { display: flex; gap: 10px; align-items: center; }
.card-link {
  appearance: none;
  background: none;
  border: none;
  padding: 0;
  font-size: 11.5px;
  font-weight: 550;
  font-family: inherit;
  color: var(--fg-info);
  cursor: pointer;
}
.card-link:hover { text-decoration: underline; }
.card-link.danger { color: var(--fg-danger); }
.card-link.confirm {
  background: rgba(239, 68, 68, 0.14);
  border: 1px solid var(--fg-danger);
  border-radius: 6px;
  padding: 1px 6px;
  font-weight: 650;
  text-decoration: none;
}
.card-link.confirm:hover {
  background: rgba(239, 68, 68, 0.24);
  text-decoration: none;
}
.card-tag { font-size: 11px; color: var(--fg-3); }

/* Panels */
.panel {
  background: var(--bg-2);
  border: 1px solid var(--border-1);
  border-radius: var(--radius);
  padding: 15px;
  display: flex;
  flex-direction: column;
  gap: 13px;
  box-shadow: var(--shadow-sm);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.panel-title-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
}
.meta-text { font-size: 11.5px; color: var(--fg-3); }
.status-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--fg-success);
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.12);
}

/* Before / After Comparison */
.compare-prompt {
  font-size: 12px;
  color: var(--fg-2);
  background: var(--bg-1);
  border: 1px solid var(--border-1);
  border-radius: 8px;
  padding: 8px 11px;
}
.compare-q-label {
  font-weight: 600;
  color: var(--fg-1);
}
.compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
}
.compare-col, .compare-single {
  background: var(--bg-1);
  border: 1px solid var(--border-1);
  border-radius: 10px;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.compare-col.after {
  border-color: var(--accent);
}
.compare-col-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.compare-label {
  font-size: 11px;
  font-weight: 650;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--fg-2);
}
.word-pill {
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--bg-3);
  color: var(--fg-2);
}
.word-pill.accent {
  background: var(--bg-info);
  color: var(--fg-info);
}
.compare-body {
  font-size: 12.2px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
  color: var(--fg-1);
}
.compare-body.muted { color: var(--fg-2); }

.prompt-details summary {
  cursor: pointer;
  font-size: 12px;
  font-weight: 550;
  color: var(--fg-2);
  user-select: none;
}
.prompt-details summary:hover { color: var(--fg-1); }
.prompt-code {
  margin: 8px 0 0;
  background: var(--bg-1);
  border: 1px solid var(--border-1);
  border-radius: 8px;
  padding: 10px 12px;
  max-height: 240px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.8px;
  line-height: 1.5;
  color: var(--fg-1);
}
.prompt-code.tall { max-height: 320px; }
.muted-note { margin: 0; color: var(--fg-2); font-size: 12px; }

/* Sliding Toggle Switches */
.switch-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.switch-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-1);
  border: 1px solid var(--border-1);
  cursor: pointer;
  transition: border-color 0.15s;
}
.switch-row:hover { border-color: var(--border-2); }
.switch-row.compact { padding: 8px 10px; }
.switch-copy { flex: 1; min-width: 0; }
.switch-title { font-size: 12.8px; font-weight: 580; color: var(--fg-1); }
.switch-desc { font-size: 11.5px; color: var(--fg-3); margin-top: 2px; }

.switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
}
.switch input {
  position: absolute;
  opacity: 0;
  width: 0;
  height: 0;
}
.switch-track {
  width: 38px;
  height: 22px;
  border-radius: 999px;
  background: var(--bg-3);
  border: 1px solid var(--border-2);
  padding: 2px;
  display: inline-flex;
  align-items: center;
  transition: background 0.18s ease, border-color 0.18s ease;
}
.switch-thumb {
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--fg-2);
  transition: transform 0.18s ease, background 0.18s ease;
}
.switch input:checked + .switch-track {
  background: var(--accent);
  border-color: var(--accent);
}
.switch input:checked + .switch-track .switch-thumb {
  transform: translateX(16px);
  background: #ffffff;
}
.switch input:focus-visible + .switch-track {
  box-shadow: 0 0 0 2px var(--bg-1), 0 0 0 4px var(--accent);
}

/* Language chips & Segmented Control */
.control-block { display: flex; flex-direction: column; gap: 10px; }
.divider { height: 1px; background: var(--border-1); }

.chip-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.choice-chip {
  appearance: none;
  border: 1px solid var(--border-1);
  background: var(--bg-1);
  color: var(--fg-2);
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.choice-chip:hover { border-color: var(--border-2); color: var(--fg-1); }
.choice-chip.active {
  background: var(--bg-info);
  border-color: var(--accent);
  color: var(--fg-info);
  font-weight: 600;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  background: var(--bg-1);
  border: 1px solid var(--border-1);
  border-radius: 10px;
  padding: 3px;
  gap: 3px;
}
.seg-btn {
  appearance: none;
  border: 1px solid transparent;
  background: transparent;
  color: var(--fg-2);
  padding: 6px 8px;
  border-radius: 7px;
  font-size: 12px;
  font-weight: 500;
  font-family: inherit;
  cursor: pointer;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.seg-btn:hover { color: var(--fg-1); }
.seg-btn.active {
  background: var(--bg-2);
  border-color: var(--border-2);
  color: var(--fg-1);
  font-weight: 600;
  box-shadow: var(--shadow-sm);
}

/* Fields */
.field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.field-title { font-size: 12.8px; font-weight: 600; color: var(--fg-1); }
input[type="text"], textarea {
  width: 100%;
  background: var(--bg-1);
  color: var(--fg-1);
  border: 1px solid var(--border-2);
  border-radius: 8px;
  padding: 8px 10px;
  font-family: inherit;
  font-size: 12.5px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
input[type="text"]:focus, textarea:focus {
  border-color: var(--accent);
  box-shadow: 0 0 0 1px var(--accent);
}
textarea { resize: vertical; }

/* Compact Footer */
.footer {
  margin-top: auto;
  padding: 10px 18px 14px;
  border-top: 1px solid var(--border-1);
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.footer-status { font-size: 11.5px; color: var(--fg-3); }
.footer-btn {
  appearance: none;
  background: transparent;
  border: 1px solid var(--border-1);
  color: var(--fg-2);
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 11.5px;
  font-weight: 550;
  font-family: inherit;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  transition: background 0.15s, color 0.15s, border-color 0.15s;
}
.footer-btn:hover { background: var(--bg-2); color: var(--fg-1); border-color: var(--border-2); }
.footer-icon { display: inline-flex; width: 14px; height: 14px; }
.footer-icon svg { width: 14px; height: 14px; }

/* Modals */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.52);
  backdrop-filter: blur(2px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 50;
}
.modal {
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow: auto;
  background: var(--bg-2);
  border: 1px solid var(--border-2);
  border-radius: 14px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: var(--shadow-md);
}
.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
.modal-form { display: flex; flex-direction: column; gap: 12px; }
.modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 4px;
}
.inspector-meta {
  font-size: 11.5px;
  color: var(--fg-3);
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
.inspector-meta code {
  font-size: 11px;
  color: var(--fg-2);
  background: var(--bg-1);
  padding: 2px 6px;
  border-radius: 5px;
  border: 1px solid var(--border-1);
  word-break: break-all;
}

.toast {
  position: fixed;
  bottom: 16px;
  right: 16px;
  background: var(--bg-3);
  color: var(--fg-1);
  border: 1px solid var(--border-2);
  border-radius: 9px;
  padding: 8px 13px;
  font-size: 12.2px;
  font-weight: 550;
  box-shadow: var(--shadow-md);
  opacity: 0;
  transform: translateY(8px);
  pointer-events: none;
  transition: opacity 0.18s ease, transform 0.18s ease;
  z-index: 60;
}
.toast.show { opacity: 1; transform: translateY(0); }
.toast.error { border-color: var(--fg-danger); color: var(--fg-danger); }

@media (max-width: 440px) {
  .segmented { grid-template-columns: 1fr; }
}
`;

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Response Style</title>
  <style>${css}</style>
</head>
<body>
  <div id="app"></div>
  <script>${uiJs}</script>
</body>
</html>
`;

fs.writeFileSync(path.join(repoRoot, 'ui', 'app.html'), html, 'utf8');
console.log('Built plugin artifacts into:', repoRoot);
console.log('  scripts/server.mjs:', fs.statSync(path.join(repoRoot, 'scripts', 'server.mjs')).size, 'bytes');
console.log('  scripts/hook.mjs:  ', fs.statSync(path.join(repoRoot, 'scripts', 'hook.mjs')).size, 'bytes');
console.log('  ui/app.html:       ', fs.statSync(path.join(repoRoot, 'ui', 'app.html')).size, 'bytes');

if (syncLocal) {
  for (const rel of [
    'plugin.json',
    'mcp_config.json',
    'hooks.json',
    'README.md',
    'LICENSE',
    'THIRD_PARTY_NOTICES.md',
    'assets/logo.svg',
    'skills/response-style/SKILL.md',
    'scripts/server.mjs',
    'scripts/hook.mjs',
    'ui/app.html',
  ]) {
    const src = path.join(repoRoot, rel);
    const dst = path.join(installedRoot, rel);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
  console.log('Synced built plugin to:', installedRoot);
}
