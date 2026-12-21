import { readFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import { spawnSync } from 'child_process';

const ROOT = new URL('..', import.meta.url).pathname;

function walk(dir, exts) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    if (entry === 'node_modules' || entry === '.git' || entry === 'tools') continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...walk(full, exts));
    } else if (exts.includes(extname(entry))) {
      results.push(full);
    }
  }
  return results;
}

const files = walk(ROOT, ['.html', '.js', '.css']);
const allContent = files.map(f => ({ path: f, text: readFileSync(f, 'utf8') }));

let pass = true;
const errors = [];

function fail(msg) {
  errors.push(msg);
  pass = false;
}

const htmlFiles = allContent.filter(f => f.path.endsWith('.html'));
const jsFiles = allContent.filter(f => f.path.endsWith('.js'));
const allJsText = jsFiles.map(f => f.text).join('\n');

if (htmlFiles.length === 0) {
  fail('No index.html found — repo is empty');
}

const hasDataAction = jsFiles.some(f => f.text.includes('data-action'));
if (!hasDataAction) {
  fail('No data-action usage found in JS files');
}

const actionsInTemplates = new Set();

for (const { text } of [...htmlFiles, ...jsFiles]) {
  for (const m of text.matchAll(/data-action="([^"]+)"/g)) actionsInTemplates.add(m[1]);
}

for (const action of actionsInTemplates) {
  const escaped = action.replace(/[-]/g, '\\-');
  const hasHandler =
    allJsText.includes(`'${action}'`) ||
    allJsText.includes(`"${action}"`) ||
    allJsText.includes(`\`${action}\``);
  if (!hasHandler) {
    fail(`data-action="${action}" used in HTML/JS templates but no handler found in any JS file`);
  }
}

for (const { path, text } of allContent) {
  const relPath = path.replace(ROOT, '');
  if (relPath.includes('README')) continue;

  for (const m of text.matchAll(/href="#"(?!\s*\/|[a-zA-Z])/g)) {
    fail(`Dead href="#" found in ${relPath} near: ${m.input.slice(Math.max(0,m.index-20),m.index+30)}`);
  }

  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const isCommentLine = /^\s*(\/\/|\/\*|\*|#)/.test(line);
    const isReadme = relPath.includes('README');
    if (!isCommentLine && !isReadme) {
      if (/<script\s+src="https?:/.test(line) || /<link\s+.*href="https?:/.test(line)) {
        fail(`External resource load in ${relPath}:${i + 1}: ${line.trim()}`);
      }
      if (/import\s+.*from\s+['"]https?:/.test(line)) {
        fail(`External import in ${relPath}:${i + 1}: ${line.trim()}`);
      }
    }
  }
}

// Syntax-check every JS module (catches broken edits that would blank the page).
for (const dir of ['js', 'js/views', 'data']) {
  for (const f of readdirSync(dir).filter(n => n.endsWith('.js'))) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(join(dir, f)) });
    if (r.status !== 0) fail(`Syntax error in ${dir}/${f}: ${String(r.stderr).split('\n').find(l => l.includes('Error')) || ''}`);
  }
}

if (pass) {
  console.log('✓ check.mjs passed — all checks green');
  process.exit(0);
} else {
  console.error('✗ check.mjs FAILED:');
  for (const e of errors) console.error(' •', e);
  process.exit(1);
}
