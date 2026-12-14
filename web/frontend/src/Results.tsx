import { useEffect, useState } from "react";
import { artifactBlob, safeDownload, type Artifact, type Json, type Result } from "./api";
import { messageText, stageText, t as tr, useLanguage } from "./i18n";

function ArtifactDownload({ artifact }: { artifact: Artifact }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!safeDownload(artifact.download_url)) return <span>{tr("下载地址不可用")}</span>;
  return <button className="button" disabled={busy} onClick={async () => {
    setBusy(true); setFailed(false);
    try {
      const blob = await artifactBlob(artifact.download_url);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url; link.download = artifact.name; link.click();
      URL.revokeObjectURL(url);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }}>{failed ? tr("下载失败，重试") : busy ? tr("正在下载…") : tr("下载")}</button>;
}

function ArtifactImage({ artifact, alt }: { artifact: Artifact; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    let objectUrl = "";
    artifactBlob(artifact.download_url).then((blob) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    }).catch(() => setUrl(""));
    return () => { active = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [artifact.download_url]);
  return url ? <figure className="chart"><img className="artifact-preview" src={url} alt={alt} /></figure> : null;
}

const sections = [
  ["summary", "Summary", "设计摘要"],
  ["waveform", "Waveforms", "波形"],
  ["stress", "Stress", "电气应力"],
  ["devices", "Devices", "半导体"],
  ["capacitor_pf", "Capacitor PF", "电容 Pareto"],
  ["capacitor", "Capacitors", "电容"],
  ["inductor_pf", "Inductor PF", "磁件 Pareto"],
  ["inductor", "Inductor", "电感综合"],
  ["magnetic", "Magnetic", "磁性器件"],
  ["loss", "Loss", "损耗"],
  ["thermal", "Thermal", "热分析"],
  ["geometry", "Geometry", "几何"],
  ["efficiency_sweep", "Efficiency", "效率"],
  ["hardware", "Hardware Overview", "硬件总览"],
  ["files", "Files", "报告下载"],
] as const;

const object = (v: Json | undefined): v is Record<string, Json> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const number = (v: Json | undefined): number | undefined => {
  const value = object(v) ? v.value : v;
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : undefined;
};
export const format = (v: Json | undefined): string =>
  v === null || v === undefined
    ? tr("未提供")
    : typeof v === "number"
      ? Number(v.toPrecision(6)).toString()
      : String(v);

type Row = { name: string; value: Json; unit: string; source: string };
function rowsOf(value: Json, path = ""): Row[] {
  if (object(value) && "value" in value && "unit" in value) {
    return [
      {
        name: path,
        value: value.value,
        unit: String(value.unit ?? ""),
        source: String(value.source ?? ""),
      },
    ];
  }
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) =>
      rowsOf(child, path ? `${path}.${key}` : key),
    );
  }
  return [{ name: path, value, unit: "", source: "" }];
}
function DataTable({ value }: { value: Json }) {
  const rows = rowsOf(value);
  const [limit, setLimit] = useState(80);
  if (!rows.length) return <p className="empty-small">{tr("此阶段暂无结果。")}</p>;
  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>{tr("参数")}</th>
              <th>{tr("数值")}</th>
              <th>{tr("单位")}</th>
              <th>{tr("来源")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((row, i) => (
              <tr key={`${row.name}-${i}`}>
                <td>{row.name}</td>
                <td>{format(row.value)}</td>
                <td>{row.unit || "—"}</td>
                <td className="source">{row.source || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <button onClick={() => setLimit(limit + 200)}>{tr("显示更多（{0} / {1}）", limit, rows.length)}
        </button>
      )}
    </>
  );
}
function EfficiencyChart({ data }: { data: Json }) {
  if (!object(data) || !Array.isArray(data.points)) return null;
  const points = data.points
    .filter(object)
    .map((p) => ({ x: number(p.load_ratio), y: number(p.efficiency) }))
    .filter(
      (p): p is { x: number; y: number } =>
        p.x !== undefined && p.y !== undefined,
    )
    .sort((a, b) => a.x - b.x);
  if (points.length < 2) return null;
  const maxX = Math.max(...points.map((p) => p.x), 1);
  const ys = points.map((p) => p.y * 100);
  const low = Math.floor(Math.min(...ys) - 1),
    high = Math.ceil(Math.max(...ys) + 1);
  const x = (v: number) => 60 + (v / maxX) * 620;
  const y = (v: number) => 225 - ((v * 100 - low) / (high - low)) * 190;
  return (
    <figure className="chart">
      <figcaption>{tr("效率曲线 · 固定硬件负载扫描")}</figcaption>
      <svg viewBox="0 0 730 275" role="img" aria-label={tr("效率与负载曲线")}>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="60"
              x2="680"
              y1={225 - i * 47.5}
              y2={225 - i * 47.5}
              stroke="#dce4e5"
            />
            <text x="5" y={229 - i * 47.5}>
              {(low + ((high - low) * i) / 4).toFixed(1)}%
            </text>
          </g>
        ))}
        <polyline
          fill="none"
          stroke="#16705c"
          strokeWidth="3"
          points={points.map((p) => `${x(p.x)},${y(p.y)}`).join(" ")}
        />
        {points.map((p, i) => (
          <circle key={i} cx={x(p.x)} cy={y(p.y)} r="4" fill="#16705c">
            <title>
              {p.x} p.u. / {(p.y * 100).toFixed(3)}%
            </title>
          </circle>
        ))}
        <text x="60" y="249">
          0
        </text>
        <text x="650" y="249">
          {maxX} p.u.</text>
        <text x="320" y="268">{tr("负载")}</text>
      </svg>
    </figure>
  );
}

const colors = ["#16705c", "#d06b37", "#4a67a1", "#9a4f8f", "#768638", "#2b8aa0", "#b24b4b", "#6558a5"];

function WaveformChannels({ data }: { data: Json }) {
  if (!object(data) || !object(data.samples) || !Array.isArray(data.samples.time_s)) return null;
  const times = data.samples.time_s.filter((item): item is number => typeof item === "number" && Number.isFinite(item));
  const channels = Object.entries(data.samples)
    .filter(([name, values]) => name !== "time_s" && Array.isArray(values) && values.length === times.length)
    .slice(0, 8)
    .map(([name, values]) => ({ name, values: (values as Json[]).map(number) }))
    .filter((channel) => channel.values.every((item) => item !== undefined)) as { name: string; values: number[] }[];
  if (times.length < 2 || channels.length === 0) return null;
  const sampleIndexes = Array.from({ length: Math.min(times.length, 320) }, (_, index) =>
    Math.min(times.length - 1, Math.floor(index * (times.length - 1) / Math.max(Math.min(times.length, 320) - 1, 1))),
  );
  const minTime = times[0], span = Math.max(times[times.length - 1] - minTime, Number.EPSILON);
  const laneHeight = 72;
  return <figure className="chart waveform-channels">
    <figcaption>{tr("多通道工作点波形 · 与当前固定硬件结果绑定")}</figcaption>
    <svg viewBox={`0 0 760 ${channels.length * laneHeight + 35}`} role="img" aria-label={tr("多通道工作点波形")}>
      {channels.map((channel, lane) => {
        const low = Math.min(...channel.values), high = Math.max(...channel.values);
        const range = Math.max(high - low, Number.EPSILON);
        const top = lane * laneHeight + 10;
        const points = sampleIndexes.map((index) => {
          const x = 150 + ((times[index] - minTime) / span) * 590;
          const y = top + 48 - ((channel.values[index] - low) / range) * 42;
          return `${x},${y}`;
        }).join(" ");
        return <g key={channel.name}>
          <line x1="150" x2="740" y1={top + 48} y2={top + 48} stroke="#dce4e5" />
          <text x="5" y={top + 25}>{channel.name.replace(/_/g, " ")}</text>
          <polyline fill="none" stroke={colors[lane % colors.length]} strokeWidth="1.8" points={points} />
          <text x="82" y={top + 8}>{format(high)}</text><text x="82" y={top + 51}>{format(low)}</text>
        </g>;
      })}
      <text x="150" y={channels.length * laneHeight + 25}>{format(minTime)} s</text>
      <text x="680" y={channels.length * laneHeight + 25}>{format(times[times.length - 1])} s</text>
    </svg>
  </figure>;
}

function ScatterChart({ title, points, xKey, yKey, labelKey = "design_id" }: {
  title: string; points: Json | undefined; xKey: string; yKey: string; labelKey?: string;
}) {
  if (!Array.isArray(points)) return null;
  const values = points.filter(object).map((point) => ({
    x: number(point[xKey]), y: number(point[yKey]),
    label: String(point[labelKey] ?? point.part_number ?? "candidate"),
    recommended: point.recommended === true,
  })).filter((point): point is { x: number; y: number; label: string; recommended: boolean } => point.x !== undefined && point.y !== undefined);
  if (values.length === 0) return null;
  const xs = values.map((point) => point.x), ys = values.map((point) => point.y);
  const xMin = Math.min(...xs), xSpan = Math.max(Math.max(...xs) - xMin, Number.EPSILON);
  const yMin = Math.min(...ys), ySpan = Math.max(Math.max(...ys) - yMin, Number.EPSILON);
  return <figure className="chart pareto-chart">
    <figcaption>{title}</figcaption>
    <svg viewBox="0 0 720 300" role="img" aria-label={title}>
      <line x1="70" x2="690" y1="250" y2="250" stroke="#829398" />
      <line x1="70" x2="70" y1="20" y2="250" stroke="#829398" />
      {values.map((point, index) => <circle key={`${point.label}-${index}`}
        cx={70 + ((point.x - xMin) / xSpan) * 620}
        cy={250 - ((point.y - yMin) / ySpan) * 220}
        r={point.recommended ? 7 : 4} fill={point.recommended ? "#d06b37" : "#16705c"}>
        <title>{point.label}: {xKey}={format(point.x)}, {yKey}={format(point.y)}</title>
      </circle>)}
      <text x="320" y="285">{xKey.replace(/_/g, " ")}</text>
      <text x="8" y="18">{yKey.replace(/_/g, " ")}</text>
    </svg>
  </figure>;
}

function CapacitorPareto({ data }: { data: Json }) {
  if (!object(data)) return null;
  return <div className="specialized-grid">
    {["input", "output"].map((side) => {
      const value = object(data[side]) ? data[side] : {};
      return <ScatterChart key={side} title={tr("{0}电容 Pareto · 体积/损耗", side === "input" ? tr("输入") : tr("输出"))}
        points={value.pareto} xKey="volume_cm3" yKey="loss_w" labelKey="part_number" />;
    })}
  </div>;
}

function GeometryComparison({ data }: { data: Json }) {
  if (!object(data) || !Array.isArray(data.targets)) return null;
  const targets = data.targets.filter(object).filter((target) => object(target.layout));
  if (targets.length === 0) return null;
  return <figure className="chart geometry-comparison">
    <figcaption>{tr("磁件 2D/3D 几何比较 · Min-volume / Min-loss / Recommended")}</figcaption>
    <div className="geometry-grid" role="img" aria-label={tr("磁件 2D/3D 几何比较")}>
      {targets.map((target, index) => {
        const layout = target.layout as Record<string, Json>;
        const outerW = number(layout.outer_width_mm) || 1, outerH = number(layout.outer_height_mm) || 1;
        const windowW = Math.min(number(layout.window_width_mm) || outerW * .4, outerW * .8);
        const windowH = Math.min(number(layout.window_height_mm) || outerH * .4, outerH * .8);
        const x = 15 + (outerW - windowW) / outerW * 50;
        const y = 15 + (outerH - windowH) / outerH * 35;
        const w = windowW / outerW * 100, h = windowH / outerH * 70;
        return <div key={`${String(target.role)}-${index}`}>
          <strong>{tr(String(target.label || target.role))}</strong>
          <svg viewBox="0 0 150 120">
            <rect x="15" y="15" width="100" height="70" rx="5" fill="#9fb3af" stroke="#345b55" />
            <rect x={x} y={y} width={w} height={h} fill="#fff" stroke="#345b55" />
            <path d="M115 15 L135 30 L135 98 L115 85 Z M15 85 L35 100 L135 98 L115 85 Z" fill="#728f89" opacity=".65" />
            <rect x="45" y="35" width="40" height="30" fill="none" stroke="#d06b37" strokeWidth="5" />
          </svg>
          <small>{format(layout.overall_width_mm)} × {format(layout.overall_height_mm)} × {format(layout.overall_depth_mm)} mm</small>
          <small>{String(layout.core_name || "")} · {format(layout.turns)} {tr("turns")}</small>
        </div>;
      })}
    </div>
  </figure>;
}

type HardwareVisual = {
  id: string;
  label: string;
  detail: string;
  volumeCm3?: number;
  widthMm?: number;
  heightMm?: number;
  depthMm?: number;
  color: string;
  dimensioned: boolean;
};

const hardwareColors = ["#23aa8c", "#4d8fd4", "#d88945", "#8d70c8"];

function firstText(value: Json | undefined, keys: string[]): string {
  if (!object(value)) return "";
  for (const key of keys) {
    const candidate = value[key];
    if (typeof candidate === "string" && candidate.trim()) return candidate;
  }
  return "";
}

function selectedDeviceSummary(value: Json | undefined): string[] {
  if (!object(value)) return [];
  return Object.entries(value).map(([role, selected]) => {
    const part = typeof selected === "string"
      ? selected
      : firstText(selected, ["part_number", "model", "name", "device_id"]);
    return part ? `${role.replace(/_/g, " ")}: ${part}` : role.replace(/_/g, " ");
  });
}

function capacitorRepresentative(side: Json | undefined): Record<string, Json> | undefined {
  if (!object(side)) return undefined;
  const representatives = object(side.representatives) ? side.representatives : undefined;
  if (representatives && object(representatives.recommended)) return representatives.recommended;
  return object(side.recommended) ? side.recommended : undefined;
}

function buildHardwareVisuals(summary: Record<string, Json>): HardwareVisual[] {
  const visuals: HardwareVisual[] = [];
  const hardware = object(summary.hardware) ? summary.hardware : {};
  const semiconductor = object(hardware.semiconductor) ? hardware.semiconductor : {};
  const deviceLines = selectedDeviceSummary(semiconductor.selected_devices);
  if (deviceLines.length) {
    visuals.push({
      id: "semiconductor",
      label: tr("半导体器件"),
      detail: deviceLines.join(" · "),
      color: hardwareColors[0],
      dimensioned: false,
    });
  }

  const capacitor = object(summary.capacitor) ? summary.capacitor : {};
  const capacitorEntries = ["input", "output"].flatMap((side) => {
    const representative = capacitorRepresentative(capacitor[side]);
    return representative ? [{ side, representative }] : [];
  });
  if (capacitorEntries.length) {
    const volume = capacitorEntries.reduce((total, entry) =>
      total + (number(entry.representative.volume_cm3) ?? 0), 0);
    const count = capacitorEntries.reduce((total, entry) =>
      total + (number(entry.representative.total_count) ?? 0), 0);
    const parts = capacitorEntries.map((entry) =>
      `${tr(entry.side === "input" ? "输入" : "输出")}: ${firstText(entry.representative, ["part_number", "name"]) || tr("未提供")}`,
    );
    const edge = volume > 0 ? Math.cbrt(volume * 1000) : undefined;
    visuals.push({
      id: "capacitor",
      label: tr("电容器组"),
      detail: `${parts.join(" · ")}${count ? tr(" · 数量 {0}", count) : ""}`,
      volumeCm3: volume || undefined,
      widthMm: edge ? edge * 1.35 : undefined,
      heightMm: edge,
      depthMm: edge ? edge * 0.85 : undefined,
      color: hardwareColors[1],
      dimensioned: false,
    });
  }

  const geometry = object(summary.geometry) ? summary.geometry : {};
  const targets = Array.isArray(geometry.targets) ? geometry.targets.filter(object) : [];
  const selectedDesignId = typeof geometry.selected_design_id === "string"
    ? geometry.selected_design_id
    : object(summary.magnetic) && typeof summary.magnetic.selected_design_id === "string"
      ? summary.magnetic.selected_design_id
      : "";
  const selectedTarget = targets.find((target) =>
    selectedDesignId && target.design_id === selectedDesignId,
  ) ?? targets.find((target) => String(target.role).toLowerCase() === "recommended") ?? targets[0];
  const layout = selectedTarget && object(selectedTarget.layout) ? selectedTarget.layout : undefined;
  const width = layout ? number(layout.overall_width_mm) ?? number(layout.outer_width_mm) : undefined;
  const height = layout ? number(layout.overall_height_mm) ?? number(layout.outer_height_mm) : undefined;
  const depth = layout ? number(layout.overall_depth_mm) ?? number(layout.outer_depth_mm) : undefined;
  const magnetic = object(summary.magnetic) ? summary.magnetic : {};
  const magneticId = selectedDesignId || firstText(magnetic, ["selected_design_id"]);
  if (layout || magneticId) {
    const volume = width && height && depth ? width * height * depth / 1000 : undefined;
    visuals.push({
      id: "magnetic",
      label: tr("磁性器件"),
      detail: firstText(layout, ["core_name", "template_name"]) || magneticId || tr("已选磁性设计"),
      volumeCm3: volume,
      widthMm: width,
      heightMm: height,
      depthMm: depth,
      color: hardwareColors[2],
      dimensioned: Boolean(width && height && depth),
    });
  }
  return visuals;
}

function HardwareVolumeBreakdown({ visuals }: { visuals: HardwareVisual[] }) {
  const known = visuals.filter((visual) => visual.volumeCm3 && visual.volumeCm3 > 0);
  const total = known.reduce((sum, visual) => sum + (visual.volumeCm3 ?? 0), 0);
  const circumference = 2 * Math.PI * 54;
  let offset = 0;
  if (!known.length) return <div className="hardware-visual-empty">{tr("当前结果未提供可量化的硬件体积。")}</div>;
  return <figure className="hardware-volume chart">
    <figcaption>{tr("推荐硬件体积分解")}</figcaption>
    <div className="volume-visual">
      <svg viewBox="0 0 160 160" role="img" aria-label={tr("硬件体积分解图")}>
        <circle cx="80" cy="80" r="54" fill="none" stroke="currentColor" strokeOpacity=".08" strokeWidth="22" />
        {known.map((visual) => {
          const length = (visual.volumeCm3! / total) * circumference;
          const dashOffset = -offset;
          offset += length;
          return <circle key={visual.id} cx="80" cy="80" r="54" fill="none"
            stroke={visual.color} strokeWidth="22" strokeDasharray={`${length} ${circumference - length}`}
            strokeDashoffset={dashOffset} transform="rotate(-90 80 80)">
            <title>{visual.label}: {visual.volumeCm3!.toFixed(3)} cm³</title>
          </circle>;
        })}
        <text x="80" y="76" textAnchor="middle" className="volume-total">{Number(total.toPrecision(4))}</text>
        <text x="80" y="96" textAnchor="middle" className="volume-unit">cm³</text>
      </svg>
      <ul>{known.map((visual) => <li key={visual.id}>
        <span className="volume-swatch" style={{ background: visual.color }} />
        <span>{visual.label}</span>
        <strong>{visual.volumeCm3!.toFixed(2)} cm³</strong>
        <small>{(visual.volumeCm3! / total * 100).toFixed(1)}%</small>
      </li>)}</ul>
    </div>
  </figure>;
}

function HardwareAssembly({ visuals }: { visuals: HardwareVisual[] }) {
  const [mode, setMode] = useState<"2d" | "3d">("2d");
  const maxWidth = Math.max(...visuals.map((visual) => visual.widthMm ?? 45), 1);
  const maxHeight = Math.max(...visuals.map((visual) => visual.heightMm ?? 30), 1);
  const slot = 680 / Math.max(visuals.length, 1);
  const boxes = visuals.map((visual, index) => {
    const width = 58 + ((visual.widthMm ?? maxWidth * .48) / maxWidth) * Math.min(118, slot - 35);
    const height = 42 + ((visual.heightMm ?? maxHeight * .45) / maxHeight) * 82;
    return { ...visual, x: 40 + index * slot + (slot - width) / 2, y: 218 - height, width, height };
  });
  return <figure className="hardware-assembly chart">
    <div className="hardware-figure-head">
      <figcaption>{tr("集成硬件设计概览")}</figcaption>
      <div className="mini-tabs" role="tablist" aria-label={tr("硬件设计图视图")}>
        {(["2d", "3d"] as const).map((view) => <button key={view} role="tab"
          aria-selected={mode === view} onClick={() => setMode(view)}>{view.toUpperCase()}</button>)}
      </div>
    </div>
    <svg viewBox="0 0 760 285" role="img" aria-label={tr("集成硬件 {0} 设计图", mode.toUpperCase())}>
      <defs>
        <pattern id="hardware-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="currentColor" strokeOpacity=".08" />
        </pattern>
      </defs>
      <rect x="1" y="1" width="758" height="252" rx="12" fill="url(#hardware-grid)" stroke="currentColor" strokeOpacity=".12" />
      <line x1="34" x2="726" y1="219" y2="219" stroke="currentColor" strokeOpacity=".28" />
      {boxes.map((box) => mode === "2d" ? <g key={box.id}>
        <rect x={box.x} y={box.y} width={box.width} height={box.height} rx="5" fill={box.color} fillOpacity=".26" stroke={box.color} strokeWidth="2" />
        <line x1={box.x} x2={box.x + box.width} y1={box.y + box.height + 8} y2={box.y + box.height + 8} stroke={box.color} />
        <text x={box.x + box.width / 2} y={box.y + box.height / 2} textAnchor="middle" className="assembly-label">{box.label}</text>
        <text x={box.x + box.width / 2} y="243" textAnchor="middle" className="assembly-dim">
          {box.dimensioned ? `${format(box.widthMm)} × ${format(box.heightMm)} mm` : tr("示意尺寸")}
        </text>
      </g> : <g key={box.id}>
        <polygon points={`${box.x},${box.y} ${box.x + 16},${box.y - 13} ${box.x + box.width + 16},${box.y - 13} ${box.x + box.width},${box.y}`}
          fill={box.color} fillOpacity=".42" stroke={box.color} />
        <polygon points={`${box.x + box.width},${box.y} ${box.x + box.width + 16},${box.y - 13} ${box.x + box.width + 16},${box.y + box.height - 13} ${box.x + box.width},${box.y + box.height}`}
          fill={box.color} fillOpacity=".55" stroke={box.color} />
        <rect x={box.x} y={box.y} width={box.width} height={box.height} rx="3" fill={box.color} fillOpacity=".24" stroke={box.color} strokeWidth="2" />
        <text x={box.x + box.width / 2} y={box.y + box.height / 2} textAnchor="middle" className="assembly-label">{box.label}</text>
        <text x={box.x + box.width / 2} y="243" textAnchor="middle" className="assembly-dim">
          {box.dimensioned ? `${format(box.widthMm)} × ${format(box.depthMm)} × ${format(box.heightMm)} mm` : tr("示意尺寸")}
        </text>
      </g>)}
      <text x="380" y="275" textAnchor="middle" className="assembly-note">{tr("共享坐标系工程概览 · 非 PCB 布局")}</text>
    </svg>
    <div className="hardware-component-list">{visuals.map((visual) => <article key={visual.id}>
      <span className="volume-swatch" style={{ background: visual.color }} />
      <div><strong>{visual.label}</strong><small>{visual.detail}</small></div>
      <span>{visual.volumeCm3 ? `${visual.volumeCm3.toFixed(2)} cm³` : tr("体积未提供")}</span>
    </article>)}</div>
  </figure>;
}

function HardwareOverview({ summary }: { summary: Record<string, Json> }) {
  const visuals = buildHardwareVisuals(summary);
  if (!visuals.length) return <div className="hardware-visual-empty">
    <strong>{tr("硬件设计图尚不可用")}</strong>
    <p>{tr("当前任务没有已选硬件或可公开的几何数据。请完成器件、电容和磁件阶段后重新查看。")}</p>
  </div>;
  return <div className="hardware-overview">
    <p className="hardware-intro">{tr("基于当前任务的已选器件与几何结果生成；体积和尺寸仅用于第一轮工程比较。")}</p>
    <div className="hardware-overview-grid">
      <HardwareVolumeBreakdown visuals={visuals} />
      <HardwareAssembly visuals={visuals} />
    </div>
  </div>;
}

function EfficiencySpecialized({ data }: { data: Json }) {
  if (!object(data)) return null;
  return <>
    <EfficiencyChart data={data} />
    <ScatterChart title={tr("损耗分解 · 固定硬件负载扫描")} points={data.points} xKey="load_ratio" yKey="total_loss" labelKey="load_ratio" />
    <ScatterChart title={tr("功率因数扫描 · 效率")} points={data.pf_points} xKey="power_factor" yKey="efficiency" labelKey="power_factor" />
  </>;
}

export default function Results({
  result,
  artifacts,
}: {
  result: Result | null;
  artifacts: Artifact[];
}) {
  useLanguage();
  const [tab, setTab] = useState(0);
  const [key, title, chinese] = sections[tab];
  const summary = result?.summary;
  const value: Json | undefined =
    key === "summary" && summary
      ? {
          candidate: summary.candidate ?? null,
          request: summary.request ?? null,
          status: summary.status ?? null,
        }
      : key === "devices" && summary && object(summary.hardware)
        ? summary.hardware.semiconductor
      : key === "capacitor_pf"
        ? summary?.capacitor
      : key === "inductor_pf"
        ? summary?.magnetic
      : key === "inductor" && summary
        ? {
            magnetic: summary.magnetic ?? null,
            loss: summary.loss ?? null,
            thermal: summary.thermal ?? null,
            geometry: summary.geometry ?? null,
          }
      : summary?.[key];
  const unavailable =
    value === undefined ||
    value === null ||
    (object(value) && (value.available === false ||
      ["blocked", "unavailable", "not_available", "not_evaluated", "failed", "not_applicable"].includes(String(value.status))));
  const stageWarnings = object(value) && object(value.metadata) && Array.isArray(value.metadata.warnings)
    ? value.metadata.warnings.map(format) : [];
  const previewStage = key === "capacitor_pf" ? "capacitor" : key === "inductor_pf" || key === "inductor" ? "magnetic" : key;
  const preview = artifacts.find((a) => a.stage === previewStage && a.media_type === "image/png");
  const candidate =
    summary && object(summary.candidate) ? summary.candidate : {};
  return (
    <section className={`results panel${result ? "" : " results-awaiting"}`} aria-label={tr("设计结果")}>
      <div className="panel-head">
        <div>
          <h2>{tr("设计结果")}</h2>
        </div>
        <span className="tag">{result ? tr("已加载") : tr("等待设计")}</span>
      </div>
      <div className="tabs" role="tablist" aria-label={tr("结果页面")}>
        {sections.map(([, name], i) => (
          <button
            id={`tab-${i}`}
            key={i}
            role="tab"
            aria-selected={tab === i}
            aria-controls="result-panel"
            onClick={() => setTab(i)}
          >
            {tr(name)}
          </button>
        ))}
      </div>
      <div
        id="result-panel"
        role="tabpanel"
        aria-labelledby={`tab-${tab}`}
        className="result-content"
      >
        <h3>
          {tr(chinese)}
        </h3>
        {!result ? (
          <div className="empty result-placeholder">
            <span className="result-signal" aria-hidden="true">∿</span>
            <h3>{tr("从一次设计开始")}</h3>
            <p>{tr("填写左侧参数并运行设计。结果、警告与文件将在这里显示。")}</p>
          </div>
        ) : key === "files" ? (
          <>
            <p className="muted">{tr("下载当前任务生成的文件。")}</p>
            {artifacts.length === 0 ? (
              <p>{tr("此任务尚未生成可下载文件。")}</p>
            ) : (
              <ul className="file-list">
                {artifacts.map((a) => (
                  <li key={a.id}>
                    <div>
                      <strong>{a.name}</strong>
                      <small>
                        {a.media_type} · {(a.size / 1024).toFixed(1)} KB{a.stage ? tr(" · 阶段：{0}", stageText(a.stage)) : ""}
                        {a.schema_version ? tr(" · 格式版本：{0}", a.schema_version) : ""}
                        {a.sha256 ? <><br /><code className="checksum">SHA-256: {a.sha256}</code></> : ""}
                      </small>
                    </div>
                    <ArtifactDownload artifact={a} />
                  </li>
                ))}
              </ul>
            )}
            <details>
              <summary>{tr("查看完整结果 JSON")}</summary>
              <pre>{JSON.stringify(result, null, 2)}</pre>
            </details>
          </>
        ) : unavailable ? (
          <div className="empty">
            <h3>{object(value) && value.status === "blocked" ? tr("此阶段被阻塞") : tr("此阶段尚未提供数据")}</h3>
            <p>{object(value) && value.blocked_reason ? messageText(format(value.blocked_reason)) : tr("当前任务没有可用的 {0} 结果。", tr(title))}</p>
            {stageWarnings.map((warning, i) => <p key={i}>{messageText(warning)}</p>)}
          </div>
        ) : (
          <>
            {key === "summary" && (
              <div className="metrics">
                {[
                  ["inductance", tr("电感")],
                  ["capacitance", tr("电容")],
                  ["duty", tr("占空比")],
                  ["output_current", tr("输出电流")],
                ].map(([name, label]) => {
                  const v = candidate[name];
                  return (
                    <div key={name}>
                      <span>{label}</span>
                      <strong>{object(v) ? format(v.value) : "—"}</strong>
                      <small>{object(v) ? String(v.unit ?? "") : ""}</small>
                    </div>
                  );
                })}
              </div>
            )}
            {key === "waveform" && !(object(value) && object(value.samples)) && (
              <p className="notice">{tr("当前报告提供波形统计值，未包含时域采样序列。")}</p>
            )}
            {key === "waveform" && <WaveformChannels data={value!} />}
            {key === "capacitor_pf" && <CapacitorPareto data={value!} />}
            {key === "inductor_pf" && object(value) && <ScatterChart title={tr("磁件候选比较 · 体积/损耗")} points={value.candidate_comparison} xKey="volume_m3" yKey="loss_w" />}
            {key === "inductor" && summary?.geometry && <GeometryComparison data={summary.geometry} />}
            {key === "geometry" && <GeometryComparison data={value!} />}
            {key === "efficiency_sweep" && <EfficiencySpecialized data={value!} />}
            {key === "hardware" && summary && <HardwareOverview summary={summary} />}
            {preview && safeDownload(preview.download_url) && <ArtifactImage artifact={preview} alt={tr("{0} · 当前任务计算曲线", tr(title))} />}
            {stageWarnings.map((warning, i) => <p className="notice" key={i}>{messageText(warning)}</p>)}
            <DataTable key={`${tab}-${result.job_id}`} value={object(value) ? Object.fromEntries(Object.entries(value).filter(([name]) =>
              !["samples", "pareto", "candidate_comparison"].includes(name),
            )) : value!} />
          </>
        )}
      </div>
    </section>
  );
}
