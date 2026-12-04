import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reuleauxPolygon } from '../src/geometry/reuleaux.js';
import { svgRollerTemplate, svgSquarePocketTemplate, svgTrayTemplate } from '../src/geometry/svg.js';
import { generateOpenSCAD } from '../src/geometry/scad.js';

const root = fileURLToPath(new URL('..', import.meta.url));

test('SVG roller export is byte-for-byte deterministic', () => {
  const outline = reuleauxPolygon({ width: 60, sides: 3, segmentsPerArc: 96 });
  const first = svgRollerTemplate(outline, { label: 'deterministic' });
  const second = svgRollerTemplate(outline, { label: 'deterministic' });
  assert.equal(first, second);
  assert.match(first, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(first, /<path d="M/);
});

test('SVG exports contain no network references, timestamps, or random identifiers', () => {
  const outline = reuleauxPolygon({ width: 60, sides: 5, segmentsPerArc: 64 });
  const svg = [
    svgRollerTemplate(outline),
    svgSquarePocketTemplate({ outerSide: 84.8, innerSide: 60.8, cornerRadius: 0.8 }),
    svgTrayTemplate({ length: 162, width: 76.8, channelWidth: 60.8 }),
  ].join('\n');
  assert.equal(svg.includes('https://'), false);
  assert.equal(/<script|href=|src=|@import/.test(svg), false);
  assert.equal(svg.includes('Date'), false);
  assert.equal(/random|uuid|time/i.test(svg), false);
});

test('SVG units and filleted square corner radius are explicit and deterministic', () => {
  const svg = svgSquarePocketTemplate({ outerSide: 84.8, innerSide: 60.8, cornerRadius: 0.8, margin: 5 });
  assert.match(svg, /width="94\.800mm"/);
  assert.match(svg, /height="94\.800mm"/);
  assert.match(svg, /rx="0\.800"/);
});

test('OpenSCAD source is parametric, local, and contains all bench parts', () => {
  const source = generateOpenSCAD();
  assert.match(source, /constant_width = 60/);
  assert.match(source, /module reuleaux_prism/);
  assert.match(source, /module rolling_tray/);
  assert.match(source, /module square_pocket_frame/);
  assert.equal(source.includes('include <'), false);
  assert.equal(source.includes('use <'), false);
  assert.equal(/[A-Z]:\\|\/home\/|\/Users\//.test(source), false);
});

test('generated OpenSCAD output is deterministic', () => {
  assert.equal(generateOpenSCAD(), generateOpenSCAD());
});

test('build artifacts exist with deterministic manifest hashes', () => {
  const manifestPath = join(root, 'dist', 'manifest.json');
  assert.equal(existsSync(manifestPath), true);
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.deterministic, true);
  assert.equal(manifest.units, 'mm');
  assert.ok(manifest.files.length >= 9);
  for (const file of manifest.files) {
    assert.match(file.sha256, /^[0-9a-f]{64}$/);
    assert.equal(existsSync(join(root, file.path)), true, file.path);
  }
});
