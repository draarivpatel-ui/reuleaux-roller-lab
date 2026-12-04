import { triangleNormal, signedMeshVolume, meshBounds } from './mesh.js';

const HEADER_TEXT = 'Parametric Reuleaux roller lab binary STL';

function writeAscii(view, offset, text, length) {
  for (let index = 0; index < length; index += 1) {
    view.setUint8(offset + index, index < text.length ? text.charCodeAt(index) : 32);
  }
}

export function encodeBinarySTL(triangles) {
  if (!Array.isArray(triangles) || triangles.length === 0) {
    throw new RangeError('at least one triangle is required');
  }
  const byteLength = 84 + triangles.length * 50;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  writeAscii(view, 0, HEADER_TEXT, 80);
  view.setUint32(80, triangles.length, true);

  triangles.forEach((triangle, triangleIndex) => {
    const base = 84 + triangleIndex * 50;
    const normal = triangleNormal(triangle);
    const values = [...normal, ...triangle.a, ...triangle.b, ...triangle.c];
    values.forEach((value, valueIndex) => {
      view.setFloat32(base + valueIndex * 4, value, true);
    });
    view.setUint16(base + 48, 0, true);
  });

  return buffer;
}

function bytesFrom(data) {
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (ArrayBuffer.isView(data)) return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  throw new TypeError('expected ArrayBuffer, Buffer, or Uint8Array');
}

export function parseBinarySTL(data) {
  const bytes = bytesFrom(data);
  if (bytes.byteLength < 84) throw new Error('binary STL is shorter than the 84-byte header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangleCount = view.getUint32(80, true);
  const expectedLength = 84 + triangleCount * 50;
  if (bytes.byteLength !== expectedLength) {
    throw new Error(`binary STL length mismatch: got ${bytes.byteLength}, expected ${expectedLength}`);
  }

  const triangles = [];
  for (let triangleIndex = 0; triangleIndex < triangleCount; triangleIndex += 1) {
    const base = 84 + triangleIndex * 50;
    const readVector = (offset) => [
      view.getFloat32(offset, true),
      view.getFloat32(offset + 4, true),
      view.getFloat32(offset + 8, true),
    ];
    triangles.push({
      normal: readVector(base),
      a: readVector(base + 12),
      b: readVector(base + 24),
      c: readVector(base + 36),
    });
  }
  return triangles;
}

function pointKey(point) {
  return point.map((value) => value.toFixed(6)).join(',');
}

function edgeKey(a, b) {
  return `${pointKey(a)}|${pointKey(b)}`;
}

function unorderedEdgeKey(a, b) {
  const forward = edgeKey(a, b);
  const reverse = edgeKey(b, a);
  return forward < reverse ? forward : reverse;
}

export function validateBinarySTL(data) {
  const errors = [];
  let triangles = [];
  try {
    triangles = parseBinarySTL(data);
  } catch (error) {
    return {
      valid: false,
      errors: [error.message],
      triangleCount: 0,
      manifoldEdgeCount: 0,
      signedVolume: 0,
      bounds: null,
    };
  }

  if (triangles.length === 0) errors.push('STL contains no triangles');

  const unorderedEdges = new Map();
  const directedEdges = new Map();
  let degenerateTriangles = 0;

  for (const [triangleIndex, triangle] of triangles.entries()) {
    const vertices = [triangle.a, triangle.b, triangle.c];
    for (const point of vertices) {
      if (!point.every((value) => Number.isFinite(value))) {
        errors.push(`triangle ${triangleIndex} contains a non-finite coordinate`);
      }
    }

    const normal = triangleNormal(triangle);
    if (Math.hypot(normal[0], normal[1], normal[2]) < 1e-12) degenerateTriangles += 1;

    for (let edgeIndex = 0; edgeIndex < 3; edgeIndex += 1) {
      const a = vertices[edgeIndex];
      const b = vertices[(edgeIndex + 1) % 3];
      const undirected = unorderedEdgeKey(a, b);
      const directed = edgeKey(a, b);
      unorderedEdges.set(undirected, (unorderedEdges.get(undirected) ?? 0) + 1);
      directedEdges.set(directed, (directedEdges.get(directed) ?? 0) + 1);
    }
  }

  if (degenerateTriangles > 0) errors.push(`${degenerateTriangles} degenerate triangles found`);

  let nonManifoldEdges = 0;
  let inconsistentlyOrientedEdges = 0;
  for (const count of unorderedEdges.values()) {
    if (count !== 2) nonManifoldEdges += 1;
  }

  for (const count of directedEdges.values()) {
    if (count > 1) inconsistentlyOrientedEdges += 1;
  }

  const edgePairs = new Map();
  for (const triangle of triangles) {
    const vertices = [triangle.a, triangle.b, triangle.c];
    for (let edgeIndex = 0; edgeIndex < 3; edgeIndex += 1) {
      const a = pointKey(vertices[edgeIndex]);
      const b = pointKey(vertices[(edgeIndex + 1) % 3]);
      const canonical = a < b ? `${a}|${b}` : `${b}|${a}`;
      if (!edgePairs.has(canonical)) edgePairs.set(canonical, { forward: 0, reverse: 0, a, b });
      const record = edgePairs.get(canonical);
      if (a === record.a && b === record.b) record.forward += 1;
      else record.reverse += 1;
    }
  }
  for (const record of edgePairs.values()) {
    if (record.forward + record.reverse === 2 && record.forward !== 1) {
      inconsistentlyOrientedEdges += 1;
    }
  }

  if (nonManifoldEdges > 0) errors.push(`${nonManifoldEdges} non-manifold edge keys found`);
  if (inconsistentlyOrientedEdges > 0) {
    errors.push(`${inconsistentlyOrientedEdges} inconsistently oriented edges found`);
  }

  const volume = signedMeshVolume(triangles);
  if (!(volume > 0)) errors.push(`signed volume is not positive: ${volume}`);

  return {
    valid: errors.length === 0,
    errors,
    triangleCount: triangles.length,
    manifoldEdgeCount: edgePairs.size,
    signedVolume: volume,
    bounds: meshBounds(triangles),
  };
}
