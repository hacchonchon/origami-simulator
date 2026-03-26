import type { FoldGraph } from './types';

/**
 * 正方形の初期メッシュを生成する。
 * XZ 平面上（Y=0）に size×size の正方形を置き、
 * 対角線（v0→v2）で2つの三角形に分割する。
 *
 *  v3(-h,0, h)──v2( h,0, h)
 *      │     ╲      │
 *      │      ╲     │
 *  v0(-h,0,-h)──v1( h,0,-h)
 *
 * 面: [v0,v1,v2], [v0,v2,v3]
 */
export function createSquareGraph(size = 1): FoldGraph {
  const h = size / 2;

  const verts: [number, number, number][] = [
    [-h, 0, -h],  // 0: 左下
    [ h, 0, -h],  // 1: 右下
    [ h, 0,  h],  // 2: 右上
    [-h, 0,  h],  // 3: 左上
  ];

  return {
    vertices_coords: verts,
    vertices_coords_flat: verts.map(v => [...v] as [number, number, number]),

    // 辺: 4境界 + 1対角線(J)
    edges_vertices: [
      [0, 1], // e0: 下辺(B)
      [1, 2], // e1: 右辺(B)
      [2, 3], // e2: 上辺(B)
      [3, 0], // e3: 左辺(B)
      [0, 2], // e4: 対角線(J)
    ],
    edges_assignment: ['B', 'B', 'B', 'B', 'J'],
    edges_foldAngle:  [  0,   0,   0,   0,   0],

    // 上向き法線（n_y > 0）になる巻き順（CCW from above）
    faces_vertices: [
      [0, 2, 1], // 面0: 右下三角形
      [0, 3, 2], // 面1: 左上三角形
    ],
  };
}

/** FoldGraph のディープコピー */
export function cloneGraph(g: FoldGraph): FoldGraph {
  return {
    vertices_coords: g.vertices_coords.map((v) => [...v] as [number, number, number]),
    vertices_coords_flat: g.vertices_coords_flat.map((v) => [...v] as [number, number, number]),
    edges_vertices:  g.edges_vertices.map((e) => [...e] as [number, number]),
    edges_assignment: [...g.edges_assignment],
    edges_foldAngle:  [...g.edges_foldAngle],
    faces_vertices:  g.faces_vertices.map((f) => [...f]),
    faceOrders:      g.faceOrders?.map((o) => [...o] as [number, number, number]),
  };
}
