import { useId, useRef, useState, type CSSProperties, type PointerEvent, type KeyboardEvent } from "react";
import { t as tr } from "./i18n";
import { format } from "./reportValues";

export type Dimensions = { width: number; height: number; depth: number };
export type View = "2D" | "3D";
type Drawing = {
  dimensions: Dimensions;
  thickness?: boolean;
  title?: string;
  illustrative?: boolean;
  color?: string;
  endDetail?: boolean;
};

const initial = { yaw: -0.65, pitch: 0.42 };
type Rotation = typeof initial;

export function drawingScale(items: Dimensions[], mode: View) {
  // The space diagonal bounds every projection, including stacked cores seen end-on.
  if (mode === "3D") return 184 / Math.max(1, ...items.map(d => Math.hypot(d.width, d.height, d.depth)));
  const largest = (axis: keyof Dimensions) => Math.max(1, ...items.map(d => d[axis]));
  return Math.min(238 / (largest("width") + largest("depth")), 154 / largest("height"));
}

function needsEndDetail({ endDetail, dimensions }: Drawing) {
  // Below this size the regular end view leaves too little room for its dimension arrows.
  return endDetail && Math.max(dimensions.height, dimensions.depth) * drawingScale([dimensions], "2D") < 12;
}

function DimensionMarker({ id }: { id: string }) {
  return <defs><marker id={id} viewBox="0 0 8 8" refX="0" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
    <path d="M8 0L0 4L8 8" fill="none" stroke="var(--signal)" strokeWidth="1.4" />
  </marker></defs>;
}

function EndDetail({ dimensions }: { dimensions: Dimensions }) {
  const { height, depth } = dimensions;
  const scale = Math.min(84 / depth, 54 / height);
  const h = height * scale, d = depth * scale;
  const x = 195, center = 61;
  const left = x - d / 2, right = x + d / 2, top = center - h / 2, bottom = center + h / 2;
  return <>
    <text x="180" y="18" textAnchor="middle" className="dimension-detail-caption">{tr("端面放大 · 独立比例")}</text>
    <rect x={left} y={top} width={d} height={h} className="envelope-2d side-view end-section-profile" />
    <path d={`M${left-4} ${top}H${left-24} M${left-4} ${bottom}H${left-24}
      M${left} ${bottom+4}V108 M${right} ${bottom+4}V108`} className="dimension-extension" />
    <line x1={left-19} y1={top} x2={left-19} y2={bottom} className="dimension-line" />
    <text x={left-28} y={center} textAnchor="end" dominantBaseline="central">H {format(height)} mm</text>
    <line x1={left} y1="103" x2={right} y2="103" className="dimension-line" />
    <text x={x} y="125" textAnchor="middle">D {format(depth)} mm</text>
  </>;
}

function HeatsinkProfile({ item, scale }: { item: Drawing; scale: number }) {
  const { width, height } = item.dimensions;
  const w = width * scale, h = height * scale;
  const left = 180 - w / 2, right = left + w, top = 40 - h / 2, bottom = top + h;
  return <>
    <rect x={left} y={top} width={w} height={h} className="envelope-2d heatsink-outline" />
    <path d={`M${left} ${bottom+4}V76 M${right} ${bottom+4}V76`} className="dimension-extension" />
    <line x1={left} x2={right} y1="69" y2="69" className="dimension-line" />
    <text x="180" y="91" textAnchor="middle">W {format(width)} mm</text>
    <line x1="28" x2="332" y1="102" y2="102" className="dimension-divider" />
    <g transform="translate(0 107)"><EndDetail dimensions={item.dimensions} /></g>
  </>;
}

function FlatView({ item, scale }: { item: Drawing; scale: number }) {
  const { width, height, depth } = item.dimensions;
  const w = width * scale, h = height * scale, d = depth * scale;
  const left = 200 - (w + d + 28) / 2, side = left + w + 28;
  const top = 108 - h / 2, bottom = top + h;
  return <>
    <rect x={left} y={top} width={w} height={h} className="envelope-2d" />
    <rect x={side} y={top} width={d} height={h} className="envelope-2d side-view" />
    {item.illustrative ? <text x="180" y="230" textAnchor="middle">{tr("示意尺寸")}</text> : <>
      <path d={`M${left-4} ${top}H${left-24} M${left-4} ${bottom}H${left-24}
        M${left} ${bottom+4}V211 M${left+w} ${bottom+4}V211
        M${side} ${top-4}V11 M${side+d} ${top-4}V11`} className="dimension-extension" />
      <line x1={left-17} y1={top} x2={left-17} y2={bottom} className="dimension-line" />
      <text transform={`translate(${left-27} 108) rotate(-90)`} textAnchor="middle">H {format(height)} mm</text>
      <line x1={left} y1="204" x2={left+w} y2="204" className="dimension-line" />
      <text x={left+w/2} y="226" textAnchor="middle">W {format(width)} mm</text>
      <line x1={side} y1="18" x2={side+d} y2="18" className="dimension-line" />
      <text x={Math.min(300, side+d/2)} y="9" textAnchor="middle">{item.thickness ? "T" : "D"} {format(depth)} mm</text>
    </>}
  </>;
}

// Vertex bits encode width, height and depth. Opposite faces keep their shading as the model turns.
const facePairs = [
  [[0,2,6,4], [1,3,7,5]],
  [[0,1,5,4], [2,3,7,6]],
  [[0,1,3,2], [4,5,7,6]],
];

function EdgeDimension({ points, axis, label, facing }: {
  points: number[][]; axis: number; label: string; facing: number;
}) {
  const bit = 1 << axis;
  const dx = points[bit][0] - points[0][0], dy = points[bit][1] - points[0][1];
  const length = Math.hypot(dx, dy);
  // Only one axis can point directly at the camera. Keep its value legible below the model.
  if (Math.abs(facing) > .999) return <text x="180" y="271" textAnchor="middle">{label}</text>;

  // Keep the baseline readable from the bottom or right of the drawing.
  const direction = dx < 0 || (dx === 0 && dy > 0) ? -1 : 1;
  const ux = direction * dx / length, uy = direction * dy / length;
  const angle = Math.atan2(uy, ux) * 180 / Math.PI;
  // Use alternate silhouette edges so adjacent dimensions don't meet at a corner.
  const widthSlope = (points[1][0] - points[0][0]) * (points[1][1] - points[0][1]);
  let side = axis === 0 ? 1 : -1;
  if (axis === 1 && (widthSlope > 0 || points[4][0] === points[0][0])) side = 1;
  const nx = -uy * side, ny = ux * side;
  const distance = ([x, y]: number[]) => x * nx + y * ny;
  const start = points.reduce((best, point, i) =>
    !(i & bit) && distance(point) > distance(points[best]) ? i : best, 0);
  const x = points[start][0] + dx / 2, y = points[start][1] + dy / 2;
  const half = length / 2;
  // Reserve space around the centre for labels on very small components.
  const offset = Math.max(25, 50 - (x - 180)*nx - (y - 140)*ny);
  return <g className="model-dimension" transform={`translate(${x} ${y}) rotate(${angle})`}>
    <path transform={`translate(0 ${side * (offset - 14)})`}
      d={`M${-half} -5v10 M${half} -5v10 M${-half} 0H${half}`} />
    <text y={side * offset} textAnchor="middle" dominantBaseline="central"
      textLength={label.length > 10 ? 78 : undefined} lengthAdjust="spacingAndGlyphs">{label}</text>
  </g>;
}

function SolidView({ item, scale, rotation }: { item: Drawing; scale: number; rotation: Rotation }) {
  const { width, height, depth } = item.dimensions;
  const cy = Math.cos(rotation.yaw), sy = Math.sin(rotation.yaw);
  const cp = Math.cos(rotation.pitch), sp = Math.sin(rotation.pitch);
  const values = [width, height, depth];
  const labels = ["W", "H", item.thickness ? "T" : "D"];
  const points = Array.from({ length: 8 }, (_, i) => {
    const [x, y, z] = values.map((value, axis) => (i & (1 << axis) ? .5 : -.5) * value * scale);
    return [180 + x*cy - z*sy, 140 - y*cp + (x*sy + z*cy)*sp];
  });
  const normals = [sy*cp, sp, cy*cp];
  return <>
    {facePairs.map((pair, axis) => <polygon key={axis} className={["model-side", "model-top", "model-front"][axis]}
      points={pair[normals[axis] > 0 ? 1 : 0].map(i => points[i].join(",")).join(" ")} />)}
    {item.illustrative ? <text x="180" y="265" textAnchor="middle">{tr("示意尺寸")}</text> :
      values.map((value, axis) => <EdgeDimension key={axis} points={points} axis={axis} facing={normals[axis]}
        label={`${labels[axis]} ${format(value)} mm`} />)}
  </>;
}

export function DimensionDrawing({ items, mode, scale, name }: {
  items: Drawing[]; mode: View; scale?: number; name?: string;
}) {
  const marker = `dim-${useId().replace(/:/g, "")}`;
  const [rotation, setRotation] = useState(initial);
  const drag = useRef<(Rotation & { id: number; x: number; y: number }) | null>(null);
  const solid = mode === "3D";
  const inset = solid && items.length === 1 && needsEndDetail(items[0]) ? items[0] : undefined;
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const origin = drag.current;
    if (origin?.id !== event.pointerId) return;
    setRotation({
      yaw: origin.yaw - (event.clientX - origin.x)*.012,
      pitch: origin.pitch + (event.clientY - origin.y)*.012,
    });
  };
  const keyMove = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = Math.PI / 36;
    const delta: Record<string, [number, number]> = {
      ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
    };
    if (!delta[event.key]) return;
    event.preventDefault();
    const [yaw, pitch] = delta[event.key];
    setRotation(prev => ({ yaw: prev.yaw + yaw, pitch: prev.pitch + pitch }));
  };
  const height = solid ? 280 : 250;
  return <div className={solid ? "dimension-model" : "dimension-flat"}>
    <svg viewBox={`0 0 ${360 * items.length} ${height + (name ? 28 : 0)}`} role="img"
      aria-label={name ?? tr(solid ? "旋转查看模型" : "二维尺寸标注")}
      tabIndex={solid ? 0 : undefined} onKeyDown={solid ? keyMove : undefined}
      onPointerDown={event => {
        if (!solid || !event.isPrimary || event.button !== 0) return;
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, ...rotation };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={move}
      onLostPointerCapture={() => { drag.current = null; }}>
      <DimensionMarker id={marker} />
      {items.map((item, index) => {
        const ratio = scale ?? drawingScale([item.dimensions], mode);
        return <g key={index} transform={`translate(${360*index} ${solid ? 0 : 10})`}
          color={item.color ?? "var(--signal)"} style={{ "--arrow": `url(#${marker})` } as CSSProperties}>
          {solid ? <SolidView item={item} scale={ratio} rotation={rotation} />
            : needsEndDetail(item) ? <HeatsinkProfile item={item} scale={ratio} /> : <FlatView item={item} scale={ratio} />}
          {item.title && <text x="180" y={height+12} textAnchor="middle" className="assembly-label">{item.title}</text>}
        </g>;
      })}
    </svg>
    {solid && <div className="model-controls">
      <small className="model-hint">{tr("按住并拖动旋转 · 方向键微调")}</small>
      <button type="button" className="model-reset" onClick={() => setRotation(initial)}>{tr("重置视角")}</button>
    </div>}
    {inset && <div className="dimension-detail">
      <svg viewBox="0 0 360 136" role="img" aria-label={tr("端面放大 · 独立比例")}>
        <DimensionMarker id={`${marker}-detail`} />
        <g color="var(--signal)" style={{ "--arrow": `url(#${marker}-detail)` } as CSSProperties}>
          <EndDetail dimensions={inset.dimensions} />
        </g>
      </svg>
    </div>}
  </div>;
}
