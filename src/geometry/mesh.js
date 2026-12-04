export function vecSub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

export function vecCross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function vecDot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function triangleNormal(triangle) {
  const ab = vecSub(triangle.b, triangle.a);
  const ac = vecSub(triangle.c, triangle.a);
  const normal = vecCross(ab, ac);
  const length = Math.hypot(normal[0], normal[1], normal[2]);
  return length === 0 ? [0, 0, 0] : normal.map((component) => component / length);
}

export function signedMeshVolume(triangles) {
  let volume = 0;
  for (const triangle of triangles) {
    volume += vecDot(triangle.a, vecCross(triangle.b, triangle.c)) / 6;
  }
  return volume;
}

export function meshBounds(triangles) {
  const bounds = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  for (const triangle of triangles) {
    for (const point of [triangle.a, triangle.b, triangle.c]) {
      bounds.minX = Math.min(bounds.minX, point[0]);
      bounds.maxX = Math.max(bounds.maxX, point[0]);
      bounds.minY = Math.min(bounds.minY, point[1]);
      bounds.maxY = Math.max(bounds.maxY, point[1]);
      bounds.minZ = Math.min(bounds.minZ, point[2]);
      bounds.maxZ = Math.max(bounds.maxZ, point[2]);
    }
  }
  return {
    ...bounds,
    sizeX: bounds.maxX - bounds.minX,
    sizeY: bounds.maxY - bounds.minY,
    sizeZ: bounds.maxZ - bounds.minZ,
  };
}

function signedPolygonArea(points) {
  let area = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    area += current.x * next.y - next.x * current.y;
  }
  return area / 2;
}

function cross2(origin, a, b) {
  return (a.x - origin.x) * (b.y - origin.y) - (a.y - origin.y) * (b.x - origin.x);
}

function pointInTriangle(point, a, b, c) {
  const d1 = cross2(a, b, point);
  const d2 = cross2(b, c, point);
  const d3 = cross2(c, a, point);
  const hasNegative = d1 < -1e-12 || d2 < -1e-12 || d3 < -1e-12;
  const hasPositive = d1 > 1e-12 || d2 > 1e-12 || d3 > 1e-12;
  return !(hasNegative && hasPositive);
}

export function triangulateSimplePolygon(inputPoints) {
  let points = inputPoints.map((point) => ({ x: point.x, y: point.y }));
  if (points.length < 3) throw new RangeError('at least three polygon points are required');
  if (signedPolygonArea(points) < 0) points = points.reverse();

  const remaining = points.map((_, index) => index);
  const triangles = [];
  let guard = 0;

  while (remaining.length > 3) {
    guard += 1;
    if (guard > points.length * points.length) {
      throw new Error('ear-clipping triangulation did not converge');
    }

    let earFound = false;
    for (let position = 0; position < remaining.length; position += 1) {
      const previousPosition = (position - 1 + remaining.length) % remaining.length;
      const nextPosition = (position + 1) % remaining.length;
      const previousIndex = remaining[previousPosition];
      const currentIndex = remaining[position];
      const nextIndex = remaining[nextPosition];
      const previous = points[previousIndex];
      const current = points[currentIndex];
      const next = points[nextIndex];

      if (cross2(previous, current, next) <= 1e-12) continue;

      let containsPoint = false;
      for (const otherIndex of remaining) {
        if (otherIndex === previousIndex || otherIndex === currentIndex || otherIndex === nextIndex) {
          continue;
        }
        if (pointInTriangle(points[otherIndex], previous, current, next)) {
          containsPoint = true;
          break;
        }
      }
      if (containsPoint) continue;

      triangles.push([previousIndex, currentIndex, nextIndex]);
      remaining.splice(position, 1);
      earFound = true;
      break;
    }

    if (!earFound) throw new Error('no ear found; polygon may be self-intersecting');
  }

  triangles.push([remaining[0], remaining[1], remaining[2]]);
  return { triangles, points };
}

function tri(a, b, c) {
  return { a, b, c };
}

function addQuadTriangles(output, a, b, c, d) {
  output.push(tri(a, b, c), tri(a, c, d));
}

export function extrudePolygonZ(inputPoints, thickness, zOffset = 0) {
  if (!Number.isFinite(thickness) || thickness <= 0) {
    throw new RangeError('thickness must be a positive finite number');
  }
  const area = signedPolygonArea(inputPoints);
  if (Math.abs(area) < 1e-9) throw new Error('polygon area is too small');
  const ordered = area > 0 ? inputPoints.slice() : inputPoints.slice().reverse();
  const { triangles: capTriangles } = triangulateSimplePolygon(ordered);
  const bottom = ordered.map((point) => [point.x, point.y, zOffset]);
  const top = ordered.map((point) => [point.x, point.y, zOffset + thickness]);
  const output = [];

  for (const [ia, ib, ic] of capTriangles) {
    output.push(tri(top[ia], top[ib], top[ic]));
    output.push(tri(bottom[ia], bottom[ic], bottom[ib]));
  }

  for (let index = 0; index < ordered.length; index += 1) {
    const next = (index + 1) % ordered.length;
    output.push(
      tri(bottom[index], bottom[next], top[next]),
      tri(bottom[index], top[next], top[index]),
    );
  }

  return output;
}

export function extrudeProfileX(profile, length) {
  if (!Number.isFinite(length) || length <= 0) {
    throw new RangeError('length must be a positive finite number');
  }
  const planar = profile.map((point) => ({ x: point.y, y: point.z }));
  const area = signedPolygonArea(planar);
  if (Math.abs(area) < 1e-9) throw new Error('profile area is too small');
  const ordered = (area > 0 ? profile.slice() : profile.slice().reverse()).map((point) => ({
    y: point.y,
    z: point.z,
  }));
  const orderedPlanar = ordered.map((point) => ({ x: point.y, y: point.z }));
  const { triangles: capTriangles } = triangulateSimplePolygon(orderedPlanar);
  const x0 = -length / 2;
  const x1 = length / 2;
  const start = ordered.map((point) => [x0, point.y, point.z]);
  const end = ordered.map((point) => [x1, point.y, point.z]);
  const output = [];

  for (const [ia, ib, ic] of capTriangles) {
    output.push(tri(end[ia], end[ib], end[ic]));
    output.push(tri(start[ia], start[ic], start[ib]));
  }

  for (let index = 0; index < ordered.length; index += 1) {
    const next = (index + 1) % ordered.length;
    output.push(
      tri(start[index], start[next], end[next]),
      tri(start[index], end[next], end[index]),
    );
  }

  return output;
}

function rectangleCorners(half) {
  return [
    { x: -half, y: -half },
    { x: half, y: -half },
    { x: half, y: half },
    { x: -half, y: half },
  ];
}

export function rectangularRingMesh({ outerSide, innerSide, thickness }) {
  if (innerSide <= 0 || outerSide <= innerSide || thickness <= 0) {
    throw new RangeError('expected 0 < innerSide < outerSide and positive thickness');
  }
  const outer = rectangleCorners(outerSide / 2);
  const inner = rectangleCorners(innerSide / 2);
  const outerBottom = outer.map((point) => [point.x, point.y, 0]);
  const outerTop = outer.map((point) => [point.x, point.y, thickness]);
  const innerBottom = inner.map((point) => [point.x, point.y, 0]);
  const innerTop = inner.map((point) => [point.x, point.y, thickness]);
  const output = [];

  for (let index = 0; index < 4; index += 1) {
    const next = (index + 1) % 4;

    addQuadTriangles(
      output,
      outerTop[index],
      outerTop[next],
      innerTop[next],
      innerTop[index],
    );
    addQuadTriangles(
      output,
      outerBottom[index],
      innerBottom[index],
      innerBottom[next],
      outerBottom[next],
    );

    output.push(
      tri(outerBottom[index], outerBottom[next], outerTop[next]),
      tri(outerBottom[index], outerTop[next], outerTop[index]),
    );
    output.push(
      tri(innerBottom[index], innerTop[next], innerBottom[next]),
      tri(innerBottom[index], innerTop[index], innerTop[next]),
    );
  }

  return output;
}

export function boxMesh({ width, depth, height, centerX = 0, centerY = 0, zOffset = 0 }) {
  const x0 = centerX - width / 2;
  const x1 = centerX + width / 2;
  const y0 = centerY - depth / 2;
  const y1 = centerY + depth / 2;
  const z0 = zOffset;
  const z1 = zOffset + height;
  const corners = [
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x0, y1, z0],
    [x0, y0, z1],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y1, z1],
  ];
  const faces = [
    [0, 3, 2, 1],
    [4, 5, 6, 7],
    [0, 1, 5, 4],
    [1, 2, 6, 5],
    [2, 3, 7, 6],
    [3, 0, 4, 7],
  ];
  const output = [];
  for (const [a, b, c, d] of faces) {
    addQuadTriangles(output, corners[a], corners[b], corners[c], corners[d]);
  }
  return output;
}
