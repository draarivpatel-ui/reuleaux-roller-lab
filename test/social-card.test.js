import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(join(root, 'index.html'), 'utf8');
const base = 'https://aariv.xyz/reuleaux-roller-lab/';
const image = base + 'docs/og-preview.png';

test('social card: the page publishes a large-image preview at its canonical URL', () => {
  for (const tag of [
    `<meta property="og:url" content="${base}">`,
    `<meta property="og:image" content="${image}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image" content="${image}">`
  ]) {
    assert.equal(html.split(tag).length - 1, 1, `${tag} must appear exactly once`);
  }
  for (const key of ['og:title', 'og:description']) {
    const match = html.match(new RegExp(`<meta property="${key}" content="([^"]+)">`));
    assert.ok(match && match[1].trim().length > 0, `${key} is missing`);
  }
});

test('social card: docs/og-preview.png is a 1200x630 PNG', () => {
  const png = readFileSync(join(root, 'docs/og-preview.png'));
  assert.equal(png.subarray(0, 8).toString('latin1'), '\x89PNG\r\n\x1a\n');
  assert.equal(png.toString('latin1', 12, 16), 'IHDR');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});
