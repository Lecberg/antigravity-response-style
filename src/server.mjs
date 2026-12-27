import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  loadState,
  saveState,
  getAllStyles,
  buildEffectivePrompt,
  getStateFilePath,
} from './presets.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const APP_URI = 'ui://response-style/app.html';
const APP_MIME = 'text/html;profile=mcp-app';

function readAppHtml() {
  const envPath = process.env.RESPONSE_STYLE_APP_HTML;
  const candidatePaths = [
    envPath,
    path.resolve(__dirname, '..', 'ui', 'app.html'),
    path.resolve(__dirname, 'app.html'),
  ].filter(Boolean);

  for (const p of candidatePaths) {
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, 'utf8');
    }
  }
  return '<!doctype html><html><body><p>Response Style UI bundle missing (ui/app.html).</p></body></html>';
}

function buildPayload(state) {
  const styles = getAllStyles(state);
  const effective = buildEffectivePrompt(state);
  return {
    activeStyleId: effective.activeStyle.id,
    activeStyleName: effective.activeStyle.name,
    isDefault: effective.isDefault,
    modifiers: state.modifiers,
    styles,
    effectivePrompt: effective.promptText,
    stateFile: getStateFilePath(),
    updatedAt: state.updatedAt,
  };
}

const server = new McpServer(
  {
    name: 'response-style',
    version: '1.0.0',
  },
  {
    capabilities: {
      resources: {},
      tools: {},
    },
  },
);

// Register the MCP App UI resource
server.registerResource(
  'response-style-app',
  APP_URI,
  {
    title: 'Response Style Selector',
    description: 'Interactive UI for choosing and customizing Antigravity response styles.',
    mimeType: APP_MIME,
    _meta: {
      ui: {
        prefersBorder: false,
      },
    },
  },
  async () => ({
    contents: [
      {
        uri: APP_URI,
        mimeType: APP_MIME,
        text: readAppHtml(),
        _meta: {
          ui: {
            prefersBorder: false,
          },
        },
      },
    ],
  }),
);

// Primary UI entrypoint tool (sidebar + side pane + inline)
server.registerTool(
  'open_response_style',
  {
    title: 'Response Style',
    description:
      'Open the interactive Response Style picker UI to view, switch, or customize how Antigravity writes responses.',
    inputSchema: {
      styleId: z
        .string()
        .optional()
        .describe('Optional style ID to select immediately when opening the picker.'),
    },
    _meta: {
      ui: {
        resourceUri: APP_URI,
      },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Response Style' },
          { type: 'global', title: 'Response Style' },
        ],
      },
    },
  },
  async (args = {}) => {
    let state = loadState();
    if (args?.styleId) {
      const styles = getAllStyles(state);
      const match = styles.find(
        (s) => s.id.toLowerCase() === args.styleId.toLowerCase() || s.name.toLowerCase() === args.styleId.toLowerCase(),
      );
      if (match) {
        state = saveState({ ...state, activeStyleId: match.id });
      }
    }
    const payload = buildPayload(state);
    return {
      content: [
        {
          type: 'text',
          text: `Response Style UI opened. Active style: **${payload.activeStyleName}** (\`${payload.activeStyleId}\`). Changes apply automatically on your next message via the PreInvocation hook.`,
        },
      ],
      structuredContent: payload,
    };
  },
);

// Read current state (visible to both model and app)
server.registerTool(
  'get_response_style',
  {
    title: 'Get Response Style',
    description: 'Return the currently active response style, modifiers, and all available presets.',
    inputSchema: {},
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async () => {
    const state = loadState();
    const payload = buildPayload(state);
    return {
      content: [
        {
          type: 'text',
          text: `Active response style: ${payload.activeStyleName} (${payload.activeStyleId}). Available styles: ${payload.styles.map((s) => s.id).join(', ')}.`,
        },
      ],
      structuredContent: payload,
    };
  },
);

// Set active preset and/or modifiers (visible to both model and app)
server.registerTool(
  'set_response_style',
  {
    title: 'Set Response Style',
    description:
      'Change the active response style preset and/or modifiers. Persists immediately and takes effect on the next turn.',
    inputSchema: {
      styleId: z
        .string()
        .optional()
        .describe('Preset ID (e.g. default, no-ai-slop, adhd, caveman, executive, explanatory, feynman-learning, plain-english, or a custom ID).'),
      modifiers: z
        .object({
          noPreamble: z.boolean().optional(),
          preferBullets: z.boolean().optional(),
          codeUntouched: z
            .boolean()
            .optional()
            .describe('When true (default), strictly confine style and modifiers to chat replies and protect files, docs, external drafts, and code.'),
          reenforceTurns: z.number().int().min(0).max(100).optional(),
          language: z.string().max(60).optional(),
          extraNotes: z.string().max(2000).optional(),
        })
        .optional()
        .describe('Optional modifier overrides.'),
    },
    _meta: {
      ui: {
        visibility: ['model', 'app'],
      },
    },
  },
  async (args = {}) => {
    const state = loadState();
    const styles = getAllStyles(state);
    let activeStyleId = state.activeStyleId;

    if (typeof args.styleId === 'string' && args.styleId.trim()) {
      const target = args.styleId.trim().toLowerCase();
      const found = styles.find(
        (s) => s.id.toLowerCase() === target || s.name.toLowerCase() === target,
      );
      if (!found) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Unknown style "${args.styleId}". Available IDs: ${styles.map((s) => s.id).join(', ')}`,
            },
          ],
        };
      }
      activeStyleId = found.id;
    }

    const nextModifiers = {
      ...state.modifiers,
      ...(args.modifiers || {}),
    };

    const next = saveState({
      ...state,
      activeStyleId,
      modifiers: nextModifiers,
    });
    const payload = buildPayload(next);
    return {
      content: [
        {
          type: 'text',
          text: `Response style updated to **${payload.activeStyleName}** (\`${payload.activeStyleId}\`). It will apply automatically on the next model turn.`,
        },
      ],
      structuredContent: payload,
    };
  },
);

// App-only: create or update a custom style
server.registerTool(
  'save_custom_style',
  {
    title: 'Save Custom Style',
    description: 'Create or update a user custom response style preset.',
    inputSchema: {
      id: z.string().optional(),
      name: z.string().min(1).max(60),
      description: z.string().max(200).optional(),
      prompt: z.string().min(1).max(8000),
      activate: z.boolean().optional(),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args) => {
    const state = loadState();
    const slug = (args.id || args.name)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || `custom-${Date.now()}`;

    const builtinIds = new Set(
      getAllStyles({ ...state, customStyles: [] }).map((s) => s.id),
    );
    const finalId = builtinIds.has(slug) ? `custom-${slug}` : slug;

    const existingIdx = state.customStyles.findIndex((s) => s.id === finalId);
    const entry = {
      id: finalId,
      name: args.name.trim(),
      badge: 'Custom',
      category: 'Custom',
      description: (args.description || 'Custom response style prompt.').trim(),
      source: 'User custom preset',
      example: '',
      prompt: args.prompt.trim(),
    };

    const customStyles = [...state.customStyles];
    if (existingIdx >= 0) {
      customStyles[existingIdx] = entry;
    } else {
      customStyles.push(entry);
    }

    const next = saveState({
      ...state,
      customStyles,
      activeStyleId: args.activate === false ? state.activeStyleId : finalId,
    });
    const payload = buildPayload(next);
    return {
      content: [{ type: 'text', text: `Saved custom style "${entry.name}".` }],
      structuredContent: payload,
    };
  },
);

// App-only: delete a custom style
server.registerTool(
  'delete_custom_style',
  {
    title: 'Delete Custom Style',
    description: 'Delete a user custom response style preset.',
    inputSchema: {
      id: z.string().min(1),
    },
    _meta: {
      ui: {
        visibility: ['app'],
      },
    },
  },
  async (args) => {
    const state = loadState();
    const customStyles = state.customStyles.filter((s) => s.id !== args.id);
    const activeStyleId = state.activeStyleId === args.id ? 'default' : state.activeStyleId;
    const next = saveState({
      ...state,
      customStyles,
      activeStyleId,
    });
    const payload = buildPayload(next);
    return {
      content: [{ type: 'text', text: `Deleted custom style "${args.id}".` }],
      structuredContent: payload,
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('response-style MCP server error:', err);
  process.exit(1);
});
