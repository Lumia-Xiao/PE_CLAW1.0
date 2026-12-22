import { useId } from "react";

type Point = readonly [x: number, y: number, z: number];
type Quad = readonly [Point, Point, Point, Point];
const tau = 2 * Math.PI;
const project = ([x, y, z]: Point) => [30 + .885 * x + .55 * y, 141 - .192 * x + .64 * y - .91 * z];
const points = (vertices: readonly Point[]) => vertices.map(p => project(p).map(n => n.toFixed(2)).join(",")).join(" ");
const plane = (z = 0) => `matrix(.885,-.192,.55,.64,30,${141 - .91 * z})`;

function block(x: number, y: number, w: number, d: number, z: number, h: number) {
  const top: Quad = [[x, y, z+h], [x+w, y, z+h], [x+w, y+d, z+h], [x, y+d, z+h]];
  const base: Quad = [[x, y, z], [x+w, y, z], [x+w, y+d, z], [x, y+d, z]];
  return {
    top: points(top),
    front: points([top[3], top[2], base[2], base[3]]),
    left: points([top[0], top[3], base[3], base[0]]),
  };
}

function Block({ x, y, w, d, z = 0, h, fill }: {
  x: number; y: number; w: number; d: number; z?: number; h: number;
  fill: readonly [top: string, front: string, left: string];
}) {
  const faces = block(x, y, w, d, z, h);
  return <>
    <polygon points={faces.left} fill={fill[2]} />
    <polygon points={faces.front} fill={fill[1]} />
    <polygon points={faces.top} fill={fill[0]} />
  </>;
}

function ArcWall({ x, y, r, top, bottom, fill, from = .556, to = .556 + Math.PI }: {
  x: number; y: number; r: number; top: number; bottom: number; fill: string; from?: number; to?: number;
}) {
  const brim = (z: number): Point[] => Array.from({ length: 25 }, (_, i) => {
    const a = from + (to - from) * i / 24;
    return [x + r * Math.cos(a), y + r * Math.sin(a), z];
  });
  return <polygon points={points([...brim(top), ...brim(bottom).reverse()])} fill={fill} />;
}

function Capacitor({ x, y, h, r, id }: { x: number; y: number; h: number; r: number; id: string }) {
  return <g className="converter-capacitor">
    <g transform={plane()}>
      <circle cx={x+3} cy={y+4} r={r+5} fill="#020c22" opacity=".72" />
      <circle cx={x} cy={y} r={r+3} fill="none" stroke="#8ebbcf" strokeOpacity=".62" />
    </g>
    <ArcWall x={x} y={y} r={r} top={h} bottom={1} fill={`url(#${id}-sleeve)`} />
    <ArcWall x={x} y={y} r={r+.12} top={h-3} bottom={5} from={1.06} to={1.48} fill="#a5c9de" />
    <ArcWall x={x} y={y} r={r+.15} top={h} bottom={h-3.5} fill={`url(#${id}-metal)`} />
    <g transform={plane(h)}>
      <circle cx={x} cy={y} r={r} fill={`url(#${id}-metal)`} stroke="#d7efff" strokeWidth="1.1" />
      <circle cx={x} cy={y} r={r-3.1} fill="none" stroke="#6888a1" opacity=".8" />
      <path d={`M${x-9} ${y-6} L${x} ${y} L${x+9} ${y-6} M${x} ${y} v10`} fill="none" stroke="#48647c" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  </g>;
}

function Terminal({ x, y, id }: { x: number; y: number; id: string }) {
  return <g className="converter-terminal">
    <Block x={x+3} y={y+3} w={52} d={77} h={2} fill={["#020e25", "#020e25", "#020e25"]} />
    <Block x={x} y={y} w={50} d={75} h={26} fill={["#2a577f", "#112b48", "#173853"]} />
    {[y+19, y+55].map(cy => <g key={cy}>
      <Block x={x+5} y={cy-12} w={40} d={24} z={25} h={4} fill={["#376e9b", "#1d446b", "#214e74"]} />
      <g transform={plane(29)}>
        <circle cx={x+25} cy={cy} r={9} fill="#091c31" />
        <circle cx={x+25} cy={cy} r={6.8} fill={`url(#${id}-metal)`} stroke="#a3cadc" />
        <path d={`M${x+20},${cy+2} l10,-4`} stroke="#344c60" strokeWidth="1.8" />
      </g>
      <polygon points={points([[x, cy-9, 9], [x, cy-9, 20], [x, cy+9, 20], [x, cy+9, 9]])} fill="#061427" stroke="#4c7594" />
    </g>)}
    <path d={`M${x+2},${y+37.5} h46`} transform={plane(26.1)} stroke="#102c48" strokeWidth="1.3" />
  </g>;
}

function Mosfet({ x, y, name }: { x: number; y: number; name: string }) {
  return <g className="converter-switch">
    <g transform={plane(1.4)}>
      {[6, 15, 24].map(dy => <rect key={dy} x={x-14} y={y+dy} width={20} height={4.5} rx="1.3" fill="#c3d9df" />)}
      <rect x={x+47} y={y+2} width="17" height="31" rx="2" fill="#abcedb" />
    </g>
    <Block x={x} y={y} w={55} d={34} h={9} fill={["#203753", "#091a2f", "#142640"]} />
    <g transform={plane(9.1)}>
      <rect x={x+1} y={y+1} width="53" height="32" rx="2" fill="none" stroke="#5683a2" strokeOpacity=".64" />
      <circle cx={x+6} cy={y+7} r="1.5" fill="#91c4d5" />
      <text x={x+13} y={y+16} className="converter-mark" fontSize="9">{name}</text>
      <path d={`M${x+13},${y+22} h24 m-24,4 h16`} stroke="#50748f" strokeWidth="1" />
    </g>
  </g>;
}

// Draw the visible surfaces of the ferrite torus and the copper bands in depth order.
// The illustration is independent of the selected topology and simulation values.
function inductorMesh() {
  const cx = 378, cy = 177, radius = 32, tube = 12;
  const mesh: { depth: number; points: string; color: string }[] = [];
  const torus = (u: number, v: number, r: number): Point => [
    cx + (radius + r * Math.cos(v)) * Math.cos(u),
    cy + (radius + r * Math.cos(v)) * Math.sin(u),
    16 + r * Math.sin(v),
  ];
  function surface(u0: number, u1: number, v0: number, v1: number, r: number, copper: boolean) {
    const u = (u0+u1)/2, v = (v0+v1)/2;
    const nx = Math.cos(u) * Math.cos(v), ny = Math.sin(u) * Math.cos(v), nz = Math.sin(v);
    const facing = -.50 * nx + .805 * ny + .672 * nz;
    if (facing < -.06) return;
    const lit = Math.max(0, -.44 * nx - .32 * ny + .82 * nz);
    const specular = Math.pow(Math.max(0, -.26 * nx + .22 * ny + .93 * nz), 16);
    const base = copper ? [111, 56, 35] : [25, 34, 48];
    const diffuse = copper ? [121, 82, 53] : [41, 57, 66];
    const color = base.map((c, i) => Math.min(255, Math.round(c + lit * diffuse[i] + specular * (copper ? 51 : 25))));
    const p = torus(u, v, r);
    mesh.push({
      depth: -.50*p[0] + .805*p[1] + .672*p[2],
      points: points([torus(u0,v0,r), torus(u1,v0,r), torus(u1,v1,r), torus(u0,v1,r)]),
      color: `rgb(${color.join(",")})`,
    });
  }
  for (let i = 0; i < 48; i++) for (let j = 0; j < 18; j++) {
    surface(i*tau/48, (i+1)*tau/48, j*tau/18, (j+1)*tau/18, tube, false);
  }
  for (let i = 0; i < 16; i++) for (let j = 0; j < 18; j++) {
    const u = i*tau/16 + .04;
    surface(u, u+.22, j*tau/18, (j+1)*tau/18, tube+1.1, true);
  }
  return mesh.sort((a,b) => a.depth-b.depth);
}

const coil = inductorMesh();
const powerTraces = [
  "M76 150 H111 L128 133 H174 L193 151 H226",
  "M279 153 H302 L325 176 H343",
  "M416 176 H452 L473 154 H529 M473 154 V126 H509",
];
const switchTap = "M279 196 H307 L325 176";
const returnTrace = "M76 207 H112 L148 245 H467 L505 207 H532 M212 221 H201 L177 245";
const driverTraces = [
  "M231 266 H190 L161 237 H108 M220 270 H182 L153 241 H104 M225 275 H181 L163 257 H140",
  "M250 265 H267 L280 252 H292 L310 234 V204 M247 273 H268 L286 254 H305 L321 238 V209",
  "M289 191 H304 L314 181 M196 232 H212 L221 241 H253 M221 279 H205 L187 295 H151",
  "M435 227 H453 L459 233 H474 M505 238 H488 L470 256 H449 M104 106 H77 L66 117 V130",
  "M510 80 H480 L472 88 H441 M486 83 H522 L539 100 V126 M445 133 H427 L416 123 H403",
];
const mounting = [[23,23], [557,23], [23,307], [557,307]];
const testPads = [[105,106], [140,257], [151,295], [449,256], [475,233], [441,88], [403,123]];

export function ConverterBoard() {
  const id = useId();
  return <svg className="circuit-board" viewBox="0 0 747 385" focusable="false">
    <defs>
      <linearGradient id={`${id}-substrate`} x2=".85" y2="1">
        <stop stopColor="#214b66" /><stop offset=".52" stopColor="#173b5a" /><stop offset="1" stopColor="#0a2547" />
      </linearGradient>
      <linearGradient id={`${id}-rim`} x2="1" y2="0">
        <stop stopColor="#346c92" /><stop offset=".32" stopColor="#59a6bd" /><stop offset="1" stopColor="#16628f" />
      </linearGradient>
      <linearGradient id={`${id}-metal`} x2="1" y2="1">
        <stop stopColor="#566e8d" /><stop offset=".28" stopColor="#d4e6f4" />
        <stop offset=".53" stopColor="#99b4cc" /><stop offset=".75" stopColor="#e1f0fa" /><stop offset="1" stopColor="#4c6c87" />
      </linearGradient>
      <linearGradient id={`${id}-sleeve`} x2="1" y2="0">
        <stop stopColor="#091a31" /><stop offset=".27" stopColor="#204e71" />
        <stop offset=".47" stopColor="#2d648a" /><stop offset=".73" stopColor="#143550" /><stop offset="1" stopColor="#091827" />
      </linearGradient>
      <pattern id={`${id}-texture`} width="7" height="7" patternUnits="userSpaceOnUse">
        <path d="M0 7 7 0" stroke="#b4d6e7" strokeOpacity=".14" strokeWidth=".5" />
      </pattern>
      <radialGradient id={`${id}-shadow`}>
        <stop stopColor="#02091a" stopOpacity=".85" /><stop offset="1" stopColor="#02091a" stopOpacity="0" />
      </radialGradient>
    </defs>
    <ellipse cx="377" cy="253" rx="352" ry="121" fill={`url(#${id}-shadow)`} />
    <g transform={plane(-11)}>
      <rect width="580" height="330" rx="15" fill="#071b38" stroke="#061329" strokeWidth="2" />
    </g>
    <g transform={plane(-6)}>
      <rect width="580" height="330" rx="15" fill={`url(#${id}-rim)`} stroke="#2e6585" />
    </g>
    <g transform={plane()}>
      <rect width="580" height="330" rx="15" fill={`url(#${id}-substrate)`} stroke="#79dff6" strokeWidth="1.8" />
      <rect x="2" y="2" width="576" height="326" rx="13" fill={`url(#${id}-texture)`} />
      <rect x="11" y="11" width="558" height="308" rx="11" fill="none" stroke="#749cb5" strokeOpacity=".68" />
      <path d="M51 28 H529 M50 300 H530 M37 55 V119 M541 243 V274 H519 M36 243 V273 H65" fill="none" stroke="#84bccb" strokeOpacity=".43" />
      <path d={returnTrace} fill="none" stroke="#0b223a" strokeWidth="16" strokeLinejoin="round" />
      <path d={returnTrace} fill="none" stroke="#487e9e" strokeOpacity=".7" strokeWidth="11" strokeLinejoin="round" />
      <path d={switchTap} fill="none" stroke="#9a7359" strokeWidth="9" strokeLinejoin="round" />
      {powerTraces.map((d, i) => <g key={d}>
        <path d={d} fill="none" stroke="#0f2943" strokeWidth="18" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={i === 1 ? "#9a7359" : "#528fa8"} strokeWidth="12" strokeLinejoin="round" />
        <path d={d} fill="none" stroke={i === 1 ? "#e5ab73" : "#8acee3"} strokeOpacity=".72" strokeWidth="2" />
        <path className={`converter-pulse converter-pulse-${i}`} d={d} pathLength="100" />
      </g>)}
      {driverTraces.map(d => <path key={d} d={d} fill="none" stroke="#8dbed2" strokeOpacity=".66" strokeWidth="1.5" strokeLinejoin="round" />)}
      {mounting.map(([x,y]) => <g key={`${x}-${y}`}>
        <circle cx={x} cy={y} r="10" fill="#98baca" />
        <circle cx={x} cy={y} r="6.8" fill="#061524" stroke="#476a84" strokeWidth="1.2" />
        <circle cx={x-1} cy={y+1} r="3.1" fill="#030c1d" />
      </g>)}
      {testPads.map(([x,y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.9" fill="#d6aa6b" stroke="#ecdbc2" strokeWidth=".65" />)}
      {[ [113,191,7], [208,101,6], [305,260,9], [435,202,8], [444,62,8] ].map(([x,y,n]) =>
        <g key={x}>{Array.from({ length: n }, (_, i) => <circle key={i} cx={x+i*7} cy={y} r="1.65" fill="#0a243d" stroke="#839dab" strokeWidth=".7" />)}</g>
      )}
      <g className="converter-mark" fontSize="9">
        <text x="53" y="78" fontSize="18" letterSpacing="2.5">DC/DC</text>
        <text x="54" y="94" fontSize="9" letterSpacing="2.1">SYNC BUCK</text>
        <text x="31" y="238" fontSize="13">VIN</text>
        <text x="512" y="239" fontSize="13">VOUT</text>
        <text x="121" y="53">CIN</text>
        <text x="452" y="47">COUT</text>
        <text x="311" y="138">SW</text>
        <text x="366" y="239" fontSize="12">L1</text>
        <text x="218" y="301">U1 · GATE DRIVER</text>
        <text x="64" y="289" fontSize="8" letterSpacing="1.4">PE-CLAW</text>
        <path d="M144 302 h49 m196 0 h81" fill="none" stroke="#a4c6da" strokeWidth="1.2" strokeDasharray="7 3" />
      </g>
    </g>
    <Capacitor x={510} y={104} r={18} h={48} id={id} />
    <Capacitor x={468} y={105} r={18.5} h={48} id={id} />
    <Capacitor x={173} y={116} r={19} h={53} id={id} />
    <Capacitor x={128} y={118} r={19} h={53} id={id} />
    <Block x={218} y={63} w={83} d={76} h={3} fill={["#917751", "#4b4540", "#605950"]} />
    <Block x={219} y={64} z={3} w={81} d={61} h={6} fill={["#597990", "#233e5a", "#324d64"]} />
    {Array.from({ length: 8 }, (_, i) => <Block key={i} x={293-i*10} y={67} z={9} w={4} d={55} h={25}
      fill={["#98b5cb", "#34516b", "#4b6982"]} />)}
    <Terminal x={525} y={144} id={id} />
    <Mosfet x={226} y={137} name="Q1" />
    <Mosfet x={226} y={195} name="Q2" />
    <g className="converter-inductor">
      <ellipse cx={project([378,177,0])[0]} cy={project([378,177,0])[1]+2} rx="47" ry="25" fill="#05172c" opacity=".62" />
      <path d="M333 178 H347 M409 178 H423" transform={plane(3)} stroke="#d18d53" strokeWidth="5" strokeLinecap="round" />
      {coil.map((face, i) => <polygon key={i} points={face.points} fill={face.color} stroke={face.color} strokeWidth=".58" />)}
    </g>
    <g transform={plane(1.7)}>
      {Array.from({ length: 8 }, (_, i) => <rect key={i} x={218+i*6.3} y="260" width="2.9" height="31" fill="#b1cbd7" />)}
    </g>
    <Block x={216} y={264} w={51} d={22} h={6} fill={["#253a53", "#0a1b30", "#142842"]} />
    <g transform={plane(6.2)}>
      <circle cx="222" cy="270" r="1.5" fill="#a4cbdb" />
      <path d="M228 271h26m-26 5h16" stroke="#7a9bac" strokeWidth=".95" />
    </g>
    <Terminal x={28} y={136} id={id} />
    <g transform={plane(1)}>
      {[[92,109],[100,109],[180,225],[191,225],[184,277],[192,277],[295,267],[305,272],[449,219],[458,219],[478,257],[487,248],[505,242]].map(([x,y]) =>
        <g key={`${x}-${y}`}>
          <rect x={x-1} y={y-1} width="9" height="5.5" rx=".6" fill="#9cbac8" />
          <rect x={x+1} y={y-.8} width="5" height="5.1" rx=".45" fill="#324757" />
        </g>
      )}
    </g>
  </svg>;
}
