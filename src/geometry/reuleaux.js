export const TAU = Math.PI * 2;

export function positiveModulo(value, modulus) {
  return ((value % modulus) + modulus) % modulus;
}

export function regularVertices(sides, width) {
  validateReuleauxInput(width, sides);
  const circumradius = width / (2 * Math.cos(Math.PI / (2 * sides)));
  return Array.from({ length: sides }, (_, index) => {
    const angle = Math.PI / 2 + (index * TAU) / sides;
    return {
      x: circumradius * Math.cos(angle),
      y: circumradius * Math.sin(angle),
    };
  });
}

export function validateReuleauxInput(width, sides) {
  if (!Number.isFinite(width) || width <= 0) {
    throw new RangeError('width must be a positive finite number');
  }
  if (!Number.isInteger(sides) || sides < 3 || sides % 2 === 0) {
    throw new RangeError('sides must be an odd integer greater than or equal to 3');
  }
}

export function makeReuleauxArcs(width = 60, sides = 3) {
  validateReuleauxInput(width, sides);
  const vertices = regularVertices(sides, width);
  const skip = (sides - 1) / 2;
  const expectedSweep = Math.PI / sides;

  return vertices.map((center, index) => {
    const startVertex = vertices[(index + skip) % sides];
    const endVertex = vertices[(index + skip + 1) % sides];
    const startAngle = Math.atan2(startVertex.y - center.y, startVertex.x - center.x);
    const rawEndAngle = Math.atan2(endVertex.y - center.y, endVertex.x - center.x);
    const sweep = positiveModulo(rawEndAngle - startAngle, TAU);

    if (Math.abs(sweep - expectedSweep) > 1e-9) {
      throw new Error(`invalid Reuleaux arc sweep: got ${sweep}, expected ${expectedSweep}`);
    }

    return {
      center,
      radius: width,
      startAngle,
      endAngle: startAngle + sweep,
      startVertex,
      endVertex,
    };
  });
}

export function pointOnArc(arc, angle) {
  return {
    x: arc.center.x + arc.radius * Math.cos(angle),
    y: arc.center.y + arc.radius * Math.sin(angle),
  };
}

export function sampleArc(arc, segments, includeEnd = false) {
  if (!Number.isInteger(segments) || segments < 2) {
    throw new RangeError('segments must be an integer greater than or equal to 2');
  }
  const count = includeEnd ? segments + 1 : segments;
  const points = [];
  for (let step = 0; step < count; step += 1) {
    const t = step / segments;
    points.push(pointOnArc(arc, arc.startAngle + (arc.endAngle - arc.startAngle) * t));
  }
  return points;
}

export function sampleReuleaux(arcs, segmentsPerArc = 64) {
  return arcs.flatMap((arc) => sampleArc(arc, segmentsPerArc, false));
}

function quadraticPoint(a, control, b, t) {
  const u = 1 - t;
  return {
    x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
    y: u * u * a.y + 2 * u * t * control.y + t * t * b.y,
  };
}

export function applyApproximateVertexFillet(points, filletRadius, sides, segmentsPerArc, width) {
  if (!Number.isFinite(filletRadius) || filletRadius < 0) {
    throw new RangeError('filletRadius must be a non-negative finite number');
  }
  if (filletRadius === 0) return points.map((point) => ({ ...point }));

  const count = points.length;
  const result = points.map((point) => ({ ...point }));
  const nominalStep = (width * Math.PI) / (sides * segmentsPerArc);
  const span = Math.max(
    2,
    Math.min(Math.floor(segmentsPerArc / 3), Math.ceil((filletRadius * 2.2) / nominalStep)),
  );

  for (let vertex = 0; vertex < sides; vertex += 1) {
    const centerIndex = vertex * segmentsPerArc;
    const beforeIndex = positiveModulo(centerIndex - span, count);
    const afterIndex = (centerIndex + span) % count;
    const before = points[beforeIndex];
    const control = points[centerIndex];
    const after = points[afterIndex];

    for (let offset = -span; offset <= span; offset += 1) {
      const targetIndex = positiveModulo(centerIndex + offset, count);
      const t = (offset + span) / (2 * span);
      result[targetIndex] = quadraticPoint(before, control, after, t);
    }
  }

  return result;
}

export function reuleauxPolygon({
  width = 60,
  sides = 3,
  segmentsPerArc = 64,
  filletRadius = 0,
} = {}) {
  const arcs = makeReuleauxArcs(width, sides);
  const sampled = sampleReuleaux(arcs, segmentsPerArc);
  return applyApproximateVertexFillet(sampled, filletRadius, sides, segmentsPerArc, width);
}

function angleOnArc(angle, arc, tolerance = 1e-10) {
  const sweep = arc.endAngle - arc.startAngle;
  const relative = positiveModulo(angle - arc.startAngle, TAU);
  return relative <= sweep + tolerance || Math.abs(relative - TAU) <= tolerance;
}

function projectedExtreme(arcs, direction) {
  const ux = Math.cos(direction);
  const uy = Math.sin(direction);
  let best = -Infinity;

  for (const arc of arcs) {
    const candidates = [pointOnArc(arc, arc.startAngle), pointOnArc(arc, arc.endAngle)];
    if (angleOnArc(direction, arc)) candidates.push(pointOnArc(arc, direction));
    for (const point of candidates) {
      const projection = point.x * ux + point.y * uy;
      if (projection > best) best = projection;
    }
  }

  return best;
}

export function supportExtents(arcs, direction) {
  return {
    max: projectedExtreme(arcs, direction),
    min: -projectedExtreme(arcs, direction + Math.PI),
  };
}

export function widthAtDirection(arcs, direction) {
  const extents = supportExtents(arcs, direction);
  return extents.max - extents.min;
}

export function widthScan(arcs, steps = 720) {
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  for (let step = 0; step < steps; step += 1) {
    const width = widthAtDirection(arcs, (step / steps) * Math.PI);
    min = Math.min(min, width);
    max = Math.max(max, width);
    sum += width;
  }
  return {
    min,
    max,
    mean: sum / steps,
    maxDeviation: Math.max(Math.abs(max - arcs[0].radius), Math.abs(min - arcs[0].radius)),
  };
}

export function exactArcArea(arcs) {
  let integral = 0;
  for (const arc of arcs) {
    const a = arc.startAngle;
    const b = arc.endAngle;
    const sweep = b - a;
    integral +=
      arc.radius *
        (arc.center.x * (Math.sin(b) - Math.sin(a)) - arc.center.y * (Math.cos(b) - Math.cos(a))) +
      arc.radius * arc.radius * sweep;
  }
  return integral / 2;
}

export function exactPerimeter(arcs) {
  return arcs.reduce((sum, arc) => sum + arc.radius * (arc.endAngle - arc.startAngle), 0);
}

export function barbierPerimeter(width) {
  return Math.PI * width;
}

export function blaschkeLebesgueArea(width) {
  return 0.5 * (Math.PI - Math.sqrt(3)) * width * width;
}

export function polygonArea(points) {
  let sum = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    const next = points[(index + 1) % points.length];
    sum += current.x * next.y - next.x * current.y;
  }
  return sum / 2;
}

export function polygonBounds(points) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

export function rotatePoint(point, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: point.x * c - point.y * s,
    y: point.x * s + point.y * c,
  };
}

export function rotateArcs(arcs, angle) {
  return arcs.map((arc) => ({
    ...arc,
    center: rotatePoint(arc.center, angle),
    startVertex: rotatePoint(arc.startVertex, angle),
    endVertex: rotatePoint(arc.endVertex, angle),
    startAngle: arc.startAngle + angle,
    endAngle: arc.endAngle + angle,
  }));
}

export function translateArcs(arcs, dx, dy) {
  return arcs.map((arc) => ({
    ...arc,
    center: { x: arc.center.x + dx, y: arc.center.y + dy },
    startVertex: { x: arc.startVertex.x + dx, y: arc.startVertex.y + dy },
    endVertex: { x: arc.endVertex.x + dx, y: arc.endVertex.y + dy },
  }));
}

export function translatePoints(points, dx, dy) {
  return points.map((point) => ({ x: point.x + dx, y: point.y + dy }));
}

export function rotatePoints(points, angle) {
  return points.map((point) => rotatePoint(point, angle));
}
