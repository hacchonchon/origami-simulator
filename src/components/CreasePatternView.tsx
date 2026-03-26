/**
 * CreasePatternView.tsx — 2D 展開図パネル
 *
 * グラフの M/V 辺を vertices_coords_flat（展開図座標）で描画する。
 * これにより、重なった紙を折った場合も全レイヤーの折り線が正しく表示される。
 */

import { useOrigamiStore } from '../stores/useOrigamiStore';
import type { FoldGraph } from '../core/fold/types';

const PAPER_HALF = 0.5;
const SVG_SIZE   = 260;
const MARGIN     = 24;
const DRAW_SIZE  = SVG_SIZE - MARGIN * 2;

function toSVG(x: number, z: number): [number, number] {
  const sx = MARGIN + ((x + PAPER_HALF) / (PAPER_HALF * 2)) * DRAW_SIZE;
  const sy = MARGIN + ((-z + PAPER_HALF) / (PAPER_HALF * 2)) * DRAW_SIZE;
  return [sx, sy];
}

/** 折り線（無限直線）を紙の正方形でクリップ */
function clipLine(
  px: number, pz: number,
  dx: number, dz: number,
): [number, number, number, number] | null {
  const h = PAPER_HALF;
  const hits: number[] = [];

  if (Math.abs(dx) > 1e-10) {
    hits.push((-h - px) / dx, (h - px) / dx);
  }
  if (Math.abs(dz) > 1e-10) {
    hits.push((-h - pz) / dz, (h - pz) / dz);
  }

  const inside = hits.filter((t) => {
    const x = px + t * dx, z = pz + t * dz;
    return x >= -h - 1e-8 && x <= h + 1e-8 && z >= -h - 1e-8 && z <= h + 1e-8;
  });

  if (inside.length < 2) return null;
  inside.sort((a, b) => a - b);
  const t0 = inside[0], t1 = inside[inside.length - 1];
  return [px + t0*dx, pz + t0*dz, px + t1*dx, pz + t1*dz];
}

export function CreasePatternView() {
  const graph        = useOrigamiStore((s) => s.paperState.graph);
  const foldPoint1   = useOrigamiStore((s) => s.foldPoint1);
  const foldPoint2   = useOrigamiStore((s) => s.foldPoint2);
  const foldPointPreview = useOrigamiStore((s) => s.foldPointPreview);
  const mode         = useOrigamiStore((s) => s.mode);

  const point2 = foldPoint2 ?? foldPointPreview;

  // 現在の選択折り線クリップ
  const previewClipped = foldPoint1 && point2
    ? clipLine(
        foldPoint1[0], foldPoint1[2],
        point2[0] - foldPoint1[0], point2[2] - foldPoint1[2],
      )
    : null;

  // fold_type_select 時の右側ハイライト
  const rightHighlight = mode === 'fold_type_select' && foldPoint1 && foldPoint2
    ? computeRightSidePolygon(foldPoint1, foldPoint2) : null;

  return (
    <div style={containerStyle}>
      <div style={titleStyle}>展開図</div>
      <svg width={SVG_SIZE} height={SVG_SIZE} viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`} style={{ display: 'block' }}>
        {/* 紙 */}
        <PaperRect />

        {/* グラフの M/V 辺を展開図座標で描画 */}
        <CreaseEdges graph={graph} />

        {/* プレビュー折り線 */}
        {previewClipped && (() => {
          const [x1,z1,x2,z2] = previewClipped;
          const [sx1,sy1] = toSVG(x1,z1), [sx2,sy2] = toSVG(x2,z2);
          return (
            <line x1={sx1} y1={sy1} x2={sx2} y2={sy2}
              stroke={foldPoint2 ? '#00e87a' : '#ffd000'}
              strokeWidth={foldPoint2 ? 2 : 1.5}
              strokeDasharray={foldPoint2 ? undefined : '5 3'}
              opacity={0.9}
            />
          );
        })()}

        {/* 右側ハイライト */}
        {rightHighlight && (
          <polygon points={rightHighlight} fill="#ffd000" opacity={0.18} />
        )}

        {/* 選択点マーカー */}
        {foldPoint1 && <Dot x={foldPoint1[0]} z={foldPoint1[2]} color="#ffd000" />}
        {foldPoint2 && <Dot x={foldPoint2[0]} z={foldPoint2[2]} color="#00e87a" />}

        <CenterCross />
      </svg>
      <Legend />
    </div>
  );
}

/** グラフの M/V 辺を vertices_coords_flat で描画 */
function CreaseEdges({ graph }: { graph: FoldGraph }) {
  const flat = graph.vertices_coords_flat;
  return (
    <>
      {graph.edges_vertices.map(([a, b], i) => {
        const assignment = graph.edges_assignment[i];
        if (assignment !== 'M' && assignment !== 'V') return null;
        const pa = flat[a], pb = flat[b];
        const [sx1, sy1] = toSVG(pa[0], pa[2]);
        const [sx2, sy2] = toSVG(pb[0], pb[2]);
        const isMtn = assignment === 'M';
        return (
          <line key={i} x1={sx1} y1={sy1} x2={sx2} y2={sy2}
            stroke={isMtn ? '#e03030' : '#2060e0'}
            strokeWidth={1.8}
            strokeDasharray={isMtn ? undefined : '6 3'}
          />
        );
      })}
    </>
  );
}

function PaperRect() {
  const [x0, y0] = toSVG(-PAPER_HALF, PAPER_HALF);
  return (
    <>
      <rect x={x0} y={y0} width={DRAW_SIZE} height={DRAW_SIZE} fill="#f5f0e8" />
      <rect x={x0} y={y0} width={DRAW_SIZE} height={DRAW_SIZE} fill="none" stroke="#888" strokeWidth={1.5} />
    </>
  );
}

function Dot({ x, z, color }: { x: number; z: number; color: string }) {
  const [sx, sy] = toSVG(x, z);
  return (
    <>
      <circle cx={sx} cy={sy} r={6} fill={color} opacity={0.9} />
      <circle cx={sx} cy={sy} r={6} fill="none" stroke="#fff" strokeWidth={1.5} />
    </>
  );
}

function CenterCross() {
  const [cx, cy] = toSVG(0, 0);
  return (
    <g opacity={0.15} stroke="#555" strokeWidth={1} strokeDasharray="2 2">
      <line x1={MARGIN} y1={cy} x2={SVG_SIZE - MARGIN} y2={cy} />
      <line x1={cx} y1={MARGIN} x2={cx} y2={SVG_SIZE - MARGIN} />
    </g>
  );
}

function Legend() {
  return (
    <div style={legendStyle}>
      {[['#e03030', false, '山折り'], ['#2060e0', true, '谷折り'], ['#ffd000', false, '選択中', true]] .map(([c, d, l, isCircle], i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 4, marginRight: 8 }}>
          {isCircle
            ? <div style={{ width: 10, height: 10, borderRadius: '50%', background: String(c) }} />
            : <svg width={20} height={8}><line x1={0} y1={4} x2={20} y2={4} stroke={String(c)} strokeWidth={2} strokeDasharray={d ? '4 2' : undefined} /></svg>
          }
          <span style={{ fontSize: 11, color: '#aaa' }}>{String(l)}</span>
        </div>
      ))}
    </div>
  );
}

/** 折り線の右側を表すポリゴンの SVG points 文字列を返す */
function computeRightSidePolygon(
  p1: [number, number, number],
  p2: [number, number, number],
): string | null {
  const dx = p2[0] - p1[0], dz = p2[2] - p1[2];
  const len = Math.sqrt(dx*dx + dz*dz);
  if (len < 1e-10) return null;
  const nx = dz / len, nz = -dx / len;

  const h = PAPER_HALF;
  const corners: [number, number][] = [[-h,h],[h,h],[h,-h],[-h,-h]];
  const rightCorners = corners.filter(([x,z]) =>
    nx*(x-p1[0]) + nz*(z-p1[2]) >= 0
  );
  const c = clipLine(p1[0], p1[2], dx, dz);
  if (!c) return null;
  const pts: [number, number][] = [
    ...rightCorners,
    [c[0], c[1]], [c[2], c[3]],
  ];
  const cgx = pts.reduce((s,p)=>s+p[0],0)/pts.length;
  const cgz = pts.reduce((s,p)=>s+p[1],0)/pts.length;
  pts.sort((a,b) => Math.atan2(a[1]-cgz,a[0]-cgx) - Math.atan2(b[1]-cgz,b[0]-cgx));
  return pts.map(([x,z]) => toSVG(x,z).join(',')).join(' ');
}

const containerStyle: React.CSSProperties = {
  padding: '12px 10px',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 8,
};
const titleStyle: React.CSSProperties = {
  color: '#aaa', fontSize: 11, fontWeight: 700,
  textTransform: 'uppercase', letterSpacing: 1,
  alignSelf: 'flex-start', paddingLeft: 4,
};
const legendStyle: React.CSSProperties = {
  display: 'flex', flexWrap: 'wrap', gap: 4,
  justifyContent: 'center', paddingTop: 4,
};
