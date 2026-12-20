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
};

const initial = { yaw: -0.65, pitch: 0.42 };
type Rotation = typeof initial;

export function drawingScale(items: Dimensions[], mode: View) {
  // The space diagonal bounds every projection, including stacked cores seen end-on.
  if (mode === "3D") return 184 / Math.max(1, ...items.map(d => Math.hypot(d.width, d.height, d.depth)));
  const largest = (axis: keyof Dimensions) => Math.max(1, ...items.map(d => d[axis]));
  return Math.min(238 / (largest("width") + largest("depth")), 154 / largest("height"));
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
const anchors = [[180, 262], [61, 18], [299, 18]];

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
      values.map((value, axis) => {
        const bit = 1 << axis;
        const [tx, ty] = anchors[axis];
        const dx = points[bit][0] - points[0][0], dy = points[bit][1] - points[0][1];
        const length = Math.hypot(dx, dy);
        // Select the silhouette edge facing the label instead of drawing through the solid.
        const side = (tx - 180)*(-dy) + (ty - 140)*dx >= 0 ? 1 : -1;
        const nx = -dy * side / (length || 1), ny = dx * side / (length || 1);
        const distance = ([x, y]: number[]) => x*nx + y*ny;
        const start = points.reduce((best, point, i) =>
          !(i & bit) && distance(point) > distance(points[best]) ? i : best, 0);
        const [x, y] = points[start], [u, v] = points[start + bit];
        const ox = nx*12, oy = ny*12;
        return <g key={axis} className="model-dimension">
          {length > 5 && <>
            <path d={`M${x} ${y}l${nx*17} ${ny*17} M${u} ${v}l${nx*17} ${ny*17}`} className="dimension-extension" />
            <line className="dimension-line" x1={x+ox} y1={y+oy} x2={u+ox} y2={v+oy} />
          </>}
          <line x1={(x+u)/2+ox} y1={(y+v)/2+oy} x2={tx} y2={ty} className="dimension-leader" />
          <rect x={tx-57} y={ty-12} width="114" height="24" rx="6" />
          <text x={tx} y={ty+4} textAnchor="middle">{labels[axis]} {format(value)} mm</text>
        </g>;
      })}
  </>;
}

export function DimensionDrawing({ items, mode, scale, name }: {
  items: Drawing[]; mode: View; scale?: number; name?: string;
}) {
  const marker = `dim-${useId().replace(/:/g, "")}`;
  const [rotation, setRotation] = useState(initial);
  const drag = useRef<(Rotation & { id: number; x: number; y: number }) | null>(null);
  const solid = mode === "3D";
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
      <defs><marker id={marker} viewBox="0 0 8 8" refX="0" refY="4" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
        <path d="M8 0L0 4L8 8" fill="none" stroke="var(--signal)" strokeWidth="1.4" />
      </marker></defs>
      {items.map((item, index) => {
        const ratio = scale ?? drawingScale([item.dimensions], mode);
        return <g key={index} transform={`translate(${360*index} ${solid ? 0 : 10})`}
          color={item.color ?? "var(--signal)"} style={{ "--arrow": `url(#${marker})` } as CSSProperties}>
          {solid ? <SolidView item={item} scale={ratio} rotation={rotation} /> : <FlatView item={item} scale={ratio} />}
          {item.title && <text x="180" y={height+12} textAnchor="middle" className="assembly-label">{item.title}</text>}
        </g>;
      })}
    </svg>
    {solid && <div className="model-controls">
      <small className="model-hint">{tr("按住并拖动旋转 · 方向键微调")}</small>
      <button type="button" className="model-reset" onClick={() => setRotation(initial)}>{tr("重置视角")}</button>
    </div>}
  </div>;
}
