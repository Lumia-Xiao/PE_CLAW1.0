import { Fragment, useEffect, useState } from "react";
import { artifactBlob, safeDownload, type Artifact, type Json, type Result } from "./api";
import { messageText, stageText, t as tr, useLanguage } from "./i18n";
import { available, fields, format, number, object, reading, records } from "./reportValues";
import { DesignSummary, roleLabel, StageReadout } from "./ResultReadouts";
import { EfficiencySpecialized, Pareto, WaveformChannels } from "./ResultCharts";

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
  const group = (row: Row) => row.name.split(".")[0];
  const groups: Record<string, string> = {
    candidate: "设计点综合", request: "设计参数", status: "设计判定", operating_point: "运行点输入",
    ripple: "纹波对照", operating: "波形运行点",
    selected_devices: "已选器件", input: "输入电容", output: "输出电容", representatives: "代表方案",
    magnetic: "磁性器件", loss: "损耗", thermal: "热分析", geometry: "几何", points: "负载扫描", pf_points: "功率因数扫描",
  };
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
              <Fragment key={`${row.name}-${i}`}>
                {row.name.includes(".") && (!i || group(rows[i-1]) !== group(row)) &&
                  <tr className="group-heading"><th colSpan={4}>{tr(groups[group(row)] ?? group(row))}</th></tr>}
                <tr>
                  <td>{row.name}</td>
                  <td>{format(row.value)}</td>
                  <td>{row.unit || "—"}</td>
                  <td className="source">{row.source || "—"}</td>
                </tr>
              </Fragment>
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
function GeometryComparison({ data }: { data: Json }) {
  const [mode, setMode] = useState("2D");
  if (!available(data)) return null;
  const order = ["min_volume", "min_loss", "recommended"];
  const targets = records(data.targets).sort((a, b) => order.indexOf(String(a.role)) - order.indexOf(String(b.role)));
  if (!targets.length) return null;
  const boxes = targets.map(target => {
    const layout = fields(target.layout);
    const w = number(layout.overall_width_mm), h = number(layout.overall_height_mm), d = number(layout.overall_depth_mm);
    const dx = mode === "3D" && d ? d * 0.36 : 0;
    return { target, layout, w, h, d, dx };
  });
  const scale = Math.min(160 / Math.max(1, ...boxes.map(b => (b.w ?? 0) + b.dx)),
    115 / Math.max(1, ...boxes.map(b => (b.h ?? 0) + b.dx)));
  return <figure className="chart geometry-comparison">
    <div className="hardware-figure-head">
      <figcaption>{tr("磁件外形尺寸对比 · 同一比例")}</figcaption>
      <div className="mini-tabs" role="tablist" aria-label={tr("几何")}>
        {["2D", "3D"].map(view => <button key={view} role="tab" aria-selected={mode === view}
          onClick={() => setMode(view)}>{view}</button>)}
      </div>
    </div>
    <div className="geometry-grid" role="img" aria-label={tr("磁件 2D/3D 几何比较")}>
      {boxes.map(({ target, layout, w, h, d, dx }, index) => <div key={index}>
        <strong>{roleLabel(String(target.role || target.label))}</strong>
        {w && h && w > 0 && h > 0 && (mode === "2D" || (d && d > 0)) ?
          <svg viewBox="0 0 180 140">
            <g transform={`translate(${90-(w+dx)*scale/2} 128) scale(${scale})`}>
              {dx > 0 && <>
                <polygon points={`0,${-h} ${dx},${-h-dx} ${w+dx},${-h-dx} ${w},${-h}`} fill="#83acd5" />
                <polygon points={`${w},0 ${w+dx},${-dx} ${w+dx},${-h-dx} ${w},${-h}`} fill="#355987" />
              </>}
              <rect y={-h} width={w} height={h} fill="#5086c6" fillOpacity=".42" stroke="var(--signal)" vectorEffect="non-scaling-stroke" />
            </g>
          </svg> : <p>{tr("尺寸未提供")}</p>}
        <small>{reading(layout.core_name)} · {reading(layout.turns)} {tr("turns")}</small>
        <small>{reading(w)} × {reading(h)} × {reading(d)} mm</small>
        <small>{reading(target.volume)} · {reading(target.loss)}</small>
        <small>{reading(target.design_id)}</small>
        {target.duplicate_of && <small>{tr("同 {0}", roleLabel(String(target.duplicate_of)))}</small>}
        {target.error && <small>{String(target.error)}</small>}
        {layout.warning && <small>{String(layout.warning)}</small>}
      </div>)}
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
          operating_point: summary.operating_point ?? null,
          ripple: summary.ripple ?? null,
          llc_design_requirements: summary.llc_design_requirements ?? {},
          system_validation: summary.system_validation ?? {},
          topology_contract: summary.topology_contract ?? {},
        }
      : key === "devices" && summary && object(summary.hardware)
        ? { ...fields(summary.hardware.semiconductor), semiconductor_topology: summary.semiconductor_topology ?? {}, voltage_checks: summary.semiconductor_voltage_checks ?? {} }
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
  const unavailable = !available(value);
  const stageWarnings = object(value) && object(value.metadata) && Array.isArray(value.metadata.warnings)
    ? value.metadata.warnings.map(format) : [];
  const previewStage = key === "capacitor_pf" ? "capacitor" : key === "inductor_pf" || key === "inductor" ? "magnetic" : key;
  // A refreshed report may share the Files list with the original design.
  const previews = artifacts.some(a => a.id === "action-result-json") ? result?.artifacts : artifacts;
  const preview = previews?.find((a) => a.stage === previewStage && a.media_type === "image/png");
  const data = fields(value);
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
            {key === "summary" && <DesignSummary topology={result.topology} summary={result.summary} />}
            {key === "waveform" && <WaveformChannels data={data} />}
            {key === "capacitor_pf" && <Pareto data={data} magnetic={false} />}
            {key === "inductor_pf" && <Pareto data={data} magnetic />}
            {key === "efficiency_sweep" && <EfficiencySpecialized data={data} />}
            <StageReadout key={key} stage={key} data={data} topology={result.topology} />
            {key === "inductor" && summary?.geometry && <GeometryComparison data={summary.geometry} />}
            {key === "geometry" && (records(data.targets).length
              ? <GeometryComparison data={data} />
              : <p className="notice">{String(fields(data.metadata).summary || tr("尺寸未提供"))}</p>)}
            {key === "hardware" && summary && <HardwareOverview summary={summary} />}
            {preview && safeDownload(preview.download_url) && <ArtifactImage artifact={preview} alt={tr("{0} · 当前任务计算曲线", tr(title))} />}
            {stageWarnings.map((warning, i) => <p className="notice" key={i}>{messageText(warning)}</p>)}
            <details className="report-fields" key={`fields-${key}`} open={key === "summary" || key === "waveform"}>
              <summary>{tr("报告参数与来源")}</summary>
              <DataTable value={object(value) ? Object.fromEntries(Object.entries(value).filter(([name]) =>
                !["samples", "pareto", "candidate_comparison"].includes(name),
              )) : value!} />
            </details>
          </>
        )}
      </div>
    </section>
  );
}
