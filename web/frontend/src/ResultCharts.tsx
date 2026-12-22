import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import type { Json } from "./api";
import { t as tr } from "./i18n";
import { available, fields, format, number, records, type Fields } from "./reportValues";
import { OperatingReadout, Readout } from "./ResultReadouts";
import { fullPlot, maxPlotZoom, panPlot, plotArea, zoomPlot, zoomTicks, type PlotView } from "./plotViewport";

const signals: Record<string, string> = {
  switch_node_voltage_v: "v_sw [V]", inductor_current_a: "i_L [A]", capacitor_current_a: "i_C [A]",
  output_voltage_v: "v_o [V]", switch_current_a: "i_sw [A]", diode_current_a: "i_D [A]",
  input_source_current_a: "i_in [A]", inductor_voltage_v: "v_L [V]", vox_voltage_v: "Vox [V]",
  output_ripple_v: "Δv_o [V]", gate_s1: "Gate S1", gate_s2: "Gate S2", gate_s3: "Gate S3", gate_s4: "Gate S4",
};
const ticks = [0, 0.25, 0.5, 0.75, 1];
const waveLeft = 175, waveWidth = 525;

// The time axis can be nonuniform. Always read an actual sample.
function nearestSample(times: number[], time: number) {
  let left = 0, right = times.length - 1;
  while (left < right) {
    const mid = Math.floor((left + right) / 2);
    if (times[mid] < time) left = mid + 1;
    else right = mid;
  }
  return left > 0 && time - times[left - 1] <= times[left] - time ? left - 1 : left;
}

function numericSeries(values: Json | undefined): values is number[] {
  return Array.isArray(values) && values.every(Number.isFinite);
}

function waveform(samples: Fields) {
  const times = samples.time_s;
  if (!numericSeries(times) || times.length < 2 || times.some((t, i) => i && t < times[i - 1])) return;
  const span = times[times.length - 1] - times[0];
  if (!span) return;
  const x = (i: number) => waveLeft + waveWidth * (times[i] - times[0]) / span;
  const channels = Object.entries(signals).flatMap(([name, label]) => {
    const values = samples[name];
    if (!numericSeries(values) || values.length !== times.length) return [];
    let low = Infinity, high = -Infinity;
    for (const v of values) { low = Math.min(low, v); high = Math.max(high, v); }
    const y = (v: number) => high === low ? 40 : 68 - 56 * (v - low) / (high - low);
    const path = values.map((v, i) => {
      const px = x(i).toFixed(3), py = y(v).toFixed(3);
      if (i && name.startsWith("gate_")) return "H" + px + "V" + py;
      return (i ? "L" : "M") + px + " " + py;
    }).join("");
    return [{ name, label, low, high, values, path, y }];
  });
  if (channels.length) return { times, span, x, channels };
}

export function WaveformChannels({ data }: { data: Fields }) {
  const plot = useMemo(() => waveform(fields(data.samples)), [data.samples]);
  const [index, setIndex] = useState(0);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    setIndex(0);
    setPinned(false);
  }, [plot]);
  if (!plot) return <>
    <OperatingReadout wave={data} />
    <p className="notice">{tr(data.samples ? "没有可对齐的时域采样。" : "当前报告提供波形统计值，未包含时域采样序列。")}</p>
  </>;
  const { times, span, x, channels } = plot;
  const cursor = Math.min(index, times.length - 1);
  const height = channels.length * 86;
  const selectSample = (event: MouseEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width) return;
    const fraction = (event.clientX - bounds.left) / bounds.width;
    setIndex(nearestSample(times, times[0] + fraction * span));
  };
  const moveCursor = (event: KeyboardEvent) => {
    switch (event.key) {
      case "ArrowLeft": case "ArrowDown": setIndex(Math.max(0, cursor - 1)); break;
      case "ArrowRight": case "ArrowUp": setIndex(Math.min(times.length - 1, cursor + 1)); break;
      case "Home": setIndex(0); break;
      case "End": setIndex(times.length - 1); break;
      case "Escape": setPinned(false); break;
      default: return;
    }
    event.preventDefault();
  };
  return <>
    <OperatingReadout wave={data} />
    <figure className="chart waveform-channels">
      <figcaption>{tr("多通道工作点波形")} · {tr("{0} 个采样点", times.length)}</figcaption>
      <div className="wave-cursor">
        <button type="button" aria-pressed={pinned} aria-label={tr("采样游标")} onKeyDown={moveCursor}
          aria-describedby="wave-time wave-hint" onClick={() => setPinned(value => !value)}>
          {tr(pinned ? "已固定" : "跟随中")}
        </button>
        <b id="wave-time">{format(times[cursor])} s</b>
        <span id="wave-hint">{tr(pinned ? "再次单击恢复跟随 · 方向键微调" : "移动指针查看读数 · 单击固定")}</span>
      </div>
      <div className="plot-scroll">
        <svg viewBox={`0 0 750 ${height + 25}`} role="img" aria-label={tr("多通道工作点波形")}
          tabIndex={-1} onKeyDown={moveCursor}>
          {ticks.map(t => <g key={t}>
            <line x1={waveLeft + waveWidth*t} x2={waveLeft + waveWidth*t} y1="0" y2={height} className="plot-grid" />
            <text x={waveLeft + waveWidth*t} y={height + 15} textAnchor="middle">{format(times[0] + t * span)} s</text>
          </g>)}
          {channels.map(({ name, label, low, high, values, path, y }, i) =>
            <g key={name} transform={`translate(0 ${86*i})`}>
              <text x="6" y="32">{label}</text>
              <text x="6" y="52" className="wave-value">{format(values[cursor])}</text>
              <text x="165" y="16" textAnchor="end">{format(high)}</text>
              {high !== low && <text x="165" y="72" textAnchor="end">{format(low)}</text>}
              {[12, 40, 68].map(v => <line key={v} x1={waveLeft} x2={waveLeft + waveWidth} y1={v} y2={v} className="plot-grid" />)}
              <path d={path} fill="none" stroke={["var(--signal)", "var(--trace)", "#cf8037", "var(--trace-fourth)"][i%4]} strokeWidth="1.65" />
              <circle cx={x(cursor)} cy={y(values[cursor])} r="3.8" fill="var(--workspace-accent)" />
            </g>)}
          <line className="wave-marker" x1={x(cursor)} x2={x(cursor)} y1="0" y2={height}
            stroke="var(--workspace-accent)" strokeDasharray="3 3" />
          <rect className="wave-surface" x={waveLeft} y="0" width={waveWidth} height={height} fill="transparent"
            onPointerMove={event => {
              if (!pinned && event.pointerType !== "touch") selectSample(event);
            }}
            onClick={event => {
              selectSample(event);
              setPinned(value => !value);
              event.currentTarget.ownerSVGElement?.focus({ preventScroll: true });
            }} />
        </svg>
      </div>
    </figure>
  </>;
}

type PlotProps = {
  title: string; name?: string; points: Json | undefined; xKey: string; yKey: string;
  xLabel: string; yLabel: string; selected?: Json; line?: boolean; zoomable?: boolean;
};

function plotPosition(node: SVGGraphicsElement, event: { clientX: number; clientY: number }) {
  const transform = node.getScreenCTM();
  return transform ? new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse()) : null;
}

function Plot({ title, name, points, xKey, yKey, xLabel, yLabel, selected, line, zoomable }: PlotProps) {
  const [active, setActive] = useState<number>();
  const [view, setView] = useState(fullPlot);
  const readingId = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; start: DOMPoint; view: PlotView; x: number; y: number } | null>(null);
  const moved = useRef(false);
  const valid = useMemo(() => records(points).flatMap((point, i) => {
    const x = number(point[xKey]), y = number(point[yKey]);
    if (x === undefined || y === undefined) return [];
    return [{ i, x, y, label: String(point.design_id ?? point.part_number ?? ""),
      marked: point.recommended === true || (typeof selected === "string" && selected === point.design_id) }];
  }), [points, selected, xKey, yKey]);
  const xs = valid.map(p => p.x), ys = valid.map(p => p.y);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  const { left, top, width, height } = plotArea;
  const right = left + width, bottom = top + height;
  const canZoom = !line && (zoomable || valid.length >= 60) && (xmin < xmax || ymin < ymax) &&
    Number.isFinite(xmax - xmin) && Number.isFinite(ymax - ymin);
  useEffect(() => {
    setView(fullPlot);
    setActive(undefined);
  }, [valid]);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !canZoom) return;
    const wheel = (event: WheelEvent) => {
      // Unfocused figures leave the page's scroll and browser zoom alone.
      if (svg.ownerDocument.activeElement !== svg || event.ctrlKey || event.metaKey || !event.deltaY) return;
      const point = plotPosition(svg, event);
      if (!point || point.x < left || point.x > right || point.y < top || point.y > bottom) return;
      const step = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 240 : 1);
      const factor = Math.exp(-Math.max(-240, Math.min(step, 240)) * .0025);
      event.preventDefault();
      setView(current => zoomPlot(current, factor, (point.x - left) / width, (bottom - point.y) / height));
    };
    svg.addEventListener("wheel", wheel, { passive: false });
    return () => svg.removeEventListener("wheel", wheel);
  }, [canZoom, left, top, right, bottom, width, height]);

  if (!valid.length || (line && valid.length < 2)) return null;
  const zoomed = canZoom && view.zoom > 1;
  const spanX = (xmax - xmin) / view.zoom, spanY = (ymax - ymin) / view.zoom;
  const minX = xmin + (xmax - xmin) * view.x, minY = ymin + (ymax - ymin) * view.y;
  const x = (v: number) => spanX ? left + width * (v - minX) / spanX : left + width / 2;
  const y = (v: number) => spanY ? bottom - height * (v - minY) / spanY : top + height / 2;
  const axisTicks = (min: number, span: number) =>
    !span ? [min] : zoomed ? zoomTicks(min, min + span) : ticks.map(t => min + span * t);
  const axisLabel = (value: number) => zoomed ? Number(value.toPrecision(14)).toString() : format(value);
  const radius = line ? 4.5 : valid.length >= 160 ? 1.45 : valid.length >= 60 ? 1.9 : 2.6;
  const projected = valid.map(p => ({ ...p, px: x(p.x), py: y(p.y) })).filter(p =>
    !zoomed || (p.px >= left - .001 && p.px <= right + .001 && p.py >= top - .001 && p.py <= bottom + .001));
  const current = projected.find(p => p.i === active) ?? projected.find(p => p.marked) ?? projected[0];
  const marks = line ? projected : [...projected.filter(p => !p.marked), ...projected.filter(p => p.marked)];
  const description = (p: typeof current) => [p.label, p.marked && tr("已选或推荐"),
    xLabel + " " + format(p.x), yLabel + " " + format(p.y)].filter(Boolean).join(" · ");
  const nearestPoint = (event: MouseEvent<SVGRectElement>) => {
    const transform = event.currentTarget.getScreenCTM();
    if (!transform) return;
    const pointer = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse());
    // Select within a screen-pixel radius even when the dots themselves are much smaller.
    let bestDistance = 12 ** 2 / (transform.a ** 2 + transform.b ** 2);
    let nearest: number | undefined;
    for (const p of projected) {
      const distance = (p.px - pointer.x) ** 2 + (p.py - pointer.y) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = p.i;
      }
    }
    if (nearest !== undefined) setActive(nearest);
  };
  const startPan = (event: PointerEvent<SVGRectElement>) => {
    moved.current = false;
    if (!zoomed || !event.isPrimary || event.button !== 0) return;
    const start = plotPosition(event.currentTarget, event);
    if (!start) return;
    drag.current = { id: event.pointerId, start, view, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const movePointer = (event: PointerEvent<SVGRectElement>) => {
    const origin = drag.current;
    if (origin?.id !== event.pointerId) {
      if (event.pointerType !== "touch") nearestPoint(event);
      return;
    }
    if (!moved.current && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < 4) return;
    const position = plotPosition(event.currentTarget, event);
    if (!position) return;
    moved.current = true;
    setView(panPlot(origin.view, position.x - origin.start.x, position.y - origin.start.y));
  };
  const stepPoint = (event: KeyboardEvent<SVGSVGElement>) => {
    if (canZoom && ["+", "=", "-", "Escape"].includes(event.key)) {
      event.preventDefault();
      if (event.key === "Escape") setView(fullPlot);
      else setView(value => zoomPlot(value, event.key === "-" ? .5 : 2));
      return;
    }
    if (!current) return;
    const index = projected.indexOf(current);
    let next: number;
    switch (event.key) {
      case "ArrowLeft": case "ArrowUp": next = Math.max(0, index - 1); break;
      case "ArrowRight": case "ArrowDown": next = Math.min(projected.length - 1, index + 1); break;
      case "Home": next = 0; break;
      case "End": next = projected.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setActive(projected[next].i);
  };
  return <figure className="chart report-plot">
    <figcaption>{title}</figcaption>
    {canZoom && <div className="plot-tools">
      <small>{tr("点击图内后滚轮缩放 · 放大后拖动平移")}</small>
      <div className="plot-actions" role="group" aria-label={tr("图表缩放")}>
        <button type="button" aria-label={tr("缩小图表")} title={tr("缩小图表")} disabled={!zoomed}
          onClick={() => setView(value => zoomPlot(value, .5))}>−</button>
        <span className="plot-scale">{Number(view.zoom.toFixed(2))}×</span>
        <button type="button" aria-label={tr("放大图表")} title={tr("放大图表")} disabled={view.zoom >= maxPlotZoom}
          onClick={() => setView(value => zoomPlot(value, 2))}>+</button>
        <button type="button" disabled={!zoomed} onClick={() => setView(fullPlot)}>{tr("恢复全图")}</button>
      </div>
    </div>}
    <svg ref={svgRef} viewBox="0 0 560 258" role="img" aria-label={name ?? title}
      tabIndex={line ? undefined : 0} aria-describedby={line ? undefined : readingId}
      onKeyDown={line ? undefined : stepPoint}>
      <text x="8" y="17">{yLabel}</text>
      {zoomed && <rect x={left} y={top} width={width} height={height} fill="none" className="plot-grid" />}
      {axisTicks(minY, spanY).map((value, i) => <g key={i}>
        <line x1={left} x2={right} y1={y(value)} y2={y(value)} className="plot-grid" />
        <text className="plot-tick-y" x={left - 14} textAnchor="end" y={y(value) + 4}>{axisLabel(value)}</text>
      </g>)}
      {axisTicks(minX, spanX).map((value, i) => <g key={i}>
        <line x1={x(value)} x2={x(value)} y1={top} y2={bottom} className="plot-grid" />
        <text className="plot-tick-x" x={x(value)} y="220" textAnchor="middle">{axisLabel(value)}</text>
      </g>)}
      <text x="297" y="247" textAnchor="middle">{xLabel}</text>
      {line && valid.map((p, i) => {
        const prev = valid[i-1];
        // Preserve gaps in the reported sequence, including failed sweep points.
        return prev && prev.i + 1 === p.i && <line key={i} x1={x(prev.x)} y1={y(prev.y)}
          x2={x(p.x)} y2={y(p.y)} stroke="var(--signal)" strokeWidth="2.5" />;
      })}
      {marks.map(p => <circle key={p.i} cx={p.px} cy={p.py} r={p.marked ? (line ? 7 : radius + 1) : radius}
        pointerEvents={line ? undefined : "none"}
        onPointerEnter={line ? () => setActive(p.i) : undefined} onClick={line ? () => setActive(p.i) : undefined}
        fillOpacity={line || p.marked ? 1 : .84}
        fill={p.marked ? "#dc7931" : "var(--signal)"}><title>{description(p)}</title></circle>)}
      {current && <circle cx={current.px} cy={current.py} r={line ? 10 : radius + 2.4} pointerEvents="none"
        fill="none" stroke="var(--workspace-text)" />}
      {!line && <rect className={`scatter-hit-area${zoomed ? " is-zoomed" : ""}`}
        x={left - 12} y={top - 12} width={width + 24} height={height + 24} fill="transparent"
        onPointerDown={startPan} onPointerMove={movePointer} onLostPointerCapture={() => { drag.current = null; }}
        onDoubleClick={canZoom ? () => setView(fullPlot) : undefined}
        onClick={event => {
          if (!moved.current) nearestPoint(event);
          event.currentTarget.ownerSVGElement?.focus({ preventScroll: true });
        }} />}
    </svg>
    <div className="plot-reading" id={readingId}>
      {current ? description(current) : tr("当前范围内没有数据点")}
      {!line && <small className="plot-keyboard-hint">{tr("方向键逐点查看")}</small>}
    </div>
  </figure>;
}

export function Pareto({ data, magnetic }: { data: Fields; magnetic: boolean }) {
  if (magnetic) return <Plot title={tr("磁件候选比较 · 体积/损耗")} points={data.candidate_comparison} zoomable
    selected={data.selected_design_id} xKey="volume_m3" yKey="loss_w" xLabel={tr("体积") + " (m³)"} yLabel={tr("损耗") + " (W)"} />;
  return <div className="plot-grid-pair">
    {["input", "output"].map(side => {
      const value = data[side];
      return available(value) && <Plot key={side} title={tr("{0}电容 Pareto · 体积/损耗", tr(side === "input" ? "输入" : "输出"))}
        points={value.pareto} xKey="volume_cm3" yKey="loss_w" xLabel={tr("体积") + " (cm³)"} yLabel={tr("损耗") + " (W)"} zoomable />;
    })}
  </div>;
}

export function EfficiencySpecialized({ data }: { data: Fields }) {
  const load = { xKey: "load_ratio", xLabel: tr("负载") + " (p.u.)", points: data.points };
  const pf = { xKey: "power_factor", xLabel: tr("功率因数") + " (ratio)", points: data.pf_points };
  const efficiency = { yKey: "efficiency", yLabel: tr("效率") + " (ratio)" };
  return <>
    <Readout title="效率" data={fields(data.metrics)} labels={{
      peak_efficiency: "峰值效率", full_load_efficiency: "满载效率", light_load_efficiency: "轻载效率",
    }} />
    <Plot title={tr("效率曲线 · 固定硬件负载扫描")} name={tr("效率与负载曲线")} {...load} {...efficiency} line />
    <div className="plot-grid-pair">
      <Plot title={tr("损耗分解 · 固定硬件负载扫描")} {...load} yKey="total_loss" yLabel={tr("总损耗") + " (W)"} />
      <Plot title={tr("半导体损耗")} {...load} yKey="semiconductor_loss" yLabel={tr("半导体损耗") + " (W)"} />
      <Plot title={tr("功率因数扫描 · 效率")} {...pf} {...efficiency} />
      <Plot title={tr("功率因数扫描")} {...pf} yKey="semiconductor_loss" yLabel={tr("半导体损耗") + " (W)"} />
    </div>
  </>;
}
