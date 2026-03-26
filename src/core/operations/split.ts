/**
 * split.ts — 折り線による三角形メッシュの分割
 *
 * Three.js 非依存。
 * FOLD フォーマット（faces_vertices / vertices_coords）を直接操作する。
 */

import type { Vec3 } from '../geometry/vec3';
import { dot, normalize, centroid } from '../geometry/vec3';
import type { FoldGraph, FoldLineSpec } from '../fold/types';
import { edgeKey, buildEdgeIndexMap, rebuildEdges } from '../fold/query';
import { edgeLineIntersectXZ, foldNormalXZ } from '../geometry/intersect';
import { debugLog } from '../../utils/debugLog';

// ─── 結果型 ──────────────────────────────────────────────────────

export interface SplitResult {
  graph: FoldGraph;
  /** 折り後に「動く側」になる面インデックス集合（rightSide） */
  movingFaceIndices: Set<number>;
}

// ─── メイン API ──────────────────────────────────────────────────

/**
 * 折り線で交差する全三角形面を分割する。
 * 折り線は無限直線として扱う（指定した2点を通る直線全体）。
 * 戻り値の graph は新しいオブジェクト（元の graph は変更しない）。
 */
export function splitByFoldLine(
  graph: FoldGraph,
  foldLine: FoldLineSpec,
): SplitResult {
  const dir = normalize(foldLine.direction);
  const normal = foldNormalXZ(dir);

  debugLog('[splitByFoldLine] foldLine point=', foldLine.point, 'dir=', dir, 'normal=', normal);
  debugLog('[splitByFoldLine] input: vertices=', graph.vertices_coords.length, 'faces=', graph.faces_vertices.length);

  // 変更可能なコピー
  const coords: Vec3[] = graph.vertices_coords.map((v) => [...v] as Vec3);
  const flatCoords: Vec3[] = graph.vertices_coords_flat.map((v) => [...v] as Vec3);

  // 辺上の交点キャッシュ: edgeKey(va,vb) → 新頂点インデックス
  const edgeSplitCache = new Map<string, number>();

  const newFaces: number[][] = [];

  for (const face of graph.faces_vertices) {
    const splitFaces = splitTriangle(face, coords, flatCoords, foldLine, dir, edgeSplitCache);
    if (splitFaces.length > 1) {
      debugLog('[splitByFoldLine] face', face, 'split into', splitFaces.length, 'faces:', splitFaces);
    }
    // 親面の法線方向を基準に巻き順を統一する
    const parentNormal = faceNormal3(face, coords);
    for (const f of splitFaces) {
      newFaces.push(alignWinding(f, coords, parentNormal));
    }
  }

  // 新しく作られた頂点のログ
  edgeSplitCache.forEach((vi, key) => {
    debugLog('[splitByFoldLine] new vertex', vi, '=', coords[vi], 'on edge', key);
  });

  // 折り目辺の assignment を決定（新しく追加された辺は後で 'U' → fold 時に M/V に更新）
  const baseGraph: FoldGraph = {
    ...graph,
    vertices_coords: coords,
    vertices_coords_flat: flatCoords,
    faces_vertices: newFaces,
  };

  // edges を faces_vertices から再構築し、既存辺の assignment を保持
  const rebuiltGraph = rebuildEdges(baseGraph);

  // 分割された辺の M/V assignment を子辺に引き継ぐ
  // edgeSplitCache: edgeKey(a,b) → newVertex nv
  // 元辺 (a,b) が M/V なら、子辺 (a,nv) と (nv,b) にも同じ assignment を設定
  const existingEdgeMap = buildEdgeIndexMap(graph);
  const rebuiltEdgeMap = buildEdgeIndexMap(rebuiltGraph);
  const newAssignments = [...rebuiltGraph.edges_assignment];
  const newFoldAngles = [...rebuiltGraph.edges_foldAngle];

  edgeSplitCache.forEach((nv, key) => {
    const origIdx = existingEdgeMap.get(key);
    if (origIdx === undefined) return;
    const origAssignment = graph.edges_assignment[origIdx];
    if (origAssignment !== 'M' && origAssignment !== 'V') return;
    const origAngle = graph.edges_foldAngle[origIdx];

    // key は "a-b" (a < b)
    const [aStr, bStr] = key.split('-');
    const a = Number(aStr), b = Number(bStr);

    for (const subKey of [edgeKey(a, nv), edgeKey(nv, b)]) {
      const subIdx = rebuiltEdgeMap.get(subKey);
      if (subIdx !== undefined) {
        newAssignments[subIdx] = origAssignment;
        newFoldAngles[subIdx] = origAngle;
      }
    }
  });

  rebuiltGraph.edges_assignment = newAssignments;
  rebuiltGraph.edges_foldAngle = newFoldAngles;

  // 右側の面を判定
  const movingFaceIndices = new Set<number>();
  rebuiltGraph.faces_vertices.forEach((face, fi) => {
    const verts = face.map((vi) => rebuiltGraph.vertices_coords[vi]);
    const c = centroid(verts);
    const rel: Vec3 = [c[0] - foldLine.point[0], c[1] - foldLine.point[1], c[2] - foldLine.point[2]];
    if (dot(normal, rel) >= 0) {
      movingFaceIndices.add(fi);
    }
  });

  // メッシュ検証ログ
  debugLog('[splitByFoldLine] result: vertices=', rebuiltGraph.vertices_coords.length,
    'faces=', rebuiltGraph.faces_vertices.length, 'edges=', rebuiltGraph.edges_vertices.length);
  rebuiltGraph.faces_vertices.forEach((face, fi) => {
    const verts = face.map((vi) => rebuiltGraph.vertices_coords[vi]);
    const area = triArea(verts[0], verts[1], verts[2]);
    const moving = movingFaceIndices.has(fi) ? 'MOVING' : 'STATIC';
    debugLog(`  face[${fi}] = [${face}] area=${area.toFixed(6)} ${moving}`);
  });
  const totalArea = rebuiltGraph.faces_vertices.reduce((sum, face) => {
    const verts = face.map((vi) => rebuiltGraph.vertices_coords[vi]);
    return sum + triArea(verts[0], verts[1], verts[2]);
  }, 0);
  debugLog('[splitByFoldLine] total area=', totalArea.toFixed(6), '(should be ~1.0 for unit square)');

  // 辺の assignment ログ
  rebuiltGraph.edges_vertices.forEach(([a, b], i) => {
    const asg = rebuiltGraph.edges_assignment[i];
    if (asg !== 'B') {
      debugLog(`  edge[${i}] = (${a}-${b}) assignment=${asg}`);
    }
  });

  return { graph: rebuiltGraph, movingFaceIndices };
}

// ─── 三角形分割 ──────────────────────────────────────────────────

/**
 * 1つの三角形を折り線で分割する。
 * 交差しない場合は元の面をそのまま返す。
 * 交差する場合は 3 つの三角形に分割する。
 */
function splitTriangle(
  face: number[],
  coords: Vec3[],
  flatCoords: Vec3[],
  foldLine: FoldLineSpec,
  dir: Vec3,
  cache: Map<string, number>,
): number[][] {
  const [v0, v1, v2] = face;
  const p0 = coords[v0], p1 = coords[v1], p2 = coords[v2];

  // 各辺の交点を計算
  const t01 = edgeLineIntersectXZ(p0, p1, foldLine.point, dir);
  const t12 = edgeLineIntersectXZ(p1, p2, foldLine.point, dir);
  const t20 = edgeLineIntersectXZ(p2, p0, foldLine.point, dir);

  const hits: { edge: [number, number]; t: number }[] = [];
  if (t01 !== null) hits.push({ edge: [v0, v1], t: t01 });
  if (t12 !== null) hits.push({ edge: [v1, v2], t: t12 });
  if (t20 !== null) hits.push({ edge: [v2, v0], t: t20 });

  if (hits.length !== 2) return [face]; // 交差なし or 頂点上のみ

  // 交点頂点を追加（キャッシュで重複防止）
  const newVerts = hits.map(({ edge: [a, b], t }) => {
    const key = edgeKey(a, b);
    if (!cache.has(key)) {
      const pos = lerpVec3(coords[a], coords[b], t);
      const flatPos = lerpVec3(flatCoords[a], flatCoords[b], t);
      const idx = coords.length;
      coords.push(pos);
      flatCoords.push(flatPos);
      cache.set(key, idx);
    }
    return cache.get(key)!;
  });

  const [nv0, nv1] = newVerts;
  const [hit0, hit1] = hits;

  // どの辺が交差しているか → どの頂点が孤立側か
  return triangulateAfterSplit(face, hit0.edge, hit1.edge, nv0, nv1);
}

/**
 * 2本の辺に交点が挿入された三角形を3つの三角形に分割する。
 *
 * 孤立する頂点（どちらの交差辺にも含まれない頂点）を基準に：
 *   - 孤立三角形: [isolatedV, hitNv0, hitNv1] (反対側)
 *   - 残り四角形: [otherV0, nv0, nv1, otherV1] → 三角形2枚
 */
function triangulateAfterSplit(
  face: number[],
  edge0: [number, number],
  edge1: [number, number],
  nv0: number,
  nv1: number,
): number[][] {
  const [v0, v1, v2] = face;

  // 孤立頂点（両辺に含まれない頂点）を見つける
  // 孤立頂点は一方の辺のみに含まれる頂点、または全く含まれない頂点
  // edge0 と edge1 が共有する頂点が「対面頂点」(この三角形での)

  // edge0 に含まれる三角形頂点
  const inEdge0 = new Set(edge0);
  const inEdge1 = new Set(edge1);

  // 三角形の3頂点から孤立頂点を特定
  // 孤立頂点 = edge0 にも edge1 にも含まれない頂点
  // ただし edge0 ∩ edge1 の共有頂点が「反対側孤立」になる場合もある

  // パターン: edge0=(v0,v1), edge1=(v1,v2) → v1 が孤立（2辺の交点側）
  //          edge0=(v0,v1), edge1=(v2,v0) → v0 が孤立
  //          edge0=(v1,v2), edge1=(v2,v0) → v2 が孤立

  const sharedVertex = [v0, v1, v2].find(
    (v) => inEdge0.has(v) && inEdge1.has(v),
  );

  if (sharedVertex === undefined) return [face]; // 予期しないケース

  const otherVerts = [v0, v1, v2].filter((v) => v !== sharedVertex);
  const [oa, ob] = otherVerts;

  // isolated = sharedVertex（2辺の交差辺の共通頂点）
  // nv0: edge0 上の交点、nv1: edge1 上の交点
  //
  // 残りの四角形 [oa, ob, nv?, nv?] を正しく三角形分割するには、
  // nv0 が oa 側の辺にあるか ob 側の辺にあるかで対角線が変わる。
  const nv0NearOa = inEdge0.has(oa);

  debugLog('[triangulate] face=', face, 'shared=', sharedVertex,
    'oa=', oa, 'ob=', ob, 'nv0=', nv0, 'nv1=', nv1,
    'edge0=', edge0, 'edge1=', edge1, 'nv0NearOa=', nv0NearOa);

  if (nv0NearOa) {
    // nv0 は oa 側、nv1 は ob 側 → 四角形 [oa, ob, nv1, nv0]
    // 対角線 ob-nv0 で分割
    return [
      [sharedVertex, nv0, nv1],  // 孤立三角形
      [oa, ob, nv0],              // 残り三角形 A
      [ob, nv1, nv0],             // 残り三角形 B
    ];
  } else {
    // nv0 は ob 側、nv1 は oa 側 → 四角形 [oa, ob, nv0, nv1]
    // 対角線 oa-nv0 で分割
    return [
      [sharedVertex, nv0, nv1],  // 孤立三角形
      [oa, ob, nv0],              // 残り三角形 A
      [oa, nv0, nv1],             // 残り三角形 B
    ];
  }
}

// ─── ユーティリティ ──────────────────────────────────────────────

/** 面の法線ベクトルを返す（3D、正規化なし） */
function faceNormal3(face: number[], coords: Vec3[]): Vec3 {
  const a = coords[face[0]], b = coords[face[1]], c = coords[face[2]];
  const abx = b[0]-a[0], aby = b[1]-a[1], abz = b[2]-a[2];
  const acx = c[0]-a[0], acy = c[1]-a[1], acz = c[2]-a[2];
  return [
    aby*acz - abz*acy,
    abz*acx - abx*acz,
    abx*acy - aby*acx,
  ];
}

/** sub-face の法線が parentNormal と逆方向なら頂点順を反転する */
function alignWinding(face: number[], coords: Vec3[], parentNormal: Vec3): number[] {
  const n = faceNormal3(face, coords);
  const d = n[0]*parentNormal[0] + n[1]*parentNormal[1] + n[2]*parentNormal[2];
  if (d < 0) return [face[0], face[2], face[1]]; // 反転
  return face;
}

/** XZ 平面上の三角形面積（符号なし） */
function triArea(a: Vec3, b: Vec3, c: Vec3): number {
  return 0.5 * Math.abs(
    (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])
  );
}

function lerpVec3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export interface CollectResult {
  movingVertices: Set<number>;
  foldLineVertices: Set<number>;
}

/**
 * movingFaceIndices に属する頂点インデックスを集める。
 * 折り線上の頂点（両側の面に共有）は movingVertices から除外し、
 * 別途 foldLineVertices として返す。
 */
export function collectMovingVertices(
  graph: FoldGraph,
  movingFaceIndices: Set<number>,
  _foldLine: FoldLineSpec,
): CollectResult {
  // 動く面の頂点インデックスを全収集
  const allMoving = new Set<number>();
  movingFaceIndices.forEach((fi) => {
    graph.faces_vertices[fi].forEach((vi) => allMoving.add(vi));
  });

  // 静止面の頂点インデックスを収集
  const allStatic = new Set<number>();
  graph.faces_vertices.forEach((face, fi) => {
    if (!movingFaceIndices.has(fi)) {
      face.forEach((vi) => allStatic.add(vi));
    }
  });

  // 両方に含まれる頂点 = 折り線上 → 動かさない
  const foldLineVertices = new Set<number>();
  allMoving.forEach((vi) => {
    if (allStatic.has(vi)) foldLineVertices.add(vi);
  });

  const movingVertices = new Set<number>();
  allMoving.forEach((vi) => {
    if (!foldLineVertices.has(vi)) movingVertices.add(vi);
  });

  return { movingVertices, foldLineVertices };
}
