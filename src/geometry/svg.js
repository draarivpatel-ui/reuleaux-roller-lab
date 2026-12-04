import { polygonBounds } from './reuleaux.js';

function number(value) {
  const fixed = value.toFixed(3);
  return fixed === '-0.000' ? '0.000' : fixed;
}

function xmlEscape(text) {
  return String(text)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function svgDocument({ width, height, body }) {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" width="${number(width)}mm" height="${number(height)}mm" viewBox="0 0 ${number(width)} ${number(height)}" version="1.1">`,
    '  <desc>Deterministic parametric template generated locally by reuleaux-roller-lab</desc>',
    body,
    '</svg>',
    '',
  ].join('\n');
}

function pathFromPoints(points, offsetX, offsetY) {
  const commands = points.map((point, index) => {
    const command = index === 0 ? 'M' : 'L';
    return `${command}${number(point.x + offsetX)} ${number(point.y + offsetY)}`;
  });
  return `${commands.join(' ')} Z`;
}

export function svgRollerTemplate(points, { label = 'Reuleaux roller', margin = 5 } = {}) {
  const bounds = polygonBounds(points);
  const width = bounds.maxX - bounds.minX + margin * 2;
  const height = bounds.maxY - bounds.minY + margin * 2;
  const offsetX = margin - bounds.minX;
  const offsetY = margin - bounds.minY;
  const path = pathFromPoints(points, offsetX, offsetY);
  const body = [
    `  <g id="roller-outline" fill="none" stroke="#111111" stroke-width="0.2" vector-effect="non-scaling-stroke">`,
    `    <path d="${path}"/>`,
    '  </g>',
    `  <text x="${number(margin)}" y="${number(margin)}" font-family="monospace" font-size="3" fill="#333333">${xmlEscape(label)}</text>`,
  ].join('\n');
  return svgDocument({ width, height, body });
}

export function svgSquarePocketTemplate({
  outerSide,
  innerSide,
  cornerRadius = 0,
  margin = 5,
  label = 'Square pocket frame',
}) {
  const width = outerSide + margin * 2;
  const height = outerSide + margin * 2;
  const outerX = margin;
  const innerX = margin + (outerSide - innerSide) / 2;
  const radius = Math.min(cornerRadius, innerSide / 2);
  const body = [
    '  <g id="square-pocket-frame" fill="none" stroke="#111111" stroke-width="0.2">',
    `    <rect x="${number(outerX)}" y="${number(outerX)}" width="${number(outerSide)}" height="${number(outerSide)}"/>`,
    `    <rect x="${number(innerX)}" y="${number(innerX)}" width="${number(innerSide)}" height="${number(innerSide)}" rx="${number(radius)}"/>`,
    '  </g>',
    `  <text x="${number(margin)}" y="${number(margin)}" font-family="monospace" font-size="3" fill="#333333">${xmlEscape(label)}</text>`,
  ].join('\n');
  return svgDocument({ width, height, body });
}

export function svgTrayTemplate({
  length,
  width,
  channelWidth,
  margin = 5,
  label = 'Parallel-rail rolling tray',
}) {
  const documentWidth = length + margin * 2;
  const documentHeight = width + margin * 2;
  const railWidth = (width - channelWidth) / 2;
  const body = [
    '  <g id="rolling-tray-footprint" fill="none" stroke="#111111" stroke-width="0.2">',
    `    <rect x="${number(margin)}" y="${number(margin)}" width="${number(length)}" height="${number(width)}"/>`,
    `    <rect x="${number(margin)}" y="${number(margin)}" width="${number(length)}" height="${number(railWidth)}" fill="#eeeeee"/>`,
    `    <rect x="${number(margin)}" y="${number(margin + width - railWidth)}" width="${number(length)}" height="${number(railWidth)}" fill="#eeeeee"/>`,
    `    <line x1="${number(margin)}" y1="${number(margin + railWidth)}" x2="${number(margin + length)}" y2="${number(margin + railWidth)}" stroke-dasharray="2 1"/>`,
    `    <line x1="${number(margin)}" y1="${number(margin + width - railWidth)}" x2="${number(margin + length)}" y2="${number(margin + width - railWidth)}" stroke-dasharray="2 1"/>`,
    '  </g>',
    `  <text x="${number(margin)}" y="${number(margin)}" font-family="monospace" font-size="3" fill="#333333">${xmlEscape(label)}</text>`,
  ].join('\n');
  return svgDocument({ width: documentWidth, height: documentHeight, body });
}
