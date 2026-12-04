import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { benchMeshes, validateBenchConstraints, rollerMesh } from '../src/geometry/bench.js';
import { encodeBinarySTL, parseBinarySTL, validateBinarySTL } from '../src/geometry/stl.js';
import { meshBounds, signedMeshVolume } from '../src/geometry/mesh.js';

const meshes = benchMeshes();

function hash(data) {
  return createHash('sha256').update(Buffer.from(data)).digest('hex');
}

test('default bench obeys clearance, wall, bed-fit, and positive-volume constraints', () => {
  const result = validateBenchConstraints();
  assert.deepEqual(result.errors, []);
  assert.equal(result.valid, true);
  assert.ok(result.dimensions.frame.outerSide <= 180);
  assert.ok(result.dimensions.tray.length <= 180);
  assert.ok(result.dimensions.tray.width <= 180);
});

test('constraint checker rejects sub-FDM clearance and thin structural walls', () => {
  const result = validateBenchConstraints({ clearance: 0.2, wall: 1.5 });
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('clearance')));
  assert.ok(result.errors.some((error) => error.includes('wall')));
});

for (const [name, mesh] of Object.entries(meshes)) {
  test(`${name} encodes to a watertight manifold binary STL with positive volume`, () => {
    const encoded = encodeBinarySTL(mesh);
    const validation = validateBinarySTL(encoded);
    assert.deepEqual(validation.errors, []);
    assert.equal(validation.valid, true);
    assert.equal(validation.triangleCount, mesh.length);
    assert.ok(validation.signedVolume > 0);
    assert.ok(signedMeshVolume(mesh) > 0);
    assert.ok(validation.manifoldEdgeCount > 0);
  });
}

test('binary STL round trip preserves triangle count and deterministic byte content', () => {
  const mesh = meshes.triangleRoller;
  const first = encodeBinarySTL(mesh);
  const second = encodeBinarySTL(mesh);
  assert.equal(hash(first), hash(second));
  const parsed = parseBinarySTL(first);
  assert.equal(parsed.length, mesh.length);
  assert.equal(encodeBinarySTL(parsed).byteLength, first.byteLength);
});

test('binary STL parser rejects truncated files deterministically', () => {
  const encoded = encodeBinarySTL(meshes.squarePocketFrame);
  const truncated = encoded.slice(0, encoded.byteLength - 1);
  const validation = validateBinarySTL(truncated);
  assert.equal(validation.valid, false);
  assert.equal(validation.triangleCount, 0);
  assert.ok(validation.errors[0].includes('length mismatch'));
});

test('optional vertex fillet still produces a closed printable roller mesh', () => {
  const mesh = rollerMesh({ width: 60, sides: 3, thickness: 12, segmentsPerArc: 64, vertexFillet: 0.8 });
  const validation = validateBinarySTL(encodeBinarySTL(mesh));
  assert.deepEqual(validation.errors, []);
  assert.equal(validation.valid, true);
  assert.ok(validation.signedVolume > 0);
});

test('all generated parts fit within a 180 mm square print bed footprint', () => {
  for (const mesh of Object.values(meshes)) {
    const bounds = meshBounds(mesh);
    assert.ok(bounds.sizeX <= 180, `sizeX ${bounds.sizeX}`);
    assert.ok(bounds.sizeY <= 180, `sizeY ${bounds.sizeY}`);
  }
});

test('square pocket inner dimension includes twice the per-side clearance', () => {
  const bounds = meshBounds(meshes.squarePocketFrame);
  assert.ok(Math.abs(bounds.sizeX - 84.8) < 0.001);
  assert.ok(Math.abs(bounds.sizeY - 84.8) < 0.001);
});
