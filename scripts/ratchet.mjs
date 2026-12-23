// Fails when a bad pattern occurs more often than the number stored in ratchet.json, next to this file.
//
//   node ratchet.mjs                 check; add --base <ref> to list only files changed since that commit
//   node ratchet.mjs --init          store the first numbers
//   node ratchet.mjs --update        store lower numbers; a higher one is refused
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { badComments, syntaxOf } = createRequire(import.meta.url)('./comments.cjs');

const BASELINE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'ratchet.json');
const SKIP = /(^|\/)(node_modules|dist|build|out|coverage|vendor|generated|fixtures|\.next)\//;
const NOT_CODE = /\.(ya?ml|toml|html|xml|svg|sql)$/i;
const RULES = {
  comments: 'comment that tells history (date, PR number, phase) or records debt (TODO): delete it, or fix the cause',
  suppressions: 'check switched off without a reason: fix the code, or write the reason after the directive',
  longFiles: 'file over the line limit: split it by responsibility',
};

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const list = (text) => text.split('\0').filter(Boolean);

function scan({ maxLines, exclude }) {
  const root = git('rev-parse', '--show-toplevel').trim();
  const skip = exclude.map((s) => new RegExp(s));
  const found = { comments: [], suppressions: [], longFiles: [] };
  for (const file of list(git('-C', root, 'ls-files', '-z'))) {
    const full = path.join(root, file);
    if (!syntaxOf(file) || SKIP.test(file) || skip.some((re) => re.test(file)) || !existsSync(full)) continue;
    const text = readFileSync(full, 'utf8');
    for (const c of badComments(file, text)) {
      found[c.kind === 'suppression' ? 'suppressions' : 'comments'].push({ file, where: `${file}:${c.line}  ${c.text.slice(0, 100)}` });
    }
    const lines = text.replace(/\n$/, '').split('\n').length;
    if (lines > maxLines && !NOT_CODE.test(file)) found.longFiles.push({ file, where: `${file}  ${lines} lines` });
  }
  return found;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

const args = process.argv.slice(2);
const stored = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : null;
if (args.includes('--init') ? stored : !stored) {
  fail(stored ? `${BASELINE} already exists; use --update` : `No ${BASELINE}; run with --init first`);
}
const config = { maxLines: 500, exclude: [], ...stored };
const found = scan(config);
const counts = Object.fromEntries(Object.entries(found).map(([k, v]) => [k, v.length]));
const save = () => writeFileSync(BASELINE, `${JSON.stringify({ ...config, counts }, null, 2)}\n`);

if (!stored) {
  save();
  console.log('stored', counts);
} else {
  const risen = Object.keys(RULES).filter((k) => counts[k] > stored.counts[k]);
  if (risen.length) {
    const at = args.indexOf('--base');
    const changed = at >= 0 ? new Set(list(git('diff', '--name-only', '-z', '--merge-base', args[at + 1]))) : null;
    for (const k of risen) {
      const shown = found[k].filter((x) => !changed || changed.has(x.file));
      console.error(`\n${k}: ${stored.counts[k]} -> ${counts[k]}. ${RULES[k]}`);
      for (const x of shown.slice(0, 40)) console.error(`  ${x.where}`);
      if (shown.length > 40) console.error(`  ... and ${shown.length - 40} more`);
    }
    process.exit(1);
  }
  if (args.includes('--update')) save();
  const lower = Object.keys(RULES).some((k) => counts[k] < stored.counts[k]);
  console.log('ratchet ok', counts, lower && !args.includes('--update') ? '- lower than stored: run with --update to keep it' : '');
}
