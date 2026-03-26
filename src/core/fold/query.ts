import type { FoldGraph } from './types';

/** 面の辺リスト（頂点インデックスのペア）を返す */
export function getFaceEdgePairs(face: number[]): [number, number][] {
  return face.map((v, i) => [v, face[(i + 1) % face.length]] as [number, number]);
}

/** 辺のキー（順不同）を返す */
export function edgeKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

/**
 * edges_vertices から辺キー→インデックスのマップを構築
 */
export function buildEdgeIndexMap(g: FoldGraph): Map<string, number> {
  const map = new Map<string, number>();
  g.edges_vertices.forEach(([a, b], i) => {
    map.set(edgeKey(a, b), i);
  });
  return map;
}

/**
 * FoldGraph の edges を faces_vertices から再構築する。
 * 境界辺（1面のみ所属）は 'B'、内部辺（2面所属）は 'J' をデフォルトとして設定。
 * edges_assignment が既に設定されている辺はそれを保持する。
 */
export function rebuildEdges(g: FoldGraph): FoldGraph {
  // 辺→所属面のマップ
  const edgeFaces = new Map<string, { a: number; b: number; faces: number[] }>();

  g.faces_vertices.forEach((face, fi) => {
    getFaceEdgePairs(face).forEach(([a, b]) => {
      const key = edgeKey(a, b);
      if (!edgeFaces.has(key)) {
        edgeFaces.set(key, { a: Math.min(a, b), b: Math.max(a, b), faces: [] });
      }
      edgeFaces.get(key)!.faces.push(fi);
    });
  });

  // 既存の edges_assignment を保持するマップ
  const existingMap = buildEdgeIndexMap(g);

  const newEdgesVertices: [number, number][] = [];
  const newEdgesAssignment: typeof g.edges_assignment = [];
  const newEdgesFoldAngle: number[] = [];

  edgeFaces.forEach(({ a, b, faces }, key) => {
    newEdgesVertices.push([a, b]);
    const existingIdx = existingMap.get(key);
    if (existingIdx !== undefined) {
      newEdgesAssignment.push(g.edges_assignment[existingIdx]);
      newEdgesFoldAngle.push(g.edges_foldAngle[existingIdx]);
    } else {
      newEdgesAssignment.push(faces.length === 1 ? 'B' : 'J');
      newEdgesFoldAngle.push(0);
    }
  });

  return {
    ...g,
    edges_vertices: newEdgesVertices,
    edges_assignment: newEdgesAssignment,
    edges_foldAngle: newEdgesFoldAngle,
  };
}
