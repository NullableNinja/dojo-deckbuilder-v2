// Preserve versioned source art and audit drafts during recovery of the artwork export.
import assert from 'node:assert/strict';
import {existsSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const git = (args, options = {}) => execFileSync('git', args, {
  encoding: 'utf8', maxBuffer: 24 * 1024 * 1024, ...options,
});
const paths = (args) => git(args).split('\0').filter(Boolean);
assert.equal(git(['branch', '--show-current']).trim(), 'paper-fu-artwork-2026-12-05');
assert.equal(git(['diff', '--cached', '--name-only']).trim(), '');

const work = 'redesign/art-production';
const raw = 'redesign/full-library/art';
const draftSource = /^(redesign\/full-library\/art\/ddb-[a-z0-9-]+__(?:retained-)?art-v\d+|redesign\/art-production\/forge-poses-25\/raw\/[a-z0-9-]+--[a-z0-9-]+-v\d+)\.png$/;
const draftPaths = [...new Set([
  ...paths(['ls-files', '--others', '--exclude-standard', '-z', '--', raw, work]),
  ...paths(['diff', '--name-only', '-z', '--', raw, work]),
])].sort();
const selected = new Set();
const sourceCounts = {cards: 0, poses: 0};
for (const file of draftPaths) {
  if (!draftSource.test(file) || !existsSync(file)) continue;
  const bytes = readFileSync(file), sidecar = file.replace(/\.png$/, '.json');
  if (bytes.length < 24 || bytes.length >= 100_000_000 || !existsSync(sidecar)) continue;
  if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') continue;
  if (bytes.subarray(-8).toString('hex') !== '49454e44ae426082') continue;
  try { JSON.parse(readFileSync(sidecar, 'utf8')); } catch { continue; }
  selected.add(file);
  selected.add(sidecar);
  sourceCounts[file.startsWith(raw + '/') ? 'cards' : 'poses']++;
}
const selectedRecord = /\.(json|md|py|mjs|txt)$/;
for (const file of draftPaths) {
  if (!file.startsWith(work + '/') || !selectedRecord.test(file) || !existsSync(file)) continue;
  if (file.includes('/verification/') || file.includes('/proofs/') || file.endsWith('/manifest.json') ||
      file.endsWith('/checks.json') || file.endsWith('/independent-review-current.json') ||
      /\/batch-\d+\.json$/.test(file) && file.split('/').length === 3 ||
      file.includes('/forge-poses-25/raw/')) continue;
  if (statSync(file).size >= 100_000_000) continue;
  if (file.endsWith('.json')) {
    try { JSON.parse(readFileSync(file, 'utf8')); } catch { continue; }
  }
  selected.add(file);
}
const record = work + '/recovery-draft-backup.json';
writeFileSync(record, JSON.stringify({
  scope: 'Source artwork and review drafts preserved after moving the checkout to D:. A file in this backup is a candidate unless selected in the verified artwork manifest.',
  sourceCounts, includedFiles: [...selected].sort(), publishedEdition: false,
  continuation: work + '/CONTINUE-LATEST.md',
}, null, 2) + '\n');
selected.add(record);
const list = [...selected].sort();
git(['add', '--pathspec-from-file=-', '--pathspec-file-nul'], {input: list.join('\0') + '\0', stdio: ['pipe', 'ignore', 'ignore']});
console.log(JSON.stringify({staged: list.length, sourceCounts}));
