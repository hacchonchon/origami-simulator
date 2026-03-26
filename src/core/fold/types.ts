/**
 * FOLD フォーマット準拠の折り紙データ構造
 * 参考: https://github.com/edemaine/fold/blob/main/doc/spec.md
 */

/** 3D座標のプリミティブ表現（Three.js 非依存） */
export type Vec3 = [number, number, number];

/** 辺の種類（FOLD仕様準拠） */
export type EdgeAssignment =
  | 'M'  // Mountain（山折り）
  | 'V'  // Valley（谷折り）
  | 'B'  // Boundary（境界辺）
  | 'F'  // Flat（折らない補助線）
  | 'J'  // Join（モデリング用補助辺）
  | 'U'; // Unassigned

/** FOLD互換の折り紙グラフ */
export interface FoldGraph {
  vertices_coords: Vec3[];
  /** 展開図上の頂点座標（折り回転で変化しない） */
  vertices_coords_flat: Vec3[];
  edges_vertices: [number, number][];
  edges_assignment: EdgeAssignment[];
  edges_foldAngle: number[];   // 現在の折り角度（度、谷折り正・山折り負）
  faces_vertices: number[][];  // 各面の頂点インデックス列（三角形）
  faceOrders?: [number, number, number][]; // [faceA, faceB, order] Phase2以降
}

/** 折り線（コア演算で使用） */
export interface FoldLineSpec {
  point: Vec3;        // 折り線上の1点
  direction: Vec3;    // 正規化済み方向ベクトル
}

/** 折り操作の記録（undo用） */
export interface FoldStep {
  foldLine: FoldLineSpec;
  assignment: 'M' | 'V';
  prevGraph: FoldGraph;        // この折り操作の前のグラフ（完全に取り消す場合に使う）
  baseGraph: FoldGraph;        // 分割済み・回転前のグラフ（スライダー復元用）
  movingVertices: number[];    // 動く頂点インデックス（Set→配列でシリアライズ）
  targetAngleDeg: number;      // 自動確定時のスライダー角度
}
