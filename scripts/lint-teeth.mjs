// Proves that a lint command loads its config and fails on an error: plants a file with a known error,
// runs the command, and expects it to fail naming the rule and the file. Entries are in lint-teeth.json,
// next to this file; see README.md of the project kit.
//
//   node lint-teeth.mjs [name]
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE);

// What is wrong with the lint command of this entry, or null.
function problem({ cwd, command, file, content, expect }) {
  const dir = path.join(ROOT, cwd);
  const probe = path.join(dir, file);
  if (existsSync(probe)) return `${path.join(cwd, file)} already exists; choose another probe name`;
  let result;
  try {
    writeFileSync(probe, content, { flag: 'wx' });
    result = spawnSync(command, { cwd: dir, shell: true, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } finally {
    rmSync(probe, { force: true });
  }
  const output = `${result.stdout}${result.stderr}`;
  if (output.includes(expect) && output.includes(path.basename(file)) && result.status !== 0) return null;
  return `"${command}" exited ${result.status} without failing on ${expect} in ${file}. Is its config loaded?\n${output.slice(-1500)}`;
}

const name = process.argv[2];
const entries = JSON.parse(readFileSync(path.join(HERE, 'lint-teeth.json'), 'utf8')).filter((e) => !name || e.name === name);
if (!entries.length) {
  console.error(`No entry ${name || ''} in lint-teeth.json`);
  process.exit(1);
}
for (const entry of entries) {
  const why = problem(entry);
  if (why) process.exitCode = 1;
  console[why ? 'error' : 'log'](`${entry.name}: ${why || `lint fails on ${entry.expect}, as it should`}`);
}
