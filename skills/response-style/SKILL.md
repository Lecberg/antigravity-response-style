---
name: response-style
description: Open the interactive Response Style picker UI or switch Antigravity's active response style (Default, Direct/No Slop, Scannable/ADHD, Caveman, Executive, Explanatory, Learning/Feynman, Plain English, or custom styles). Use when the user types /response-style or asks to change response tone, verbosity, or communication style.
---

# Response Style

Manage how Antigravity writes replies using the bundled `response-style_picker` MCP App tools:

- **Open the visual picker UI** (default when the user runs `/response-style` without arguments or asks to adjust settings): call `open_response_style` with `{}` (or `{ styleId }` if they named a style to preview/activate).
- **Switch directly in chat** (e.g. `/response-style caveman` or "switch to executive style"): call `set_response_style` with the matching `styleId` (`default`, `no-ai-slop`, `adhd`, `caveman`, `executive`, `explanatory`, `feynman-learning`, `plain-english`, or a custom style ID) and/or `modifiers`.
- **Inspect current style**: call `get_response_style`.

Changes are persisted immediately to `~/.gemini/response-style/state.json` and applied automatically on the next model turn via the plugin's `PreInvocation` hook — no restart required.
