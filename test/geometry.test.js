import test from 'node:test';
import assert from 'node:assert/strict';
import {
  makeReuleauxArcs,
  regularVertices,
  widthScan,
  widthAtDirection,
  exactPerimeter,
  exactArcArea,
  barbierPerimeter,
  blaschkeLebesgueArea,
  reuleauxPolygon,
  polygonArea,
} from '../src/geometry/reuleaux.js';
import {
  fitPoseInSquare,
  orbitalCenterPath,
  wattsCoverageRatio,
  wattsSweptArea,
  wattsUncoveredArea,
  filletedSquareArea,
  filletedSquareCoverageRatio,
} from '../src/geometry/orbit.js';

test('odd regular Reuleaux construction creates the expected circular arcs', () => {
  for (const sides of [3, 5, 7]) {
    const width = 60;
    const arcs = makeReuleauxArcs(width, sides);
    assert.equal(arcs.length, sides);
    for (const arc of arcs) {
      assert.equal(arc.radius, width);
      assert.ok(Math.abs((arc.endAngle - arc.startAngle) - Math.PI / sides) < 1e-12);
      for (const vertex of [arc.startVertex, arc.endVertex]) {
        const distance = Math.hypot(vertex.x - arc.center.x, vertex.y - arc.center.y);
        assert.ok(Math.abs(distance - width) < 1e-9);
      }
    }
  }
});

test('regular vertices are scaled so opposite construction chords equal width', () => {
  const sides = 5;
  const width = 73;
  const vertices = regularVertices(sides, width);
  const skip = (sides - 1) / 2;
  for (let index = 0; index < sides; index += 1) {
    const other = vertices[(index + skip) % sides];
    assert.ok(Math.abs(Math.hypot(other.x - vertices[index].x, other.y - vertices[index].y) - width) < 1e-9);
  }
});

test('constant-width support function is invariant over a dense direction scan', () => {
  for (const sides of [3, 5]) {
    const arcs = makeReuleauxArcs(60, sides);
    const scan = widthScan(arcs, 720);
    assert.ok(scan.maxDeviation < 1e-10, `deviation ${scan.maxDeviation}`);
    assert.ok(Math.abs(widthAtDirection(arcs, 0.123456) - 60) < 1e-10);
  }
});

test("Barbier's theorem perimeter is exactly pi times width", () => {
  for (const sides of [3, 5, 7]) {
    const width = 42.5;
    const arcs = makeReuleauxArcs(width, sides);
    assert.ok(Math.abs(exactPerimeter(arcs) - Math.PI * width) < 1e-10);
    assert.equal(barbierPerimeter(width), Math.PI * width);
  }
});

test('Reuleaux triangle area matches the Blaschke-Lebesgue minimum exactly', () => {
  const width = 60;
  const arcs = makeReuleauxArcs(width, 3);
  assert.ok(Math.abs(exactArcArea(arcs) - blaschkeLebesgueArea(width)) < 1e-9);
  assert.ok(Math.abs(blaschkeLebesgueArea(width) - 0.5 * (Math.PI - Math.sqrt(3)) * width ** 2) < 1e-12);
});

test('sampled polygon area converges to exact circular-arc area', () => {
  const arcs = makeReuleauxArcs(60, 3);
  const polygon = reuleauxPolygon({ width: 60, sides: 3, segmentsPerArc: 512 });
  const error = Math.abs(polygonArea(polygon) - exactArcArea(arcs));
  assert.ok(error < 0.01, `sampled area error ${error}`);
});

test('Reuleaux pentagon area is larger than the triangle minimum for equal width', () => {
  const width = 60;
  const triangle = exactArcArea(makeReuleauxArcs(width, 3));
  const pentagon = exactArcArea(makeReuleauxArcs(width, 5));
  assert.ok(pentagon > triangle);
});

test('contact-constrained square pose preserves horizontal and vertical width', () => {
  const arcs = makeReuleauxArcs(60, 3);
  for (const angle of [0, 0.2, 1.1, 2.7, 5.8]) {
    const pose = fitPoseInSquare(arcs, angle);
    assert.ok(Math.abs(pose.horizontalWidth - 60) < 1e-9);
    assert.ok(Math.abs(pose.verticalWidth - 60) < 1e-9);
    assert.ok(Number.isFinite(pose.translation.x));
    assert.ok(Number.isFinite(pose.translation.y));
  }
});

test('orbital centre path is deterministic and closed', () => {
  const arcs = makeReuleauxArcs(60, 3);
  const first = orbitalCenterPath(arcs, 96);
  const second = orbitalCenterPath(arcs, 96);
  assert.deepEqual(first, second);
  assert.equal(first.length, 96);
  assert.ok(Math.hypot(first[0].x, first[0].y) < 60);
});

test('Watts sharp-square sweep uses the exact published coverage coefficient', () => {
  const coefficient = 2 * Math.sqrt(3) + Math.PI / 6 - 3;
  assert.equal(wattsCoverageRatio(), coefficient);
  assert.ok(Math.abs(coefficient - 0.9877003907360535) < 1e-12);
  assert.ok(Math.abs(wattsSweptArea(10) - coefficient * 100) < 1e-10);
  assert.ok(Math.abs(wattsUncoveredArea(10) - (100 - coefficient * 100)) < 1e-10);
});

test('corner-fillet area and coverage ratio use exact quarter-circle geometry', () => {
  const side = 10;
  const radius = 2;
  const expected = 100 - 4 * (4 - Math.PI);
  assert.ok(Math.abs(filletedSquareArea(side, radius) - expected) < 1e-10);
  assert.ok(Math.abs(filletedSquareCoverageRatio(side, radius) - expected / 100) < 1e-12);
});
