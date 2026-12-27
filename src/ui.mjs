import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: 'Response Style', version: '1.1.0' }, {});

const SAMPLE_QUESTION = 'Why is my React list re-rendering on every keystroke?';
const DEFAULT_SAMPLE =
  'Great question! The reason your React list component is re-rendering on every keystroke is likely because you are creating a new inline object literal for its props during each render cycle. Because React compares props by reference identity rather than deep equality, passing a fresh object reference makes memoized children think the prop changed. You may want to consider wrapping that object in useMemo to stabilize the reference. Let me know if you would like an example!';

const ICONS = {
  sliders: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><line x1="3" y1="5" x2="17" y2="5"/><circle cx="7" cy="5" r="2" fill="currentColor"/><line x1="3" y1="10" x2="17" y2="10"/><circle cx="13" cy="10" r="2" fill="currentColor"/><line x1="3" y1="15" x2="17" y2="15"/><circle cx="9" cy="15" r="2" fill="currentColor"/></svg>`,
  target: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3.5"/><circle cx="10" cy="10" r="1" fill="currentColor"/></svg>`,
  checklist: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 5.5l1.5 1.5 2.5-2.5"/><line x1="10" y1="5.5" x2="16.5" y2="5.5"/><path d="M3.5 10.5l1.5 1.5 2.5-2.5"/><line x1="10" y1="10.5" x2="16.5" y2="10.5"/><line x1="4" y1="15.5" x2="16.5" y2="15.5"/></svg>`,
  bolt: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2.5L4.5 11h5l-1 6.5L15.5 9h-5l.5-6.5z"/></svg>`,
  pyramid: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3L3 16h14L10 3z"/><line x1="6.5" y1="10" x2="13.5" y2="10"/><line x1="4.8" y1="13" x2="15.2" y2="13"/></svg>`,
  star: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2.8l2.1 4.5 4.9.6-3.6 3.4.9 4.9L10 13.8l-4.3 2.4.9-4.9L3 7.9l4.9-.6L10 2.8z"/></svg>`,
  bulb: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 14.5h5M8 17h4M6.5 11.5C5.3 10.5 4.8 9.2 4.8 7.8a5.2 5.2 0 1110.4 0c0 1.4-.5 2.7-1.7 3.7-.6.5-1 1.2-1 2h-5c0-.8-.4-1.5-1-2z"/></svg>`,
  book: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4.5h5a2.5 2.5 0 012 1v10.5a2 2 0 00-2-1H3V4.5zM17 4.5h-5a2.5 2.5 0 00-2 1v10.5a2 2 0 012-1h5V4.5z"/></svg>`,
  pen: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M13.5 3.5l3 3-9.5 9.5H4v-3l9.5-9.5z"/></svg>`,
  code: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M7 6L3 10l4 4M13 6l4 4-4 4M11.5 4.5l-3 11"/></svg>`,
};

const LANGUAGES = [
  ['auto', 'Auto'],
  ['English', 'English'],
  ['Simplified Chinese (简体中文)', '简体中文'],
  ['Traditional Chinese (繁體中文)', '繁體中文'],
  ['Japanese (日本語)', '日本語'],
  ['Korean (한국어)', '한국어'],
  ['Spanish (Español)', 'Español'],
  ['French (Français)', 'Français'],
  ['German (Deutsch)', 'Deutsch'],
];

let state = null;
let mainTab = 'styles'; // 'styles' | 'modifiers'
let selectedCategory = 'All';
let previewStyleId = null;
let editorState = null; // { mode: 'create'|'edit', id?, name, description, prompt }
let inspectorOpen = false;
let confirmDeleteId = null;
let confirmDeleteTimer = null;
let saving = false;
let toastTimer = null;
let extraNotesTimer = null;
let pendingExtraNotes = null;
let globalListenersAttached = false;

function applyHostTheme(ctx) {
  if (!ctx) return;
  if (ctx.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx.styles?.variables) {
    applyHostStyleVariables(ctx.styles.variables);
  }
}

function showToast(msg, isError = false) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg;
  el.className = 'toast show' + (isError ? ' error' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
  }, 2400);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wordCount(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function countActiveModifiers(mods = {}) {
  let n = 0;
  if (mods.noPreamble) n++;
  if (mods.preferBullets) n++;
  if (mods.language && mods.language !== 'auto') n++;
  if (Number(mods.reenforceTurns) > 0) n++;
  if (mods.extraNotes && mods.extraNotes.trim()) n++;
  return n;
}

function getIcon(name) {
  return ICONS[name] || ICONS.pen;
}

function getCategoryTone(cat) {
  switch (cat) {
    case 'Terse':
      return 'tone-amber';
    case 'Business':
      return 'tone-emerald';
    case 'Understand':
      return 'tone-violet';
    case 'Custom':
      return 'tone-pink';
    default:
      return 'tone-blue';
  }
}

function getStructured(result) {
  return result?.structuredContent || null;
}

async function callTool(name, args = {}, opts = {}) {
  const { skipRender = false, silent = false } = opts;
  if (!silent) {
    saving = true;
    updateSavingIndicator();
  }
  try {
    const res = await app.callServerTool({ name, arguments: args });
    const data = getStructured(res);
    if (data) {
      state = data;
      if (skipRender) {
        syncTopbarState();
      } else {
        render();
      }
    }
    if (res?.isError && !silent) {
      showToast(res?.content?.[0]?.text || 'Action failed', true);
    }
    return res;
  } catch (err) {
    if (!silent) {
      showToast(err?.message || 'Failed to communicate with server', true);
    }
    return null;
  } finally {
    if (!silent) {
      saving = false;
      updateSavingIndicator();
    }
  }
}

function updateSavingIndicator() {
  const el = document.getElementById('saving-indicator');
  if (el) el.classList.toggle('visible', saving);
}

function syncTopbarState() {
  if (!state) return;
  const styles = state.styles || [];
  const active = styles.find((s) => s.id === state.activeStyleId) || styles[0];
  const modCount = countActiveModifiers(state.modifiers || {});
  const badgeEl = document.getElementById('active-badge');
  if (badgeEl) {
    badgeEl.className = `active-badge ${state.isDefault ? 'is-default' : 'is-active'}`;
    badgeEl.innerHTML = `<span class="pulse-dot"></span>${escapeHtml(active?.name || 'Default')}${modCount > 0 ? `<span class="badge-sub">+${modCount}</span>` : ''}`;
  }
  const resetBtn = document.getElementById('btn-reset');
  if (resetBtn) {
    resetBtn.disabled = Boolean(state.isDefault);
  }
  const modTabBadge = document.getElementById('modifiers-tab-badge');
  if (modTabBadge) {
    if (modCount > 0) {
      modTabBadge.textContent = String(modCount);
      modTabBadge.style.display = '';
    } else {
      modTabBadge.textContent = '';
      modTabBadge.style.display = 'none';
    }
  }
}

function clearConfirmDelete(shouldRender = false) {
  clearTimeout(confirmDeleteTimer);
  confirmDeleteTimer = null;
  if (confirmDeleteId !== null) {
    confirmDeleteId = null;
    if (shouldRender) render();
  }
}

function armConfirmDelete(id) {
  clearTimeout(confirmDeleteTimer);
  confirmDeleteId = id;
  render();
  confirmDeleteTimer = setTimeout(() => {
    confirmDeleteId = null;
    render();
  }, 4000);
}

function flushPendingExtraNotes(skipRender = true) {
  if (extraNotesTimer !== null && pendingExtraNotes !== null) {
    clearTimeout(extraNotesTimer);
    extraNotesTimer = null;
    const val = pendingExtraNotes;
    pendingExtraNotes = null;
    return updateModifiers({ extraNotes: val }, 'Extra instructions saved', { skipRender });
  }
  return Promise.resolve();
}

async function copyTextWithFallback(text, preEl) {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      showToast('Copied live prompt');
      return;
    }
  } catch {
    // Fall through to execCommand fallback
  }

  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    if (ok) {
      showToast('Copied live prompt');
      return;
    }
  } catch {
    // Fall through to text selection fallback
  }

  if (preEl && window.getSelection) {
    try {
      const range = document.createRange();
      range.selectNodeContents(preEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      showToast('Selected prompt — press Ctrl+C (Cmd+C) to copy');
      return;
    } catch {
      // Ignore selection error
    }
  }
  showToast('Copy blocked in this frame', true);
}

async function refreshFromServer() {
  if (saving || editorState || document.activeElement?.id === 'mod-extra-notes') {
    return;
  }
  const prevUpdatedAt = state?.updatedAt;
  const res = await callTool('get_response_style', {}, { skipRender: true, silent: true });
  const data = getStructured(res);
  if (data && data.updatedAt !== prevUpdatedAt) {
    state = data;
    if (!stylesContains(data.styles, previewStyleId)) {
      previewStyleId = data.activeStyleId;
    }
    render();
  }
}

function stylesContains(styles, id) {
  return Array.isArray(styles) && Boolean(id) && styles.some((s) => s.id === id);
}

async function selectStyle(styleId) {
  if (!state) return;
  clearConfirmDelete(false);
  const previous = state.activeStyleId;
  state = { ...state, activeStyleId: styleId };
  render();
  const res = await callTool('set_response_style', { styleId });
  if (res && !res.isError) {
    const found = state.styles.find((s) => s.id === styleId);
    showToast(`Active: ${found ? found.name : styleId} — applies next turn`);
  } else {
    state = { ...state, activeStyleId: previous };
    render();
  }
}

async function updateModifiers(patch, toastMsg = 'Preferences saved', opts = {}) {
  if (!state) return;
  const { skipRender = false } = opts;
  state = { ...state, modifiers: { ...state.modifiers, ...patch } };
  if (skipRender) {
    syncTopbarState();
  } else {
    render();
  }
  const res = await callTool('set_response_style', { modifiers: patch }, { skipRender });
  if (res && !res.isError && toastMsg) {
    showToast(toastMsg);
  }
}

async function resetAllToDefault() {
  clearTimeout(extraNotesTimer);
  extraNotesTimer = null;
  pendingExtraNotes = null;
  clearConfirmDelete(false);
  const res = await callTool('set_response_style', {
    styleId: 'default',
    modifiers: {
      noPreamble: false,
      preferBullets: false,
      codeUntouched: true,
      reenforceTurns: 0,
      language: 'auto',
      extraNotes: '',
    },
  });
  if (res && !res.isError) {
    previewStyleId = 'default';
    showToast('Reset to Default style');
  }
}

function openCreateEditor(seed = null) {
  editorState = {
    mode: seed && seed.isCustom ? 'edit' : 'create',
    id: seed && seed.isCustom ? seed.id : '',
    name: seed ? (seed.isCustom ? seed.name : `${seed.name} (Custom)`) : '',
    description: seed ? seed.description : '',
    prompt: seed ? seed.prompt : '',
  };
  render();
  setTimeout(() => document.getElementById('ed-name')?.focus(), 20);
}

function closeEditor() {
  editorState = null;
  render();
}

async function submitEditor(e) {
  e.preventDefault();
  const name = document.getElementById('ed-name')?.value?.trim() || '';
  const description = document.getElementById('ed-desc')?.value?.trim() || '';
  const prompt = document.getElementById('ed-prompt')?.value?.trim() || '';
  const activate = document.getElementById('ed-activate')?.checked ?? true;

  if (!name || !prompt) {
    showToast('Name and style prompt are required.', true);
    return;
  }

  const args = { name, description, prompt, activate };
  if (editorState?.mode === 'edit' && editorState.id) {
    args.id = editorState.id;
  }

  const res = await callTool('save_custom_style', args);
  if (res && !res.isError) {
    editorState = null;
    mainTab = 'styles';
    render();
    showToast(`Saved "${name}"`);
  }
}

async function deleteCustom(id, name) {
  clearConfirmDelete(false);
  const res = await callTool('delete_custom_style', { id });
  if (res && !res.isError) {
    if (previewStyleId === id) previewStyleId = 'default';
    showToast(`Deleted "${name}"`);
  }
}

function renderStylesTab(styles, active, previewStyle) {
  const categories = ['All', 'Standard', 'Terse', 'Business', 'Understand', 'Custom'];
  const filteredStyles =
    selectedCategory === 'All'
      ? styles
      : styles.filter((s) => (s.category || 'Custom') === selectedCategory);

  const defaultWords = wordCount(DEFAULT_SAMPLE);
  const previewWords = previewStyle?.example ? wordCount(previewStyle.example) : 0;
  const showCompare = previewStyle && previewStyle.id !== 'default' && previewStyle.example;

  return `
    <div class="filter-bar">
      <div class="pill-row" role="tablist" aria-label="Style categories">
        ${categories
          .map((cat) => {
            const count =
              cat === 'All'
                ? styles.length
                : styles.filter((s) => (s.category || 'Custom') === cat).length;
            if (cat === 'Custom' && count === 0) return '';
            return `
              <button
                type="button"
                class="filter-pill ${selectedCategory === cat ? 'active' : ''}"
                data-category="${escapeHtml(cat)}"
              >
                ${escapeHtml(cat)} <span class="pill-count">${count}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>

    <section class="grid" aria-label="Response style presets">
      ${filteredStyles
        .map((s) => {
          const isSelected = s.id === state.activeStyleId;
          const tone = getCategoryTone(s.category);
          return `
            <div class="card ${isSelected ? 'selected' : ''}" data-select-style="${escapeHtml(s.id)}" role="button" tabindex="0" aria-pressed="${isSelected}">
              <div class="card-head">
                <div class="icon-chip ${tone}">${getIcon(s.icon)}</div>
                <div class="card-heading">
                  <div class="card-title-row">
                    <span class="card-title">${escapeHtml(s.name)}</span>
                    ${isSelected ? `<span class="active-check" aria-label="Active">Active</span>` : ''}
                  </div>
                  <div class="card-vibe">${escapeHtml(s.vibe || s.badge || s.category)}</div>
                </div>
              </div>
              <p class="card-desc">${escapeHtml(s.description)}</p>
              <div class="card-foot">
                <button type="button" class="card-link" data-preview-style="${escapeHtml(s.id)}">
                  ${previewStyle?.id === s.id ? 'Previewing' : 'Preview'}
                </button>
                <div class="card-foot-right">
                  ${
                    s.isCustom
                      ? `<button type="button" class="card-link" data-edit-style="${escapeHtml(s.id)}">Edit</button>
                         <button type="button" class="card-link danger ${confirmDeleteId === s.id ? 'confirm' : ''}" data-delete-style="${escapeHtml(s.id)}">${confirmDeleteId === s.id ? 'Confirm?' : 'Delete'}</button>`
                      : s.id !== 'default'
                        ? `<button type="button" class="card-link" data-clone-style="${escapeHtml(s.id)}">Clone</button>`
                        : `<span class="card-tag">0 tokens</span>`
                  }
                </div>
              </div>
            </div>
          `;
        })
        .join('')}
    </section>

    ${
      previewStyle
        ? `
      <section class="panel preview-panel">
        <div class="panel-head">
          <div class="panel-title-wrap">
            <div class="icon-chip sm ${getCategoryTone(previewStyle.category)}">${getIcon(previewStyle.icon)}</div>
            <div>
              <h2>${escapeHtml(previewStyle.name)}</h2>
              <div class="meta-text">${escapeHtml(previewStyle.source)}</div>
            </div>
          </div>
          ${
            previewStyle.id !== state.activeStyleId
              ? `<button type="button" class="btn btn-primary btn-sm" data-apply-preview="${escapeHtml(previewStyle.id)}">Apply Style</button>`
              : `<span class="status-tag">Currently active</span>`
          }
        </div>

        ${
          showCompare
            ? `
          <div class="compare-prompt">
            <span class="compare-q-label">Sample prompt:</span> "${escapeHtml(SAMPLE_QUESTION)}"
          </div>
          <div class="compare-grid">
            <div class="compare-col">
              <div class="compare-col-head">
                <span class="compare-label">Before · Default</span>
                <span class="word-pill">${defaultWords} words</span>
              </div>
              <div class="compare-body muted">${escapeHtml(DEFAULT_SAMPLE)}</div>
            </div>
            <div class="compare-col after">
              <div class="compare-col-head">
                <span class="compare-label">After · ${escapeHtml(previewStyle.name)}</span>
                <span class="word-pill accent">${previewWords} words</span>
              </div>
              <div class="compare-body">${escapeHtml(previewStyle.example)}</div>
            </div>
          </div>
        `
            : previewStyle.id === 'default'
              ? `<div class="compare-single">
                   <div class="compare-col-head">
                     <span class="compare-label">Default behavior</span>
                     <span class="word-pill">No override</span>
                   </div>
                   <p class="muted-note">Antigravity replies with its normal balanced style. The PreInvocation hook adds 0 tokens.</p>
                 </div>`
              : `<div class="compare-single">
                   <div class="compare-col-head">
                     <span class="compare-label">Custom prompt</span>
                   </div>
                   <pre class="prompt-code">${escapeHtml(previewStyle.prompt)}</pre>
                 </div>`
        }

        ${
          previewStyle.prompt && !previewStyle.isCustom
            ? `<details class="prompt-details">
                 <summary>View preset prompt instructions</summary>
                 <pre class="prompt-code">${escapeHtml(previewStyle.prompt)}</pre>
               </details>`
            : ''
        }
      </section>
    `
        : ''
    }
  `;
}

function renderModifiersTab(mods) {
  const reenforce = Number(mods.reenforceTurns || 0);
  const lang = mods.language || 'auto';

  return `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2>Response Modifiers</h2>
          <div class="meta-text">Layer these toggles on top of any preset (including Default).</div>
        </div>
      </div>

      <div class="switch-list">
        <label class="switch-row">
          <div class="switch-copy">
            <div class="switch-title">No preamble or closing filler</div>
            <div class="switch-desc">Skip intros, pleasantries, and "Let me know if you need anything else".</div>
          </div>
          <span class="switch">
            <input type="checkbox" id="mod-no-preamble" ${mods.noPreamble ? 'checked' : ''} />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </span>
        </label>

        <label class="switch-row">
          <div class="switch-copy">
            <div class="switch-title">Prefer bullets &amp; tables</div>
            <div class="switch-desc">Favor structured lists and compact tables over long paragraphs.</div>
          </div>
          <span class="switch">
            <input type="checkbox" id="mod-prefer-bullets" ${mods.preferBullets ? 'checked' : ''} />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </span>
        </label>

        <label class="switch-row">
          <div class="switch-copy">
            <div class="switch-title">Chat replies only (protect files, docs &amp; drafts)</div>
            <div class="switch-desc">Keep style out of edited files, docs, emails, PRs, external tools, and exact code/commands.</div>
          </div>
          <span class="switch">
            <input type="checkbox" id="mod-code-untouched" ${mods.codeUntouched !== false ? 'checked' : ''} />
            <span class="switch-track"><span class="switch-thumb"></span></span>
          </span>
        </label>
      </div>
    </section>

    <section class="panel">
      <div class="control-block">
        <div class="control-label-row">
          <div>
            <h2>Reply Language</h2>
            <div class="meta-text">Applies to chat replies only — edited files, docs, and external drafts keep their own language.</div>
          </div>
        </div>
        <div class="chip-grid" role="radiogroup" aria-label="Reply language">
          ${LANGUAGES.map(
            ([val, label]) => `
              <button
                type="button"
                class="choice-chip ${lang === val ? 'active' : ''}"
                data-lang="${escapeHtml(val)}"
                aria-pressed="${lang === val}"
              >
                ${escapeHtml(label)}
              </button>
            `,
          ).join('')}
        </div>
      </div>

      <div class="divider"></div>

      <div class="control-block">
        <div class="control-label-row">
          <div>
            <h2>Long-Chat Reinforcement</h2>
            <div class="meta-text">Re-remind the model periodically in very long threads so the style stays strong.</div>
          </div>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Long-chat reinforcement">
          ${[
            [0, 'Off (once per change)'],
            [10, 'Every 10 turns'],
            [20, 'Every 20 turns'],
          ]
            .map(
              ([val, label]) => `
                <button
                  type="button"
                  class="seg-btn ${reenforce === val ? 'active' : ''}"
                  data-reenforce="${val}"
                  aria-pressed="${reenforce === val}"
                >
                  ${escapeHtml(label)}
                </button>
              `,
            )
            .join('')}
        </div>
      </div>

      <div class="divider"></div>

      <label class="field">
        <span class="field-title">Extra personal instructions</span>
        <span class="meta-text">Saved automatically as you type.</span>
        <textarea
          id="mod-extra-notes"
          rows="3"
          placeholder="e.g., Always start with a 1-line TL;DR, or avoid emojis."
        >${escapeHtml(mods.extraNotes || '')}</textarea>
      </label>
    </section>
  `;
}

function render() {
  const root = document.getElementById('app');
  if (!root) return;

  if (!state) {
    root.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <p>Loading Response Styles…</p>
      </div>
    `;
    return;
  }

  const styles = state.styles || [];
  const active = styles.find((s) => s.id === state.activeStyleId) || styles[0];
  const mods = state.modifiers || {};
  const modCount = countActiveModifiers(mods);
  const previewStyle = previewStyleId
    ? styles.find((s) => s.id === previewStyleId) || active
    : active;

  root.innerHTML = `
    <div class="shell">
      <header class="topbar">
        <div class="topbar-main">
          <div class="brand">
            <h1>Response Style</h1>
            <span id="active-badge" class="active-badge ${state.isDefault ? 'is-default' : 'is-active'}">
              <span class="pulse-dot"></span>
              ${escapeHtml(active?.name || 'Default')}
              ${modCount > 0 ? `<span class="badge-sub">+${modCount}</span>` : ''}
            </span>
            <span id="saving-indicator" class="saving-text ${saving ? 'visible' : ''}">Saving…</span>
          </div>
          <div class="topbar-actions">
            <button class="btn btn-secondary btn-sm" id="btn-new-custom" type="button">+ New Style</button>
            <button class="btn btn-ghost btn-sm" id="btn-reset" type="button" ${state.isDefault ? 'disabled' : ''}>Reset</button>
          </div>
        </div>

        <nav class="main-tabs" role="tablist" aria-label="Sections">
          <button type="button" role="tab" aria-selected="${mainTab === 'styles'}" class="main-tab ${mainTab === 'styles' ? 'active' : ''}" data-main-tab="styles">
            Styles
            <span class="main-tab-badge">${styles.length}</span>
          </button>
          <button type="button" role="tab" aria-selected="${mainTab === 'modifiers'}" class="main-tab ${mainTab === 'modifiers' ? 'active' : ''}" data-main-tab="modifiers">
            Modifiers
            <span id="modifiers-tab-badge" class="main-tab-badge accent" style="${modCount > 0 ? '' : 'display:none'}">${modCount > 0 ? modCount : ''}</span>
          </button>
        </nav>
      </header>

      <main class="content">
        ${mainTab === 'styles' ? renderStylesTab(styles, active, previewStyle) : renderModifiersTab(mods)}
      </main>

      <footer class="footer">
        <span class="footer-status">Applies automatically on your next message</span>
        <button type="button" class="footer-btn" id="btn-open-inspector">
          <span class="footer-icon">${ICONS.code}</span>
          Inspect prompt
        </button>
      </footer>
    </div>

    ${
      inspectorOpen
        ? `
      <div class="modal-backdrop" id="inspector-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="inspector-title">
          <div class="modal-header">
            <div>
              <h2 id="inspector-title">Live Hook Payload</h2>
              <div class="meta-text">${state.isDefault ? 'Default mode — 0 tokens injected' : `${state.effectivePrompt.length} chars injected once per change`}</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-close-inspector">Close</button>
          </div>
          ${
            state.isDefault
              ? `<p class="muted-note">Active style is <strong>Default</strong> with no modifiers. The PreInvocation hook returns <code>{}</code>.</p>`
              : `<pre id="inspector-prompt-code" class="prompt-code tall">${escapeHtml(state.effectivePrompt)}</pre>`
          }
          <div class="inspector-meta">
            <span>State file:</span>
            <code>${escapeHtml(state.stateFile || '')}</code>
          </div>
          <div class="modal-actions">
            ${!state.isDefault ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-copy-prompt">Copy Prompt</button>` : ''}
            <button type="button" class="btn btn-primary btn-sm" id="btn-done-inspector">Done</button>
          </div>
        </div>
      </div>
    `
        : ''
    }

    ${
      editorState
        ? `
      <div class="modal-backdrop" id="modal-backdrop">
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div class="modal-header">
            <h2 id="modal-title">${editorState.mode === 'edit' ? 'Edit Custom Style' : 'New Custom Style'}</h2>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-close-modal">Close</button>
          </div>
          <form id="custom-style-form" class="modal-form">
            <label class="field">
              <span class="field-title">Style name</span>
              <input id="ed-name" type="text" maxlength="60" required placeholder="e.g., Formal Architect" value="${escapeHtml(editorState.name)}" />
            </label>
            <label class="field">
              <span class="field-title">Short description</span>
              <input id="ed-desc" type="text" maxlength="200" placeholder="One-line summary shown on the card" value="${escapeHtml(editorState.description)}" />
            </label>
            <label class="field">
              <span class="field-title">System prompt instructions</span>
              <textarea id="ed-prompt" rows="8" required placeholder="Describe how Antigravity should structure and phrase responses...">${escapeHtml(editorState.prompt)}</textarea>
            </label>
            <label class="switch-row compact">
              <span class="switch-title">Activate immediately after saving</span>
              <span class="switch">
                <input type="checkbox" id="ed-activate" checked />
                <span class="switch-track"><span class="switch-thumb"></span></span>
              </span>
            </label>
            <div class="modal-actions">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-cancel-modal">Cancel</button>
              <button type="submit" class="btn btn-primary btn-sm">Save Style</button>
            </div>
          </form>
        </div>
      </div>
    `
        : ''
    }

    <div id="toast" class="toast" role="status" aria-live="polite"></div>
  `;

  wireEvents();
}

function wireEvents() {
  document.getElementById('btn-new-custom')?.addEventListener('click', () => openCreateEditor(null));
  document.getElementById('btn-reset')?.addEventListener('click', () => resetAllToDefault());

  document.querySelectorAll('[data-main-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      flushPendingExtraNotes(true);
      clearConfirmDelete(false);
      mainTab = btn.getAttribute('data-main-tab') || 'styles';
      render();
    });
  });

  document.querySelectorAll('[data-category]').forEach((btn) => {
    btn.addEventListener('click', () => {
      clearConfirmDelete(false);
      selectedCategory = btn.getAttribute('data-category') || 'All';
      render();
    });
  });

  document.querySelectorAll('[data-select-style]').forEach((card) => {
    const id = card.getAttribute('data-select-style');
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      previewStyleId = id;
      selectStyle(id);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        previewStyleId = id;
        selectStyle(id);
      }
    });
  });

  document.querySelectorAll('[data-preview-style]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      previewStyleId = btn.getAttribute('data-preview-style');
      render();
      document.querySelector('.preview-panel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  document.querySelectorAll('[data-apply-preview]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectStyle(btn.getAttribute('data-apply-preview'));
    });
  });

  document.querySelectorAll('[data-clone-style]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = state?.styles?.find((s) => s.id === btn.getAttribute('data-clone-style'));
      if (target) openCreateEditor(target);
    });
  });

  document.querySelectorAll('[data-edit-style]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const target = state?.styles?.find((s) => s.id === btn.getAttribute('data-edit-style'));
      if (target) openCreateEditor(target);
    });
  });

  document.querySelectorAll('[data-delete-style]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const id = btn.getAttribute('data-delete-style');
      const target = state?.styles?.find((s) => s.id === id);
      if (!target) return;
      if (confirmDeleteId === target.id) {
        deleteCustom(target.id, target.name);
      } else {
        armConfirmDelete(target.id);
      }
    });
  });

  // Modifiers tab events
  document.getElementById('mod-no-preamble')?.addEventListener('change', (e) => {
    updateModifiers({ noPreamble: e.target.checked });
  });
  document.getElementById('mod-prefer-bullets')?.addEventListener('change', (e) => {
    updateModifiers({ preferBullets: e.target.checked });
  });
  document.getElementById('mod-code-untouched')?.addEventListener('change', (e) => {
    updateModifiers({ codeUntouched: e.target.checked });
  });

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-lang') || 'auto';
      updateModifiers({ language: val }, 'Reply language saved');
    });
  });

  document.querySelectorAll('[data-reenforce]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = Number(btn.getAttribute('data-reenforce')) || 0;
      updateModifiers({ reenforceTurns: val }, 'Reinforcement saved');
    });
  });

  const notesEl = document.getElementById('mod-extra-notes');
  notesEl?.addEventListener('input', (e) => {
    const val = e.target.value;
    pendingExtraNotes = val;
    clearTimeout(extraNotesTimer);
    extraNotesTimer = setTimeout(() => {
      extraNotesTimer = null;
      pendingExtraNotes = null;
      updateModifiers({ extraNotes: val }, 'Extra instructions saved', { skipRender: true });
    }, 650);
  });
  notesEl?.addEventListener('blur', () => {
    flushPendingExtraNotes(true);
  });

  // Inspector modal
  document.getElementById('btn-open-inspector')?.addEventListener('click', async () => {
    await flushPendingExtraNotes(true);
    inspectorOpen = true;
    render();
  });
  document.getElementById('btn-close-inspector')?.addEventListener('click', () => {
    inspectorOpen = false;
    render();
  });
  document.getElementById('btn-done-inspector')?.addEventListener('click', () => {
    inspectorOpen = false;
    render();
  });
  document.getElementById('inspector-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'inspector-backdrop') {
      inspectorOpen = false;
      render();
    }
  });
  document.getElementById('btn-copy-prompt')?.addEventListener('click', () => {
    const preEl = document.getElementById('inspector-prompt-code');
    copyTextWithFallback(state?.effectivePrompt || '', preEl);
  });

  // Custom editor modal
  document.getElementById('btn-close-modal')?.addEventListener('click', closeEditor);
  document.getElementById('btn-cancel-modal')?.addEventListener('click', closeEditor);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeEditor();
  });
  document.getElementById('custom-style-form')?.addEventListener('submit', submitEditor);
}

app.ontoolinput = () => {
  if (!state) render();
};

app.ontoolresult = (result) => {
  const data = getStructured(result);
  if (data) {
    state = data;
    if (!previewStyleId) previewStyleId = data.activeStyleId;
    render();
  }
};

app.onhostcontextchanged = (ctx) => {
  applyHostTheme(ctx);
};

function attachGlobalListeners() {
  if (globalListenersAttached) return;
  globalListenersAttached = true;

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (editorState) {
      closeEditor();
    } else if (inspectorOpen) {
      inspectorOpen = false;
      render();
    } else if (confirmDeleteId !== null) {
      clearConfirmDelete(true);
    }
  });

  document.addEventListener('click', (e) => {
    if (confirmDeleteId !== null && !e.target.closest('[data-delete-style]')) {
      clearConfirmDelete(true);
    }
  });

  window.addEventListener('focus', () => {
    refreshFromServer();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      refreshFromServer();
    }
  });
}

async function init() {
  attachGlobalListeners();
  render();
  await app.connect();
  applyHostTheme(app.getHostContext());

  if (!state) {
    const res = await callTool('get_response_style', {});
    const data = getStructured(res);
    if (data) {
      state = data;
      previewStyleId = data.activeStyleId;
      render();
    }
  }
}

init().catch((err) => {
  const root = document.getElementById('app');
  if (root) {
    root.innerHTML = `<div class="loading"><p>Failed to initialize Response Style UI: ${escapeHtml(err?.message || err)}</p></div>`;
  }
});
