import { useMemo } from 'react';
import { BufferAttribute, BufferGeometry } from 'three';
import { useOrigamiStore } from '../stores/useOrigamiStore';
import type { FoldGraph } from '../core/fold/types';

const COLOR_TOP  = [0.85, 0.15, 0.15] as const; // 赤（表）
const COLOR_BACK = [0.96, 0.96, 0.96] as const; // 白（裏）

export function PaperMesh() {
  const paperState = useOrigamiStore((s) => s.paperState);

  const { faceGeo, edgeGeo } = useMemo(
    () => ({
      faceGeo: buildFaceGeometry(paperState.graph),
      edgeGeo: buildEdgeGeometry(paperState.graph),
    }),
    [paperState.graph],
  );

  return (
    <>
      <mesh geometry={faceGeo}>
        <meshStandardMaterial vertexColors />
      </mesh>
      <lineSegments geometry={edgeGeo}>
        <lineBasicMaterial vertexColors />
      </lineSegments>
    </>
  );
}

// ─── 面ジオメトリ ─────────────────────────────────────────────────

function buildFaceGeometry(graph: FoldGraph): BufferGeometry {
  const positions: number[] = [];
  const colors: number[]    = [];
  const normals: number[]   = [];

  for (const face of graph.faces_vertices) {
    const verts = face.map((i) => graph.vertices_coords[i]);
    if (verts.length < 3) continue;

    for (let i = 1; i < verts.length - 1; i++) {
      const tri = [verts[0], verts[i], verts[i + 1]];
      const n = triNormal(tri[0], tri[1], tri[2]);
      const nBack: [number, number, number] = [-n[0], -n[1], -n[2]];

      // 表面（元の巻き順）: 常に赤
      for (const v of tri) {
        positions.push(...v);
        colors.push(...COLOR_TOP);
        normals.push(...n);
      }
      // 裏面（逆巻き順）: 常に白
      for (const v of [tri[0], tri[2], tri[1]]) {
        positions.push(...v);
        colors.push(...COLOR_BACK);
        normals.push(...nBack);
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color',    new BufferAttribute(new Float32Array(colors),    3));
  geo.setAttribute('normal',   new BufferAttribute(new Float32Array(normals),   3));
  return geo;
}

// ─── 辺ジオメトリ ─────────────────────────────────────────────────

// 表示する辺と色（B=境界, M=山折り, V=谷折りのみ描画）
const VISIBLE_EDGE_COLORS: Partial<Record<string, [number, number, number]>> = {
  B: [0.30, 0.30, 0.30],   // 境界: グレー
  M: [0.80, 0.10, 0.10],   // 山折り: 赤
  V: [0.15, 0.35, 0.85],   // 谷折り: 青
};

function buildEdgeGeometry(graph: FoldGraph): BufferGeometry {
  const positions: number[] = [];
  const colors: number[]    = [];

  // 各頂点が属する面を集め、面法線の平均で浮かせる方向を決定
  const vertexNormals = computeVertexNormals(graph);

  graph.edges_vertices.forEach(([ai, bi], ei) => {
    const assignment = graph.edges_assignment[ei] ?? 'U';
    const c = VISIBLE_EDGE_COLORS[assignment];
    if (!c) return; // J, F, U は描画しない

    const a = graph.vertices_coords[ai];
    const b = graph.vertices_coords[bi];
    const na = vertexNormals[ai];
    const nb = vertexNormals[bi];
    const d = 0.002; // 法線方向のオフセット量

    positions.push(
      a[0] + na[0]*d, a[1] + na[1]*d, a[2] + na[2]*d,
      b[0] + nb[0]*d, b[1] + nb[1]*d, b[2] + nb[2]*d,
    );
    colors.push(...c, ...c);
  });

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geo.setAttribute('color',    new BufferAttribute(new Float32Array(colors),    3));
  return geo;
}

/** 各頂点について、隣接面法線の平均を返す（辺を面に沿って浮かせるため） */
function computeVertexNormals(graph: FoldGraph): [number, number, number][] {
  const normals: [number, number, number][] = graph.vertices_coords.map(() => [0, 0, 0]);

  for (const face of graph.faces_vertices) {
    if (face.length < 3) continue;
    const verts = face.map(i => graph.vertices_coords[i]);
    const n = triNormal(verts[0], verts[1], verts[2]);
    for (const vi of face) {
      normals[vi][0] += n[0];
      normals[vi][1] += n[1];
      normals[vi][2] += n[2];
    }
  }

  // 正規化
  for (let i = 0; i < normals.length; i++) {
    const [x, y, z] = normals[i];
    const l = Math.sqrt(x*x + y*y + z*z) || 1;
    normals[i] = [x/l, y/l, z/l];
  }
  return normals;
}

function triNormal(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  c: readonly [number, number, number],
): [number, number, number] {
  const ab = [b[0]-a[0], b[1]-a[1], b[2]-a[2]];
  const ac = [c[0]-a[0], c[1]-a[1], c[2]-a[2]];
  const nx = ab[1]*ac[2] - ab[2]*ac[1];
  const ny = ab[2]*ac[0] - ab[0]*ac[2];
  const nz = ab[0]*ac[1] - ab[1]*ac[0];
  const l  = Math.sqrt(nx*nx + ny*ny + nz*nz) || 1;
  return [nx/l, ny/l, nz/l];
}
