import {
  makeReuleauxArcs,
  sampleReuleaux,
  exactArcArea,
  exactPerimeter,
  barbierPerimeter,
  blaschkeLebesgueArea,
  widthScan,
  translatePoints,
} from '../../src/geometry/reuleaux.js';
import {
  fitPoseInSquare,
  orbitalCenterPath,
  wattsSweptArea,
  wattsUncoveredArea,
  wattsCoverageRatio,
  filletedSquareCoverageRatio,
  filletedSquareArea,
} from '../../src/geometry/orbit.js';
import { prepareCanvas, drawPolygon, drawSegment, drawLabel, toScreen } from './canvas-utils.js';
import { exportRollerSTL, exportRollerSVG, exportFrameSVG, exportTraySVG } from './exporters.js';

const inputs = {
  width: document.querySelector('#width'),
  sides: document.querySelector('#sides'),
  thickness: document.querySelector('#thickness'),
  clearance: document.querySelector('#clearance'),
  vertexFillet: document.querySelector('#vertexFillet'),
  cornerFillet: document.querySelector('#cornerFillet'),
  segmentsPerArc: document.querySelector('#segmentsPerArc'),
};

const canvases = {
  width: document.querySelector('#widthCanvas'),
  rolling: document.querySelector('#rollingCanvas'),
  orbital: document.querySelector('#orbitalCanvas'),
};

const statsOutput = document.querySelector('#mathStats');
const constraintOutput = document.querySelector('#constraintStatus');
let cached = null;
let cacheKey = '';

function numericInput(input, fallback) {
  const value = Number(input.value);
  return Number.isFinite(value) ? value : fallback;
}

function state() {
  return {
    width: numericInput(inputs.width, 60),
    sides: Number(inputs.sides.value),
    thickness: numericInput(inputs.thickness, 12),
    clearance: numericInput(inputs.clearance, 0.4),
    vertexFillet: numericInput(inputs.vertexFillet, 0),
    cornerFillet: numericInput(inputs.cornerFillet, 0.8),
    segmentsPerArc: Math.max(16, Math.round(numericInput(inputs.segmentsPerArc, 48))),
  };
}

function model(current) {
  const key = JSON.stringify([current.width, current.sides]);
  if (key !== cacheKey) {
    const arcs = makeReuleauxArcs(current.width, current.sides);
    cached = {
      arcs,
      scan: widthScan(arcs, 360),
      perimeter: exactPerimeter(arcs),
      area: exactArcArea(arcs),
      centerPath: orbitalCenterPath(arcs, 192),
    };
    cacheKey = key;
  }
  return cached;
}

function scaleFor(canvasState, worldWidth, margin = 34) {
  return Math.min((canvasState.width - margin * 2) / worldWidth, (canvasState.height - margin * 2) / worldWidth);
}

function drawSquare(context, half, centerX, centerY, scale, stroke = '#334155') {
  context.save();
  context.strokeStyle = stroke;
  context.lineWidth = 2;
  context.strokeRect(centerX - half * scale, centerY - half * scale, half * 2 * scale, half * 2 * scale);
  context.restore();
}

function drawWidthStudio(time, current, cachedModel) {
  const view = prepareCanvas(canvases.width);
  const { context, width, height } = view;
  const centerX = width / 2;
  const centerY = height / 2 + 8;
  const scale = scaleFor(view, current.width * 1.35);
  const angle = time * 0.00055;
  const pose = fitPoseInSquare(cachedModel.arcs, angle);
  const points = sampleReuleaux(pose.arcs, 96);
  const half = current.width / 2;

  drawSegment(context, { x: -current.width * 0.68, y: -half }, { x: current.width * 0.68, y: -half }, centerX, centerY, scale, { stroke: '#0f766e', lineWidth: 5 });
  drawSegment(context, { x: -current.width * 0.68, y: half }, { x: current.width * 0.68, y: half }, centerX, centerY, scale, { stroke: '#0f766e', lineWidth: 5 });
  drawPolygon(context, points, centerX, centerY, scale, { fill: 'rgba(59, 130, 246, 0.28)', stroke: '#1d4ed8', lineWidth: 2 });
  drawSquare(context, half, centerX, centerY, scale, 'rgba(15, 118, 110, 0.35)');
  drawLabel(context, `fixed jaw separation = ${current.width.toFixed(2)} mm`, 16, 22, '#0f766e');
  drawLabel(context, `rotation ${((angle * 180) / Math.PI % 360).toFixed(1)}°`, 16, 40);
  drawLabel(context, `support-width deviation ${cachedModel.scan.maxDeviation.toExponential(2)} mm`, 16, height - 16);
}

function drawRollingStudio(time, current, cachedModel) {
  const view = prepareCanvas(canvases.rolling);
  const { context, width, height } = view;
  const centerX = width / 2;
  const centerY = height / 2 + 10;
  const scale = scaleFor(view, current.width * 1.9);
  const half = current.width / 2;
  const travel = Math.sin(time * 0.00065) * current.width * 0.52;
  const rotation = -travel / half;
  const pose = fitPoseInSquare(cachedModel.arcs, rotation);
  const localPoints = sampleReuleaux(pose.arcs, 80);
  const points = translatePoints(localPoints, travel, 0);

  drawSegment(context, { x: -current.width * 0.9, y: -half }, { x: current.width * 0.9, y: -half }, centerX, centerY, scale, { stroke: '#57534e', lineWidth: 8 });
  drawPolygon(context, points, centerX, centerY, scale, { fill: 'rgba(14, 165, 233, 0.28)', stroke: '#0369a1', lineWidth: 2 });
  drawSegment(context, { x: -current.width * 0.9, y: half }, { x: current.width * 0.9, y: half }, centerX, centerY, scale, { stroke: '#b45309', lineWidth: 6 });
  drawSegment(context, { x: -current.width * 0.9, y: half + 2.2 }, { x: current.width * 0.9, y: half + 2.2 }, centerX, centerY, scale, { stroke: '#78350f', lineWidth: 2, dash: [5, 4] });
  drawLabel(context, 'parallel rails stay parallel: support height is constant', 16, 22, '#57534e');
  drawLabel(context, `Barbier rolling distance per turn = πw = ${(Math.PI * current.width).toFixed(2)} mm`, 16, height - 16, '#78350f');
}

function drawOrbitalStudio(time, current, cachedModel) {
  const view = prepareCanvas(canvases.orbital);
  const { context, width, height } = view;
  const centerX = width / 2;
  const centerY = height / 2 + 5;
  const scale = scaleFor(view, current.width * 1.28);
  const half = current.width / 2;
  const angle = time * 0.00048;

  context.save();
  context.fillStyle = '#f8fafc';
  context.fillRect(centerX - half * scale, centerY - half * scale, current.width * scale, current.width * scale);
  context.restore();

  for (let index = 0; index < 24; index += 1) {
    const ghost = fitPoseInSquare(cachedModel.arcs, (index / 24) * Math.PI * 2);
    drawPolygon(context, sampleReuleaux(ghost.arcs, 40), centerX, centerY, scale, {
      fill: 'rgba(37, 99, 235, 0.025)',
      stroke: 'rgba(37, 99, 235, 0.08)',
      lineWidth: 0.7,
    });
  }

  context.save();
  context.strokeStyle = '#dc2626';
  context.lineWidth = 1.4;
  context.beginPath();
  cachedModel.centerPath.forEach((point, index) => {
    const screen = toScreen(point, centerX, centerY, scale);
    if (index === 0) context.moveTo(screen.x, screen.y);
    else context.lineTo(screen.x, screen.y);
  });
  context.closePath();
  context.stroke();
  context.restore();

  const pose = fitPoseInSquare(cachedModel.arcs, angle);
  drawPolygon(context, sampleReuleaux(pose.arcs, 96), centerX, centerY, scale, {
    fill: 'rgba(37, 99, 235, 0.22)',
    stroke: '#1d4ed8',
    lineWidth: 2,
  });
  const centre = toScreen(pose.translation, centerX, centerY, scale);
  context.fillStyle = '#dc2626';
  context.beginPath();
  context.arc(centre.x, centre.y, 3, 0, Math.PI * 2);
  context.fill();
  drawSquare(context, half, centerX, centerY, scale, '#0f172a');
  drawLabel(context, 'square pocket, exact contact-constrained pose', 16, 22);
  drawLabel(context, `Watts sharp-square swept coverage = ${(wattsCoverageRatio() * 100).toFixed(2)}%`, 16, height - 16, '#9f1239');
}

function updateStats(current, cachedModel) {
  const barbier = barbierPerimeter(current.width);
  const idealTriangleArea = blaschkeLebesgueArea(current.width);
  const pocketSide = current.width + 2 * current.clearance;
  const cornerRadius = Math.min(current.cornerFillet, pocketSide / 2);
  const rows = [
    ['support widths', `${cachedModel.scan.min.toFixed(9)} … ${cachedModel.scan.max.toFixed(9)} mm`],
    ['Barbier perimeter', `${cachedModel.perimeter.toFixed(9)} mm = πw ${barbier.toFixed(9)} mm`],
    ['Reuleaux area', `${cachedModel.area.toFixed(6)} mm²`],
    ['Blaschke-Lebesgue triangle minimum', `${idealTriangleArea.toFixed(6)} mm²`],
    ['Watts swept area in sharp square', `${wattsSweptArea(current.width).toFixed(6)} mm² (${(wattsCoverageRatio() * 100).toFixed(4)}%)`],
    ['uncovered four-corner sliver area', `${wattsUncoveredArea(current.width).toFixed(6)} mm²`],
    ['filleted pocket area', `${filletedSquareArea(pocketSide, cornerRadius).toFixed(6)} mm²`],
    ['exact corner-fillet coverage ratio', `${(filletedSquareCoverageRatio(pocketSide, cornerRadius) * 100).toFixed(6)}%`],
  ];
  statsOutput.innerHTML = rows.map(([name, value]) => `<div><span>${name}</span><strong>${value}</strong></div>`).join('');

  const clearanceOk = current.clearance >= 0.35;
  const widthOk = current.width > 0 && current.width + 2 * current.clearance + 24 <= 180;
  constraintOutput.textContent = [
    clearanceOk ? 'PASS clearance ≥ 0.35 mm' : 'FAIL clearance below 0.35 mm',
    widthOk ? 'PASS default frame footprint within 180 mm bed' : 'CHECK footprint for selected width',
    current.vertexFillet > 0 ? 'note: vertex fillet is a printability approximation; exact math uses fillet 0' : 'exact unfilleted Reuleaux geometry active',
  ].join(' · ');
  constraintOutput.classList.toggle('warning', !clearanceOk || !widthOk);
}

function frame(time) {
  const current = state();
  const cachedModel = model(current);
  drawWidthStudio(time, current, cachedModel);
  drawRollingStudio(time, current, cachedModel);
  drawOrbitalStudio(time, current, cachedModel);
  updateStats(current, cachedModel);
  requestAnimationFrame(frame);
}

for (const input of Object.values(inputs)) {
  input.addEventListener('input', () => {
    cacheKey = '';
  });
}

document.querySelector('#exportStl').addEventListener('click', () => exportRollerSTL(state()));
document.querySelector('#exportRollerSvg').addEventListener('click', () => exportRollerSVG(state()));
document.querySelector('#exportFrameSvg').addEventListener('click', () => exportFrameSVG(state()));
document.querySelector('#exportTraySvg').addEventListener('click', () => exportTraySVG(state()));

requestAnimationFrame(frame);
