export type PlotView = { zoom: number; x: number; y: number };

export const fullPlot: PlotView = { zoom: 1, x: 0, y: 0 };
export const maxPlotZoom = 64;
export const plotArea = { left: 84, top: 34, width: 426, height: 166 };

function boundedView(zoom: number, x: number, y: number): PlotView {
  const limit = 1 - 1 / zoom;
  return { zoom, x: Math.max(0, Math.min(limit, x)), y: Math.max(0, Math.min(limit, y)) };
}

export function zoomPlot(view: PlotView, factor: number, anchorX = .5, anchorY = .5): PlotView {
  const zoom = Math.max(1, Math.min(maxPlotZoom, view.zoom * factor));
  const shift = 1 / view.zoom - 1 / zoom;
  // One fractional range applies to both axes, regardless of their units.
  return boundedView(zoom, view.x + anchorX * shift, view.y + anchorY * shift);
}

export function panPlot(view: PlotView, dx: number, dy: number): PlotView {
  return boundedView(view.zoom, view.x - dx / (plotArea.width * view.zoom),
    view.y + dy / (plotArea.height * view.zoom));
}

export function zoomTicks(min: number, max: number): number[] {
  const desired = (max - min) / 4;
  if (!(desired > 0) || !Number.isFinite(desired)) return [min];
  const order = 10 ** Math.floor(Math.log10(desired));
  const step = ([1, 2, 2.5, 5, 10].find(n => n * order >= desired) ?? 10) * order;
  if (!(step > 0) || !Number.isFinite(step)) return [min];
  const first = Math.ceil(min / step - 1e-9);
  const last = Math.floor(max / step + 1e-9);
  return Array.from({ length: Math.min(6, Math.max(0, last - first + 1)) }, (_, i) => (first + i) * step);
}
