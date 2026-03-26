/**
 * バネ物理ソルバーの型定義
 * React / Three.js に依存しない純粋な型。
 */

import type { Vec3 } from '../geometry/vec3';

/** 頂点の動的状態 */
export interface NodeState {
  position: Vec3;
  velocity: Vec3;
  force: Vec3;
  mass: number;
  isFixed: boolean;
}

/** 辺長保持バネ（Axial Spring） */
export interface AxialSpring {
  nodeA: number;
  nodeB: number;
  restLength: number;
  stiffness: number;
}

/**
 * 面剛性バネ（Face Spring）
 * 非折り目の内部辺で二面角 = 0（平坦）を維持する。
 * 構造は ActiveCrease と同じ 4 頂点モデル。
 */
export interface FaceSpring {
  outerNode1: number;
  outerNode2: number;
  edgeNode1: number;
  edgeNode2: number;
  stiffness: number;
}

/**
 * アクティブな折り目バネ（Crease Spring）
 *
 *       p1
 *      / \
 *     / f1 \
 *    p3----p4   (p3-p4 が折り線)
 *     \ f2 /
 *      \ /
 *       p2
 */
export interface ActiveCrease {
  edgeIndex: number;
  assignment: 'M' | 'V';
  /** 目標折り角度 (rad)。谷=正、山=負 */
  targetAngle: number;
  /** バネ定数 = edgeLength × baseFoldStiffness */
  stiffness: number;
  /** 完全折り畳み済み。true ならバネ計算スキップ */
  isLocked: boolean;
  outerNode1: number;   // p1
  outerNode2: number;   // p2
  edgeNode1: number;    // p3
  edgeNode2: number;    // p4
}

/** ソルバーの設定 */
export interface SolverConfig {
  baseFoldStiffness: number;
  axialStiffness: number;
  faceStiffness: number;
  dampingRatio: number;
  nodeMass: number;
  stepsPerFrame: number;
  convergenceThreshold: number;  // rad
  dt: number;
}

/** ソルバーの全体状態 */
export interface SolverState {
  nodes: NodeState[];
  axialSprings: AxialSpring[];
  faceSprings: FaceSpring[];
  activeCreases: ActiveCrease[];
  config: SolverConfig;
  isSimulating: boolean;
  isConverged: boolean;
}
