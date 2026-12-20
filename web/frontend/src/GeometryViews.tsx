import { useState } from "react";
import type { Json } from "./api";
import { t as tr } from "./i18n";
import { available, fields, format, number, reading, records, type Fields } from "./reportValues";
import { roleLabel } from "./ResultReadouts";
import { DimensionDrawing, drawingScale, type Dimensions, type View } from "./DimensionDrawing";

function dimensions(w: Json | undefined, h: Json | undefined, d: Json | undefined): Dimensions | undefined {
  const width = number(w), height = number(h), depth = number(d);
  return width && height && depth && width > 0 && height > 0 && depth > 0 ? { width, height, depth } : undefined;
}

export function magneticDimensions(layout: Fields) {
  return dimensions(layout.overall_width_mm, layout.overall_height_mm, layout.overall_depth_mm)
    ?? dimensions(layout.outer_width_mm, layout.outer_height_mm, layout.outer_depth_mm);
}

function size(dims: Dimensions) {
  return [dims.width, dims.height, dims.depth].map(format).join(" × ") + " mm";
}

function ViewHeader({ title, mode, change }: { title: string; mode: View; change: (view: View) => void }) {
  return <div className="hardware-figure-head">
    <figcaption>{title}</figcaption>
    <div className="mini-tabs" role="tablist" aria-label={title}>
      {(["2D", "3D"] as const).map(view => <button key={view} role="tab" aria-selected={mode === view}
        onClick={() => change(view)}>{view}</button>)}
    </div>
  </div>;
}

export function GeometryComparison({ data }: { data: Json }) {
  const [mode, setMode] = useState<View>("2D");
  if (!available(data)) return null;
  const order = ["min_volume", "min_loss", "recommended"];
  const targets = records(data.targets).sort((a,b) => order.indexOf(String(a.role)) - order.indexOf(String(b.role)))
    .map(target => {
      const layout = fields(target.layout);
      return { target, layout, dims: magneticDimensions(layout) };
    });
  if (!targets.length) return <p className="notice">{String(fields(data.metadata).summary || tr("尺寸未提供"))}</p>;
  const scale = drawingScale(targets.flatMap(t => t.dims ?? []), mode);
  return <figure className="chart geometry-comparison">
    <ViewHeader title={tr("磁件外形尺寸对比 · 同一比例")} mode={mode} change={setMode} />
    <p className="geometry-note">{tr("图形按报告提供的整体外形尺寸绘制，内部结构不作推断。")}</p>
    <div className="geometry-grid">
      {targets.map(({ target, layout, dims }, index) =>
        <article key={`${target.role}-${target.design_id}-${index}`} className="geometry-target">
          <strong>{roleLabel(String(target.role || target.label))}</strong>
          {dims ? <DimensionDrawing items={[{ dimensions: dims }]} mode={mode} scale={scale} />
            : <p>{tr("尺寸未提供")}</p>}
          <dl className="geometry-meta">
            <div><dt>{tr("磁芯")}</dt><dd>{reading(layout.core_name)}</dd></div>
            <div><dt>{tr("匝数")}</dt><dd>{reading(layout.turns)}</dd></div>
            <div><dt>{tr("外形尺寸")}</dt><dd>{dims ? size(dims) : "—"}</dd></div>
            <div><dt>{tr("体积")} / {tr("损耗")}</dt><dd>{reading(target.volume)} / {reading(target.loss)}</dd></div>
            <div><dt>{tr("设计编号")}</dt><dd>{reading(target.design_id)}</dd></div>
          </dl>
          {target.duplicate_of && <small>{tr("同 {0}", roleLabel(String(target.duplicate_of)))}</small>}
          {target.error && <small>{String(target.error)}</small>}
          {layout.warning && <small>{String(layout.warning)}</small>}
        </article>)}
    </div>
  </figure>;
}

function packageDimensions(layout: Fields) {
  return dimensions(layout.package_body_width_mm, layout.package_body_height_mm, layout.package_body_thickness_mm);
}

export function SemiconductorGeometry({ data }: { data: Json }) {
  const [mode, setMode] = useState<View>("2D");
  if (!available(data)) return null;
  const targets = records(data.targets);
  if (!targets.length && data.layout) targets.push({ layout: data.layout, label: tr("已选封装") });
  if (!targets.length) return null;
  const schemes = targets.map(target => {
    const roles = records(target.roles);
    const packages = (roles.length ? roles : [target]).map(role => {
      const layout = fields(role.layout);
      return { role, layout, dims: packageDimensions(layout) };
    });
    const layout = fields(target.layout);
    const sink = target.estimated_sink_dims_mm;
    const estimated = Array.isArray(sink) && sink.length === 3 ? dimensions(sink[0], sink[1], sink[2]) : undefined;
    return { target, packages, sink: estimated ?? dimensions(layout.sink_width_mm, layout.sink_height_mm, layout.sink_depth_mm) };
  });
  const packageScale = drawingScale(schemes.flatMap(s => s.packages.flatMap(p => p.dims ?? [])), mode);
  const sinkScale = drawingScale(schemes.flatMap(s => s.sink ?? []), mode);
  return <figure className="chart geometry-comparison semiconductor-geometry">
    <ViewHeader title={tr("半导体封装与散热器尺寸")} mode={mode} change={setMode} />
    <p className="geometry-note">{tr("按器件封装及散热器报告尺寸绘制。")}</p>
    {schemes.map(({ target, packages, sink }, i) => <section key={String(target.scheme_id ?? i)}>
      <h4>{String(target.label ?? target.scheme_id ?? tr("方案"))}
        {target.scheme_id && target.scheme_id === data.recommended_scheme_id && <span className="tag">{tr("推荐")}</span>}
      </h4>
      <div className="geometry-grid">
        {packages.map(({ role, layout, dims }, j) => <article className="geometry-target" key={String(role.role ?? j)}>
          <strong>{role === target ? tr("封装") : String(role.label ?? role.role ?? tr("封装"))}</strong>
          {dims ? <DimensionDrawing items={[{ dimensions: dims, thickness: true }]} mode={mode} scale={packageScale} />
            : <p>{tr("封装尺寸未提供")}</p>}
          <dl className="geometry-meta">
            <div><dt>{tr("型号")}</dt><dd>{reading(role.part_number)}</dd></div>
            <div><dt>{tr("封装")}</dt><dd>{reading(role.package ?? layout.package)}</dd></div>
            {dims && <div><dt>{tr("封装尺寸")}</dt><dd>{size(dims)}</dd></div>}
            {(number(layout.package_hole_diameter_mm) ?? 0) > 0 &&
              <div><dt>{tr("安装孔直径")}</dt><dd>{format(layout.package_hole_diameter_mm)} mm</dd></div>}
          </dl>
        </article>)}
        {sink && <article className="geometry-target">
          <strong>{tr("散热器")}</strong>
          <DimensionDrawing items={[{ dimensions: sink }]} mode={mode} scale={sinkScale} />
          <dl className="geometry-meta">
            <div><dt>{tr("散热器尺寸")}</dt><dd>{size(sink)}</dd></div>
          </dl>
        </article>}
      </div>
    </section>)}
  </figure>;
}
