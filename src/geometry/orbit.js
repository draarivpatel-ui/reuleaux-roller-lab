import {
  rotateArcs,
  translateArcs,
  supportExtents,
  sampleReuleaux,
  rotatePoints,
  translatePoints,
} from './reuleaux.js';

export const WATTS_COVERAGE_COEFFICIENT = 2 * Math.sqrt(3) + Math.PI / 6 - 3;

export function wattsSweptArea(width) {
  return WATTS_COVERAGE_COEFFICIENT * width * width;
}

export function wattsCoverageRatio() {
  return WATTS_COVERAGE_COEFFICIENT;
}

export function wattsUncoveredArea(width) {
  return width * width - wattsSweptArea(width);
}

export function cornerFilletRemovedArea(cornerRadius) {
  if (!Number.isFinite(cornerRadius) || cornerRadius < 0) {
    throw new RangeError('cornerRadius must be a non-negative finite number');
  }
  return (1 - Math.PI / 4) * cornerRadius * cornerRadius;
}

export function filletedSquareArea(side, cornerRadius) {
  if (!Number.isFinite(side) || side <= 0) {
    throw new RangeError('side must be a positive finite number');
  }
  if (cornerRadius > side / 2) {
    throw new RangeError('cornerRadius must not exceed half the square side');
  }
  return side * side - 4 * cornerFilletRemovedArea(cornerRadius);
}

export function filletedSquareCoverageRatio(side, cornerRadius) {
  return filletedSquareArea(side, cornerRadius) / (side * side);
}

export function fitPoseInSquare(arcs, rotationAngle) {
  const rotated = rotateArcs(arcs, rotationAngle);
  const x = supportExtents(rotated, 0);
  const y = supportExtents(rotated, Math.PI / 2);
  const dx = -(x.min + x.max) / 2;
  const dy = -(y.min + y.max) / 2;
  return {
    rotationAngle,
    translation: { x: dx, y: dy },
    arcs: translateArcs(rotated, dx, dy),
    horizontalWidth: x.max - x.min,
    verticalWidth: y.max - y.min,
  };
}

export function orbitalCenterPath(arcs, steps = 240) {
  const path = [];
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    path.push(fitPoseInSquare(arcs, angle).translation);
  }
  return path;
}

export function posedPolygon(points, rotationAngle, translation) {
  return translatePoints(rotatePoints(points, rotationAngle), translation.x, translation.y);
}

export function posedArcPolygon(arcs, rotationAngle, segmentsPerArc = 96) {
  const pose = fitPoseInSquare(arcs, rotationAngle);
  return {
    pose,
    points: sampleReuleaux(pose.arcs, segmentsPerArc),
  };
}

export function orbitalSweepSamples(arcs, steps = 240, segmentsPerArc = 64) {
  const samples = [];
  for (let step = 0; step < steps; step += 1) {
    const angle = (step / steps) * Math.PI * 2;
    samples.push(posedArcPolygon(arcs, angle, segmentsPerArc));
  }
  return samples;
}
