import { useEffect, useMemo, useState, type KeyboardEvent, type MouseEvent } from "react";
import type { Json } from "./api";
import { t as tr } from "./i18n";
import { available, fields, format, number, records, type Fields } from "./reportValues";
import { OperatingReadout, Readout } from "./ResultReadouts";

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
  xLabel: string; yLabel: string; selected?: Json; line?: boolean;
};

function Plot({ title, name, points, xKey, yKey, xLabel, yLabel, selected, line }: PlotProps) {
  const [active, setActive] = useState<number>();
  const all = records(points).map((point, i) => ({
    i, x: number(point[xKey]), y: number(point[yKey]),
    label: String(point.design_id ?? point.part_number ?? ""),
    marked: point.recommended === true || (typeof selected === "string" && selected === point.design_id),
  }));
  const valid = all.filter((p): p is typeof p & { x: number; y: number } => p.x !== undefined && p.y !== undefined);
  if (!valid.length || (line && valid.length < 2)) return null;
  const xs = valid.map(p => p.x), ys = valid.map(p => p.y);
  const xmin = Math.min(...xs), xmax = Math.max(...xs);
  const ymin = Math.min(...ys), ymax = Math.max(...ys);
  const x = (v: number) => xmin === xmax ? 297 : 84 + 426*(v-xmin)/(xmax-xmin);
  const y = (v: number) => ymin === ymax ? 117 : 200 - 166*(v-ymin)/(ymax-ymin);
  const current = valid.find(p => p.i === active) ?? valid.find(p => p.marked) ?? valid[0];
  const description = (p: typeof current) => [p.label, p.marked && tr("已选或推荐"),
    xLabel + " " + format(p.x), yLabel + " " + format(p.y)].filter(Boolean).join(" · ");
  return <figure className="chart report-plot">
    <figcaption>{title}</figcaption>
    <svg viewBox="0 0 560 258" role="img" aria-label={name ?? title}>
      <text x="8" y="17">{yLabel}</text>
      {(ymax === ymin ? [0.5] : ticks).map(t => <g key={t}>
        <line x1="84" x2="510" y1={200-166*t} y2={200-166*t} className="plot-grid" />
        <text x="70" textAnchor="end" y={204-166*t}>{format(ymin+(ymax-ymin)*t)}</text>
      </g>)}
      {(xmax === xmin ? [0.5] : ticks).map(t => <g key={t}>
        <line x1={84+426*t} x2={84+426*t} y1="34" y2="200" className="plot-grid" />
        <text x={84+426*t} y="220" textAnchor="middle">{format(xmin+(xmax-xmin)*t)}</text>
      </g>)}
      <text x="297" y="247" textAnchor="middle">{xLabel}</text>
      {line && valid.map((p, i) => {
        const prev = valid[i-1];
        // Preserve gaps in the reported sequence, including failed sweep points.
        return prev && prev.i + 1 === p.i && <line key={i} x1={x(prev.x)} y1={y(prev.y)}
          x2={x(p.x)} y2={y(p.y)} stroke="var(--signal)" strokeWidth="2.5" />;
      })}
      {valid.map(p => <circle key={p.i} cx={x(p.x)} cy={y(p.y)} r={p.marked ? 7 : 4.5}
        onPointerEnter={() => setActive(p.i)} onClick={() => setActive(p.i)}
        fill={p.marked ? "#dc7931" : "var(--signal)"}><title>{description(p)}</title></circle>)}
      <circle cx={x(current.x)} cy={y(current.y)} r="10" pointerEvents="none" fill="none" stroke="var(--workspace-text)" />
    </svg>
    <div className="plot-reading">{description(current)}</div>
  </figure>;
}

export function Pareto({ data, magnetic }: { data: Fields; magnetic: boolean }) {
  if (magnetic) return <Plot title={tr("磁件候选比较 · 体积/损耗")} points={data.candidate_comparison}
    selected={data.selected_design_id} xKey="volume_m3" yKey="loss_w" xLabel={tr("体积") + " (m³)"} yLabel={tr("损耗") + " (W)"} />;
  return <div className="plot-grid-pair">
    {["input", "output"].map(side => {
      const value = data[side];
      return available(value) && <Plot key={side} title={tr("{0}电容 Pareto · 体积/损耗", tr(side === "input" ? "输入" : "输出"))}
        points={value.pareto} xKey="volume_cm3" yKey="loss_w" xLabel={tr("体积") + " (cm³)"} yLabel={tr("损耗") + " (W)"} />;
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
