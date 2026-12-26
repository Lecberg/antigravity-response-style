import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');

const errors = [];
const warnings = [];

function check(cond, msg) {
  if (!cond) errors.push(msg);
}

function warn(cond, msg) {
  if (!cond) warnings.push(msg);
}

// 1. plugin.json validation
const ALLOWED_PLUGIN_KEYS = new Set([
  '$schema',
  'name',
  'displayName',
  'version',
  'description',
  'logo',
  'suggestedPrompts',
  'skills',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'extensions',
  'disabled',
]);

const pluginJsonPath = path.join(repoRoot, 'plugin.json');
check(fs.existsSync(pluginJsonPath), 'Missing plugin.json');
let manifest = {};
if (fs.existsSync(pluginJsonPath)) {
  try {
    manifest = JSON.parse(fs.readFileSync(pluginJsonPath, 'utf8'));
  } catch (err) {
    errors.push(`plugin.json is not valid JSON: ${err.message}`);
  }
  for (const key of Object.keys(manifest)) {
    check(ALLOWED_PLUGIN_KEYS.has(key), `Unknown top-level field in plugin.json: "${key}"`);
  }
  check(typeof manifest.name === 'string' && /^[a-z0-9-]+$/.test(manifest.name), 'plugin.json name must be lowercase kebab-case');
  check(typeof manifest.description === 'string' && manifest.description.trim().length > 10, 'plugin.json description is missing or too short');
  check(typeof manifest.version === 'string' && /^\d+\.\d+\.\d+/.test(manifest.version), 'plugin.json version should be semver');
  warn(Boolean(manifest.author), 'plugin.json author is recommended for publishing');
  warn(Boolean(manifest.repository), 'plugin.json repository URL is recommended before GitHub publish');
  if (manifest.repository !== undefined) {
    check(typeof manifest.repository === 'string' && /^https:\/\//.test(manifest.repository), 'plugin.json repository must be an https:// string URL');
  }
  if (manifest.license !== undefined) {
    check(typeof manifest.license === 'string' && manifest.license.trim().length > 0, 'plugin.json license must be a non-empty string');
  }
  if (manifest.keywords !== undefined) {
    check(Array.isArray(manifest.keywords) && manifest.keywords.every((k) => typeof k === 'string' && k.trim().length > 0), 'plugin.json keywords must be an array of strings');
  }
  if (manifest.logo) {
    const logoPath = path.join(repoRoot, manifest.logo);
    check(fs.existsSync(logoPath), `plugin.json logo not found: ${manifest.logo}`);
    check(/\.(svg|png|jpg|jpeg|webp)$/i.test(manifest.logo), `Unsupported logo extension: ${manifest.logo}`);
  }
  if (manifest.suggestedPrompts) {
    check(Array.isArray(manifest.suggestedPrompts) && manifest.suggestedPrompts.length <= 3, 'suggestedPrompts must have at most 3 items');
  }
}

// 2. mcp_config.json validation
const mcpPath = path.join(repoRoot, 'mcp_config.json');
check(fs.existsSync(mcpPath), 'Missing mcp_config.json');
if (fs.existsSync(mcpPath)) {
  const mcp = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
  check(mcp.mcpServers && typeof mcp.mcpServers === 'object', 'mcp_config.json missing mcpServers');
  for (const [name, cfg] of Object.entries(mcp.mcpServers || {})) {
    check(Boolean(cfg.command), `mcpServers.${name} missing command`);
    for (const arg of cfg.args || []) {
      if (typeof arg === 'string' && arg.includes('${PLUGIN_ROOT}/')) {
        const rel = arg.split('${PLUGIN_ROOT}/')[1];
        check(fs.existsSync(path.join(repoRoot, rel)), `MCP arg target missing: ${rel}`);
      }
    }
    if (cfg.env) {
      check(!('PLUGIN_ROOT' in cfg.env) && !('PLUGIN_DATA' in cfg.env), 'Do not duplicate PLUGIN_ROOT/PLUGIN_DATA in mcp_config.json env');
    }
  }
}

// 3. hooks.json validation
const hooksPath = path.join(repoRoot, 'hooks.json');
check(fs.existsSync(hooksPath), 'Missing hooks.json');
if (fs.existsSync(hooksPath)) {
  const hooks = JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
  for (const [hookName, events] of Object.entries(hooks)) {
    check(events && typeof events === 'object', `Invalid hook group: ${hookName}`);
    for (const [eventName, handlers] of Object.entries(events || {})) {
      if (eventName === 'enabled') continue;
      check(Array.isArray(handlers), `Hook ${hookName}.${eventName} must be an array`);
      for (const h of handlers || []) {
        check(typeof h.command === 'string' && h.command.length > 0, `Hook handler missing command in ${hookName}.${eventName}`);
        check(!h.command.includes('${PLUGIN_ROOT}'), `Hook command should use relative path instead of \${PLUGIN_ROOT}: ${h.command}`);
        const match = h.command.match(/\.\/([^\s"']+)/);
        if (match) {
          check(fs.existsSync(path.join(repoRoot, match[1])), `Hook script missing: ${match[1]}`);
        }
      }
    }
  }
}

// 4. Skill validation
const skillFile = path.join(repoRoot, 'skills', 'response-style', 'SKILL.md');
check(fs.existsSync(skillFile), 'Missing skills/response-style/SKILL.md');
if (fs.existsSync(skillFile)) {
  const skillText = fs.readFileSync(skillFile, 'utf8');
  check(/^---\r?\n[\s\S]*?name:\s*response-style\r?\n[\s\S]*?---/.test(skillText), 'SKILL.md frontmatter name must match folder name "response-style"');
}

// 5. UI bundle & CSP safety checks
const appHtmlPath = path.join(repoRoot, 'ui', 'app.html');
check(fs.existsSync(appHtmlPath), 'Missing ui/app.html');
if (fs.existsSync(appHtmlPath)) {
  const stat = fs.statSync(appHtmlPath);
  check(stat.size > 0 && stat.size < 10 * 1024 * 1024, `ui/app.html size invalid: ${stat.size} bytes`);
  const html = fs.readFileSync(appHtmlPath, 'utf8');
  check(!/<script[^>]+src=/i.test(html), 'ui/app.html must not load external scripts (default CSP blocks them)');
  check(!/<link[^>]+href=["']https?:/i.test(html), 'ui/app.html must not load external stylesheets');
}

// 6. Legal & docs checks
check(fs.existsSync(path.join(repoRoot, 'LICENSE')), 'Missing LICENSE');
check(fs.existsSync(path.join(repoRoot, 'THIRD_PARTY_NOTICES.md')), 'Missing THIRD_PARTY_NOTICES.md');
check(fs.existsSync(path.join(repoRoot, 'README.md')), 'Missing README.md');

if (warnings.length > 0) {
  console.log('WARNINGS:');
  for (const w of warnings) console.log(`  - ${w}`);
}

if (errors.length > 0) {
  console.error('VALIDATION FAILED:');
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('PLUGIN VALIDATION: PASSED (0 errors)');
