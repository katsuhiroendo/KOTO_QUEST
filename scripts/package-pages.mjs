#!/usr/bin/env node
/**
 * Validates dist/ against Cloudflare Pages Free Tier limits (<=20,000 files, <=25 MiB/file)
 * and builds release/koto-quest-cloudflare-pages.zip with index.html at ZIP root.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const ROOT = process.cwd();
const DIST_DIR = resolve(ROOT, 'dist');
const RELEASE_DIR = resolve(ROOT, 'release');
const OUT_ZIP = resolve(RELEASE_DIR, 'koto-quest-cloudflare-pages.zip');

const MAX_FILES = 20000;
const MAX_SINGLE_FILE_BYTES = 25 * 1024 * 1024;

const REQUIRED_PATHS = [
  'index.html',
  '_headers',
  'favicon.svg',
  'assets/audio/bgm/manifest.json',
  'content/hiragana-stage1.json',
  'content/stages-world1.json',
  'i18n/ja.json',
  'i18n/en.json',
];

function walkFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

if (!existsSync(DIST_DIR)) {
  console.error('Error: dist/ does not exist. Run `npm run check` or `npm run build` first.');
  process.exit(1);
}

for (const req of REQUIRED_PATHS) {
  if (!existsSync(resolve(DIST_DIR, req))) {
    console.error(`Error: Missing required Cloudflare Pages output: dist/${req}`);
    process.exit(1);
  }
}

const files = walkFiles(DIST_DIR);
let totalBytes = 0;
let maxFileBytes = 0;
let maxFileName = '';

for (const file of files) {
  const size = statSync(file).size;
  totalBytes += size;
  if (size > maxFileBytes) {
    maxFileBytes = size;
    maxFileName = relative(DIST_DIR, file);
  }
  if (size > MAX_SINGLE_FILE_BYTES) {
    console.error(
      `Error: File exceeds Cloudflare Pages 25 MiB limit: ${relative(DIST_DIR, file)} (${size} bytes)`,
    );
    process.exit(1);
  }
}

if (files.length > MAX_FILES) {
  console.error(`Error: File count ${files.length} exceeds Cloudflare Pages limit (${MAX_FILES}).`);
  process.exit(1);
}

mkdirSync(RELEASE_DIR, { recursive: true });
if (existsSync(OUT_ZIP)) {
  unlinkSync(OUT_ZIP);
}

execFileSync('zip', ['-r', '-q', OUT_ZIP, '.'], { cwd: DIST_DIR, stdio: 'inherit' });
const zipSize = statSync(OUT_ZIP).size;

console.log('Cloudflare Pages Direct Upload package verified & created:');
console.log(`  Output:       ${relative(ROOT, OUT_ZIP)} (${(zipSize / 1024 / 1024).toFixed(2)} MB)`);
console.log(`  Files:        ${files.length} / ${MAX_FILES} limit`);
console.log(`  Total raw:    ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);
console.log(`  Largest file: ${maxFileName} (${(maxFileBytes / 1024 / 1024).toFixed(2)} MB / 25 MB limit)`);
