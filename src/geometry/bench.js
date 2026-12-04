import { reuleauxPolygon } from './reuleaux.js';
import { extrudePolygonZ, extrudeProfileX, rectangularRingMesh, meshBounds, signedMeshVolume } from './mesh.js';

export const DEFAULT_BENCH_PARAMETERS = Object.freeze({
  width: 60,
  thickness: 12,
  clearance: 0.4,
  wall: 12,
  frameThickness: 5,
  trayBaseThickness: 4,
  trayRailWidth: 8,
  trayRailHeight: 8,
  segmentsPerArc: 48,
  vertexFillet: 0,
  bedLimit: 180,
});

export function trayDimensions({
  width = DEFAULT_BENCH_PARAMETERS.width,
  clearance = DEFAULT_BENCH_PARAMETERS.clearance,
  railWidth = DEFAULT_BENCH_PARAMETERS.trayRailWidth,
} = {}) {
  const channelWidth = width + 2 * clearance;
  return {
    length: 2.4 * width + 18,
    width: channelWidth + 2 * railWidth,
    channelWidth,
  };
}

export function frameDimensions({
  width = DEFAULT_BENCH_PARAMETERS.width,
  clearance = DEFAULT_BENCH_PARAMETERS.clearance,
  wall = DEFAULT_BENCH_PARAMETERS.wall,
} = {}) {
  const innerSide = width + 2 * clearance;
  return {
    innerSide,
    outerSide: innerSide + 2 * wall,
  };
}

export function rollerMesh({
  width = DEFAULT_BENCH_PARAMETERS.width,
  sides = 3,
  thickness = DEFAULT_BENCH_PARAMETERS.thickness,
  segmentsPerArc = DEFAULT_BENCH_PARAMETERS.segmentsPerArc,
  vertexFillet = DEFAULT_BENCH_PARAMETERS.vertexFillet,
} = {}) {
  const outline = reuleauxPolygon({ width, sides, segmentsPerArc, filletRadius: vertexFillet });
  return extrudePolygonZ(outline, thickness, 0);
}

export function rollingTrayMesh({
  width = DEFAULT_BENCH_PARAMETERS.width,
  clearance = DEFAULT_BENCH_PARAMETERS.clearance,
  railWidth = DEFAULT_BENCH_PARAMETERS.trayRailWidth,
  railHeight = DEFAULT_BENCH_PARAMETERS.trayRailHeight,
  baseThickness = DEFAULT_BENCH_PARAMETERS.trayBaseThickness,
} = {}) {
  const dimensions = trayDimensions({ width, clearance, railWidth });
  const halfWidth = dimensions.width / 2;
  const profile = [
    { y: -halfWidth, z: 0 },
    { y: halfWidth, z: 0 },
    { y: halfWidth, z: baseThickness + railHeight },
    { y: halfWidth - railWidth, z: baseThickness + railHeight },
    { y: halfWidth - railWidth, z: baseThickness },
    { y: -halfWidth + railWidth, z: baseThickness },
    { y: -halfWidth + railWidth, z: baseThickness + railHeight },
    { y: -halfWidth, z: baseThickness + railHeight },
  ];
  return extrudeProfileX(profile, dimensions.length);
}

export function squarePocketFrameMesh({
  width = DEFAULT_BENCH_PARAMETERS.width,
  clearance = DEFAULT_BENCH_PARAMETERS.clearance,
  wall = DEFAULT_BENCH_PARAMETERS.wall,
  thickness = DEFAULT_BENCH_PARAMETERS.frameThickness,
} = {}) {
  const dimensions = frameDimensions({ width, clearance, wall });
  return rectangularRingMesh({
    outerSide: dimensions.outerSide,
    innerSide: dimensions.innerSide,
    thickness,
  });
}

export function benchMeshes(parameters = {}) {
  const merged = { ...DEFAULT_BENCH_PARAMETERS, ...parameters };
  return {
    triangleRoller: rollerMesh({ ...merged, sides: 3 }),
    pentagonRoller: rollerMesh({ ...merged, sides: 5 }),
    rollingTray: rollingTrayMesh(merged),
    squarePocketFrame: squarePocketFrameMesh(merged),
  };
}

export function validateBenchConstraints(parameters = {}) {
  const merged = { ...DEFAULT_BENCH_PARAMETERS, ...parameters };
  const errors = [];
  if (merged.clearance < 0.35) {
    errors.push(`FDM clearance ${merged.clearance}mm is below 0.35mm`);
  }
  if (merged.wall < 2.4) {
    errors.push(`frame structural wall ${merged.wall}mm is below 2.4mm`);
  }
  if (merged.width <= 0 || merged.thickness <= 0) {
    errors.push('width and thickness must be positive');
  }

  const meshes = benchMeshes(merged);
  for (const [name, mesh] of Object.entries(meshes)) {
    const bounds = meshBounds(mesh);
    if (bounds.sizeX > merged.bedLimit + 1e-9 || bounds.sizeY > merged.bedLimit + 1e-9) {
      errors.push(
        `${name} footprint ${bounds.sizeX.toFixed(3)}x${bounds.sizeY.toFixed(3)}mm exceeds ${merged.bedLimit}mm bed limit`,
      );
    }
    const volume = signedMeshVolume(mesh);
    if (!(volume > 0)) errors.push(`${name} signed volume is not positive: ${volume}`);
  }

  return {
    valid: errors.length === 0,
    errors,
    dimensions: {
      tray: trayDimensions(merged),
      frame: frameDimensions(merged),
    },
  };
}
