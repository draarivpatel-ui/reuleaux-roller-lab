import { reuleauxPolygon } from '../../src/geometry/reuleaux.js';
import { rollerMesh, trayDimensions, frameDimensions } from '../../src/geometry/bench.js';
import { encodeBinarySTL } from '../../src/geometry/stl.js';
import { svgRollerTemplate, svgSquarePocketTemplate, svgTrayTemplate } from '../../src/geometry/svg.js';

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRollerSTL(state) {
  const mesh = rollerMesh({
    width: state.width,
    sides: state.sides,
    thickness: state.thickness,
    segmentsPerArc: state.segmentsPerArc,
    vertexFillet: state.vertexFillet,
  });
  const data = encodeBinarySTL(mesh);
  downloadBlob(
    `reuleaux-${state.sides}-roller-w${state.width}-t${state.thickness}.stl`,
    new Blob([data], { type: 'model/stl' }),
  );
}

export function exportRollerSVG(state) {
  const outline = reuleauxPolygon({
    width: state.width,
    sides: state.sides,
    segmentsPerArc: Math.max(96, state.segmentsPerArc),
    filletRadius: state.vertexFillet,
  });
  const svg = svgRollerTemplate(outline, {
    label: `Reuleaux ${state.sides}-roller w=${state.width} mm`,
  });
  downloadBlob(`reuleaux-${state.sides}-template-w${state.width}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
}

export function exportFrameSVG(state) {
  const dimensions = frameDimensions({ width: state.width, clearance: state.clearance, wall: 12 });
  const svg = svgSquarePocketTemplate({
    ...dimensions,
    cornerRadius: state.vertexFillet,
    label: `Square pocket frame w=${state.width} mm clearance=${state.clearance} mm`,
  });
  downloadBlob(`square-pocket-frame-w${state.width}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
}

export function exportTraySVG(state) {
  const dimensions = trayDimensions({ width: state.width, clearance: state.clearance, railWidth: 8 });
  const svg = svgTrayTemplate({
    ...dimensions,
    label: `Parallel-rail tray w=${state.width} mm clearance=${state.clearance} mm`,
  });
  downloadBlob(`rolling-tray-w${state.width}.svg`, new Blob([svg], { type: 'image/svg+xml' }));
}
