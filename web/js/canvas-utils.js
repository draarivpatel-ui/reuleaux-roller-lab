export function prepareCanvas(canvas) {
  const ratio = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(320, rect.width);
  const height = Math.max(260, rect.height);
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext('2d');
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  return { context, width, height };
}

export function toScreen(point, centerX, centerY, scale) {
  return {
    x: centerX + point.x * scale,
    y: centerY - point.y * scale,
  };
}

export function tracePolygon(context, points, centerX, centerY, scale) {
  points.forEach((point, index) => {
    const screen = toScreen(point, centerX, centerY, scale);
    if (index === 0) context.moveTo(screen.x, screen.y);
    else context.lineTo(screen.x, screen.y);
  });
  context.closePath();
}

export function drawPolygon(context, points, centerX, centerY, scale, { fill, stroke, lineWidth = 1.5 }) {
  context.beginPath();
  tracePolygon(context, points, centerX, centerY, scale);
  if (fill) {
    context.fillStyle = fill;
    context.fill();
  }
  if (stroke) {
    context.strokeStyle = stroke;
    context.lineWidth = lineWidth;
    context.stroke();
  }
}

export function drawSegment(context, a, b, centerX, centerY, scale, style = {}) {
  const sa = toScreen(a, centerX, centerY, scale);
  const sb = toScreen(b, centerX, centerY, scale);
  context.save();
  context.strokeStyle = style.stroke ?? '#64748b';
  context.lineWidth = style.lineWidth ?? 1;
  if (style.dash) context.setLineDash(style.dash);
  context.beginPath();
  context.moveTo(sa.x, sa.y);
  context.lineTo(sb.x, sb.y);
  context.stroke();
  context.restore();
}

export function drawLabel(context, text, x, y, color = '#334155') {
  context.save();
  context.fillStyle = color;
  context.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  context.fillText(text, x, y);
  context.restore();
}
