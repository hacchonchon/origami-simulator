/**
 * バネ物理ソルバー
 *
 * React / Three.js に依存しない純粋な物理シミュレーション。
 * 3 種類のバネで紙の挙動を再現する:
 *   1. Axial Spring  — 辺の長さを保持（紙が伸び縮みしない）
 *   2. Face Spring    — 非折り目辺の二面角=0 を維持（面が歪まない）
 *   3. Crease Spring  — 折り目辺の二面角を目標角度へ駆動
 */

import type { Vec3 } from '../geometry/vec3';
import { add, sub, scale, cross, normalize, len } from '../geometry/vec3';
import type { FoldGraph } from '../fold/types';
import { edgeKey } from '../fold/query';
import { computeDihedralAngle } from './dihedralAngle';
import { debugLog } from '../../utils/debugLog';
import type {
  SolverState, SolverConfig,
  ActiveCrease, AxialSpring, FaceSpring, NodeState,
} from './types';

let _stepCount = 0;

// ═══════════════════════════════════════════════════════════════════
//  初期化
// ═══════════════════════════════════════════════════════════════════

/**
 * FoldGraph からソルバー状態を初期化する。
 * 全辺に Axial Spring、非折り目内部辺に Face Spring を生成。
 */
export function initSolverState(
  graph: FoldGraph,
  config: SolverConfig,
): SolverState {
  const nodes: NodeState[] = graph.vertices_coords.map((pos) => ({
    position: [...pos] as Vec3,
    velocity: [0, 0, 0] as Vec3,
    force: [0, 0, 0] as Vec3,
    mass: config.nodeMass,
    isFixed: false,
  }));

  const axialSprings = createAxialSprings(graph, config.axialStiffness);
  const faceSprings = createFaceSprings(graph, config.faceStiffness);

  return {
    nodes,
    axialSprings,
    faceSprings,
    activeCreases: [],
    config,
    isSimulating: false,
    isConverged: true,
  };
}

// ═══════════════════════════════════════════════════════════════════
//  Axial Spring（辺長保持バネ）の生成
// ═══════════════════════════════════════════════════════════════════

function createAxialSprings(graph: FoldGraph, stiffness: number): AxialSpring[] {
  return graph.edges_vertices.map(([a, b]) => {
    const pa = graph.vertices_coords[a];
    const pb = graph.vertices_coords[b];
    return {
      nodeA: a,
      nodeB: b,
      restLength: len(sub(pb, pa)),
      stiffness,
    };
  });
}

// ═══════════════════════════════════════════════════════════════════
//  Face Spring（面剛性バネ）の生成
// ═══════════════════════════════════════════════════════════════════

/**
 * 非折り目の内部辺（2 面共有, assignment が M/V でない）に Face Spring を設置。
 * 二面角 = 0（平坦維持）を目標とする。
 */
function createFaceSprings(graph: FoldGraph, stiffness: number): FaceSpring[] {
  const edgeFaceMap = buildEdgeFaceMap(graph);
  const springs: FaceSpring[] = [];

  graph.edges_vertices.forEach(([a, b], ei) => {
    const assignment = graph.edges_assignment[ei];
    // 折り目辺（M/V）は Crease Spring が担当 → Face Spring は不要
    if (assignment === 'M' || assignment === 'V') return;
    // 境界辺（1 面のみ）には Face Spring を設置できない
    const key = edgeKey(a, b);
    const faces = edgeFaceMap.get(key);
    if (!faces || faces.length !== 2) return;

    const outer1 = findOuterVertex(graph.faces_vertices[faces[0]], a, b);
    const outer2 = findOuterVertex(graph.faces_vertices[faces[1]], a, b);
    if (outer1 === null || outer2 === null) return;

    springs.push({
      outerNode1: outer1,
      outerNode2: outer2,
      edgeNode1: a,
      edgeNode2: b,
      stiffness,
    });
  });

  return springs;
}

// ═══════════════════════════════════════════════════════════════════
//  折り目バネの追加
// ═══════════════════════════════════════════════════════════════════

/**
 * グラフ上の M/V 辺を走査し ActiveCrease を追加する。
 * 折り線上の頂点を固定する。
 * 該当する Face Spring を除去する（折り目辺は Crease Spring に切り替え）。
 */
export function addCreaseSprings(
  state: SolverState,
  graph: FoldGraph,
  assignment: 'M' | 'V',
  movingVertices: Set<number>,
): SolverState {
  const edgeFaceMap = buildEdgeFaceMap(graph);
  const newCreases: ActiveCrease[] = [...state.activeCreases];
  const newNodes = state.nodes.map((n) => ({ ...n }));

  // 新しい折り目辺のキーを収集（Face Spring 除去用）
  const newCreaseEdgeKeys = new Set<string>();

  debugLog('[addCreaseSprings] scanning M/V edges, movingVertices=', [...movingVertices]);

  graph.edges_vertices.forEach(([a, b], ei) => {
    const ea = graph.edges_assignment[ei];
    if (ea !== 'M' && ea !== 'V') return;

    // 既にこのインデックスの Crease が登録済みならスキップ
    if (newCreases.some((c) => c.edgeIndex === ei)) return;

    const key = edgeKey(a, b);
    const faces = edgeFaceMap.get(key);
    if (!faces || faces.length !== 2) {
      console.warn('[addCreaseSprings] M/V edge skipped (not 2 faces):', ei, 'a=', a, 'b=', b, 'faces=', faces);
      return;
    }

    let outer1 = findOuterVertex(graph.faces_vertices[faces[0]], a, b);
    let outer2 = findOuterVertex(graph.faces_vertices[faces[1]], a, b);
    if (outer1 === null || outer2 === null) {
      console.warn('[addCreaseSprings] M/V edge skipped (no outer vertex):', ei);
      return;
    }

    // outer1 が常に「動く側」になるよう整列する。
    // これにより二面角の符号が全辺で一貫し、目標角度の符号が正しく機能する。
    const swapped = !movingVertices.has(outer1) && movingVertices.has(outer2);
    if (swapped) {
      const tmp = outer1;
      outer1 = outer2;
      outer2 = tmp;
    }

    const edgeLen = len(sub(graph.vertices_coords[b], graph.vertices_coords[a]));
    const targetAngle = assignment === 'V' ? Math.PI : -Math.PI;

    debugLog(`[addCreaseSprings] crease e${ei}: edge(${a},${b}) @ [${graph.vertices_coords[a]}]→[${graph.vertices_coords[b]}]`,
      `outer1=${outer1}(moving=${movingVertices.has(outer1)}) outer2=${outer2}(moving=${movingVertices.has(outer2)})`,
      `swapped=${swapped} target=${targetAngle.toFixed(3)}`);

    newCreases.push({
      edgeIndex: ei,
      assignment,
      targetAngle,
      stiffness: edgeLen * state.config.baseFoldStiffness,
      isLocked: false,
      outerNode1: outer1,
      outerNode2: outer2,
      edgeNode1: a,
      edgeNode2: b,
    });

    newCreaseEdgeKeys.add(key);

    // 折り線上の頂点を固定
    newNodes[a] = { ...newNodes[a], isFixed: true };
    newNodes[b] = { ...newNodes[b], isFixed: true };
  });

  debugLog('[addCreaseSprings] total creases:', newCreases.length,
    'fixed nodes:', newNodes.filter(n => n.isFixed).length);

  // 折り目辺に対応する Face Spring を除去
  const newFaceSprings = state.faceSprings.filter((fs) => {
    const key = edgeKey(fs.edgeNode1, fs.edgeNode2);
    return !newCreaseEdgeKeys.has(key);
  });

  return {
    ...state,
    nodes: newNodes,
    activeCreases: newCreases,
    faceSprings: newFaceSprings,
    isSimulating: true,
    isConverged: false,
  };
}

// ═══════════════════════════════════════════════════════════════════
//  目標角度の更新
// ═══════════════════════════════════════════════════════════════════

export function updateTargetAngles(
  state: SolverState,
  targetAngle: number,
): SolverState {
  const newCreases = state.activeCreases.map((c) =>
    c.isLocked ? c : { ...c, targetAngle },
  );
  return {
    ...state,
    activeCreases: newCreases,
    isSimulating: true,
    isConverged: false,
  };
}

// ═══════════════════════════════════════════════════════════════════
//  1 フレーム分のシミュレーション
// ═══════════════════════════════════════════════════════════════════

export function stepFrame(state: SolverState): SolverState {
  if (!state.isSimulating || state.isConverged) return state;

  const nodes: NodeState[] = state.nodes.map((n) => ({
    ...n,
    position: [...n.position] as Vec3,
    velocity: [...n.velocity] as Vec3,
    force: [0, 0, 0] as Vec3,
  }));

  const { dt, stepsPerFrame, dampingRatio } = state.config;

  for (let step = 0; step < stepsPerFrame; step++) {
    // --- 1. Axial Spring（辺長保持） ---
    for (const spring of state.axialSprings) {
      applyAxialForce(nodes, spring);
    }

    // --- 2. Face Spring（面剛性） ---
    for (const spring of state.faceSprings) {
      applyDihedralForce(
        nodes,
        spring.outerNode1, spring.outerNode2,
        spring.edgeNode1, spring.edgeNode2,
        spring.stiffness, 0, // targetAngle = 0（平坦維持）
      );
    }

    // --- 3. Crease Spring（折り目） ---
    for (const crease of state.activeCreases) {
      if (crease.isLocked) continue;
      applyDihedralForce(
        nodes,
        crease.outerNode1, crease.outerNode2,
        crease.edgeNode1, crease.edgeNode2,
        crease.stiffness, crease.targetAngle,
      );
    }

    // --- 4. 減衰 + 前進オイラー積分 ---
    for (const node of nodes) {
      if (node.isFixed) continue;

      const c = 2 * dampingRatio * Math.sqrt(state.config.axialStiffness * node.mass);
      const dampingForce = scale(node.velocity, -c);
      node.force = add(node.force, dampingForce);

      const acceleration = scale(node.force, 1.0 / node.mass);
      node.velocity = add(node.velocity, scale(acceleration, dt));
      node.position = add(node.position, scale(node.velocity, dt));
    }

    // --- 5. 力リセット ---
    for (const node of nodes) {
      node.force = [0, 0, 0];
    }
  }

  // --- 収束判定 ---
  let allConverged = true;
  const debugAngles: string[] = [];
  for (const crease of state.activeCreases) {
    if (crease.isLocked) continue;
    const theta = computeDihedralAngle(
      nodes[crease.outerNode1].position,
      nodes[crease.outerNode2].position,
      nodes[crease.edgeNode1].position,
      nodes[crease.edgeNode2].position,
    );
    let cDiff = theta - crease.targetAngle;
    if (cDiff > Math.PI) cDiff -= 2 * Math.PI;
    if (cDiff < -Math.PI) cDiff += 2 * Math.PI;
    debugAngles.push(`e${crease.edgeIndex}: θ=${(theta*180/Math.PI).toFixed(1)}° target=${(crease.targetAngle*180/Math.PI).toFixed(1)}° diff=${(cDiff*180/Math.PI).toFixed(1)}°`);
    if (Math.abs(cDiff) > state.config.convergenceThreshold) {
      allConverged = false;
    }
  }
  // ログ出力
  if (!_stepCount) _stepCount = 0;
  _stepCount++;
  // 最初の5フレームと、その後100フレームに1回
  if (_stepCount <= 5 || _stepCount % 100 === 1) {
    debugLog(`[stepFrame] frame=${_stepCount} converged=${allConverged} creases=${debugAngles.length}`);
    debugAngles.forEach(s => debugLog('  ', s));
    // ノード位置と速度の概要
    const movingNodes = nodes.filter(n => !n.isFixed);
    const maxVel = Math.max(...movingNodes.map(n => Math.sqrt(n.velocity[0]**2 + n.velocity[1]**2 + n.velocity[2]**2)));
    debugLog(`  maxVelocity=${maxVel.toFixed(6)}`);
    if (_stepCount <= 3) {
      nodes.forEach((n, i) => {
        debugLog(`  node[${i}] pos=[${n.position.map(v=>v.toFixed(3))}] fixed=${n.isFixed}`);
      });
    }
  }

  return {
    ...state,
    nodes,
    isConverged: allConverged,
    isSimulating: !allConverged,
  };
}

// ═══════════════════════════════════════════════════════════════════
//  力の計算: Axial（辺長保持）
// ═══════════════════════════════════════════════════════════════════

function applyAxialForce(nodes: NodeState[], spring: AxialSpring): void {
  const pa = nodes[spring.nodeA].position;
  const pb = nodes[spring.nodeB].position;
  const diff = sub(pb, pa);
  const currentLen = len(diff);
  if (currentLen < 1e-12) return;

  const dir = scale(diff, 1 / currentLen);
  const forceMag = spring.stiffness * (currentLen - spring.restLength);

  // ニュートンの第 3 法則: A は B 方向へ、B は A 方向へ
  const f = scale(dir, forceMag);
  if (!nodes[spring.nodeA].isFixed) {
    nodes[spring.nodeA].force = add(nodes[spring.nodeA].force, f);
  }
  if (!nodes[spring.nodeB].isFixed) {
    nodes[spring.nodeB].force = add(nodes[spring.nodeB].force, scale(f, -1));
  }
}

// ═══════════════════════════════════════════════════════════════════
//  力の計算: 二面角バネ（Face Spring / Crease Spring 共通）
// ═══════════════════════════════════════════════════════════════════

function applyDihedralForce(
  nodes: NodeState[],
  outer1: number, outer2: number,
  edge1: number, edge2: number,
  stiffness: number, targetAngle: number,
): void {
  const p1 = nodes[outer1].position;
  const p2 = nodes[outer2].position;
  const p3 = nodes[edge1].position;
  const p4 = nodes[edge2].position;

  const theta = computeDihedralAngle(p1, p2, p3, p4);
  // 角度差を [-π, π] に正規化して巻き戻りを防止
  let diff = theta - targetAngle;
  if (diff > Math.PI) diff -= 2 * Math.PI;
  if (diff < -Math.PI) diff += 2 * Math.PI;
  const torque = stiffness * diff;

  const foldAxis = normalize(sub(p4, p3));

  const arm1 = sub(p1, p3);
  const forceDir1 = normalize(cross(foldAxis, arm1));
  const h1 = len(cross(arm1, foldAxis));

  const arm2 = sub(p2, p3);
  const forceDir2 = normalize(cross(foldAxis, arm2));
  const h2 = len(cross(arm2, foldAxis));

  if (h1 > 1e-10 && !nodes[outer1].isFixed) {
    const f1 = scale(forceDir1, torque / h1);
    nodes[outer1].force = add(nodes[outer1].force, f1);
  }
  if (h2 > 1e-10 && !nodes[outer2].isFixed) {
    const f2 = scale(forceDir2, -torque / h2);
    nodes[outer2].force = add(nodes[outer2].force, f2);
  }
}

// ═══════════════════════════════════════════════════════════════════
//  ロック / 同期 / リサイズ
// ═══════════════════════════════════════════════════════════════════

export function lockAllCreases(state: SolverState): SolverState {
  const newCreases = state.activeCreases.map((c) =>
    c.isLocked ? c : { ...c, isLocked: true },
  );
  const newNodes = state.nodes.map((n) => ({
    ...n,
    velocity: [0, 0, 0] as Vec3,
  }));
  return {
    ...state,
    activeCreases: newCreases,
    nodes: newNodes,
    isSimulating: false,
    isConverged: true,
  };
}

/** solver.nodes の position を graph.vertices_coords に反映する */
export function syncGraphFromSolver(
  graph: FoldGraph,
  state: SolverState,
): FoldGraph {
  const coords = state.nodes.map((n) => [...n.position] as Vec3);
  return { ...graph, vertices_coords: coords };
}

/**
 * グラフの頂点数が変わった場合（split 後）、ソルバーを再初期化する。
 * 既存のロック済み Crease は保持する。
 */
export function reinitSolverForGraph(
  graph: FoldGraph,
  oldState: SolverState,
): SolverState {
  const newState = initSolverState(graph, oldState.config);
  // ロック済み Crease を引き継ぐ
  newState.activeCreases = oldState.activeCreases.filter((c) => c.isLocked);
  return newState;
}

// ═══════════════════════════════════════════════════════════════════
//  ユーティリティ
// ═══════════════════════════════════════════════════════════════════

function buildEdgeFaceMap(graph: FoldGraph): Map<string, number[]> {
  const map = new Map<string, number[]>();
  graph.faces_vertices.forEach((face, fi) => {
    for (let i = 0; i < face.length; i++) {
      const a = face[i];
      const b = face[(i + 1) % face.length];
      const key = edgeKey(a, b);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(fi);
    }
  });
  return map;
}

function findOuterVertex(face: number[], a: number, b: number): number | null {
  for (const v of face) {
    if (v !== a && v !== b) return v;
  }
  return null;
}
