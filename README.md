# Response Style for Google Antigravity

An interactive **Response Style** picker plugin (MCP App + `PreInvocation` hook + `/response-style` skill) for Google Antigravity. Pick a communication preset, layer modifiers, or create custom styles in a native-themed sidebar or side-pane panel — changes take effect on your next message with zero app restarts.

## Features

- **Native-themed picker UI:** Open **Response Style** from the left sidebar (`global` view), the side pane **`+`** menu (`aux_pane`), or by typing `/response-style` in chat.
- **8 built-in presets with Before vs. After comparisons:** Compare **Default** side-by-side against each preset on the same engineering question before activating.
- **Composable modifiers:** Toggle *No preamble*, *Prefer bullets & tables*, *Chat replies only (protect files, docs & drafts)*, reply language, long-chat reinforcement (every 10 or 20 turns), and extra personal instructions.
- **Custom style editor:** Create, clone, edit, and delete your own presets (with two-click delete confirmation).
- **Zero context bloat:** The `PreInvocation` hook injects the active style once per conversation (or immediately when you switch styles mid-chat, including resetting back to Default).
- **100% local & private:** Zero network requests, zero telemetry, zero external CDN dependencies.

## Requirements

- **Node.js >= 20** (`node` available on `PATH`)
- **Google Antigravity** (App, CLI `agy`, or IDE extensions)

## Installation

### Option 1: Antigravity CLI (`agy`)

```bash
agy plugin install https://github.com/Lecberg/antigravity-response-style
```

### Option 2: Manual clone (no build step required)

**macOS / Linux:**

```bash
git clone https://github.com/Lecberg/antigravity-response-style.git ~/.gemini/config/plugins/response-style
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/Lecberg/antigravity-response-style.git "$env:USERPROFILE\.gemini\config\plugins\response-style"
```

Reopen or refresh Antigravity if the new **Response Style** sidebar entry does not appear immediately.

## Usage

- **Visual picker:** Click **Response Style** in the left sidebar or the side pane **`+`** menu.
- **Slash command:** Type `/response-style` in chat to open the picker, or `/response-style caveman` / `/response-style default` to switch directly.
- **Saved state:** Your active selection and custom styles are stored locally at `~/.gemini/response-style/state.json` (never committed or synced out of your machine).

## Prompt Sources & Attribution

All non-default built-in preset prompts are adapted for Antigravity's `PreInvocation` hook from open-source community repositories, preserving upstream attribution (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)):

| Preset | Upstream Source | Original Method / Author | License |
| :--- | :--- | :--- | :--- |
| **Default** | Antigravity built-in | Standard Antigravity behavior (no override) | — |
| **Direct (No Slop)** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`no-ai-slop.md`) | Peter Yang ([`petergyang/no-ai-slop`](https://github.com/petergyang/no-ai-slop)) | MIT |
| **Scannable (ADHD)** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`adhd.md`) | Ayoub Ghriss ([`ayghri/i-have-adhd`](https://github.com/ayghri/i-have-adhd)) | MIT |
| **Caveman** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`caveman.md`) | Julius Brussee ([`JuliusBrussee/caveman`](https://github.com/JuliusBrussee/caveman)) | MIT / Apache-2.0 |
| **Executive (BLUF)** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`executive.md`) | Barbara Minto's Pyramid Principle / BLUF | MIT |
| **Explanatory** | [`anthropics/claude-plugins-official`](https://github.com/anthropics/claude-plugins-official) (`explanatory-output-style`) | Anthropic | Apache-2.0 |
| **Learning / Feynman** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`feynman.md`) + [`anthropics/claude-plugins-official`](https://github.com/anthropics/claude-plugins-official) (`learning-output-style`) | Feynman Technique + Anthropic | MIT / Apache-2.0 |
| **Plain English** | [`smixs/awesome-claude-output-styles`](https://github.com/smixs/awesome-claude-output-styles) (`plain-english.md`) | ASD-STE100 Simplified Technical English / [`AminBlg/SimpleEnglish`](https://github.com/AminBlg/SimpleEnglish) | MIT |

## Development & Verification

Prebuilt bundles (`scripts/server.mjs`, `scripts/hook.mjs`, and `ui/app.html`) are committed so users can install directly with zero build step. To audit or rebuild from readable source (`src/`):

```bash
npm install
npm run check        # builds minified bundles, validates plugin manifest/hooks/UI, runs all tests
npm run build:local  # builds and syncs to ~/.gemini/config/plugins/response-style
```

## Uninstall

1. Disable or remove **Response Style** under **Plugins > Installed** (or delete `~/.gemini/config/plugins/response-style`).
2. Optionally remove your saved preferences folder `~/.gemini/response-style`.

## License

MIT License — see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
