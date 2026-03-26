import type { FoldGraph, FoldLineSpec } from '../fold/types';
import { cloneGraph, createSquareGraph } from '../fold/create';
import { splitByFoldLine, collectMovingVertices } from '../operations/split';
import { applyFold } from '../operations/fold';
import { createHistory, pushStep, updateLastStepAngle, undoHistory, redoHistory, type FoldHistory } from '../history/foldHistory';
import { normalize } from '../geometry/vec3';
import { debugLog } from '../../utils/debugLog';

// ─── 型定義 ──────────────────────────────────────────────────────

export interface AnimatingState {
  foldLine: FoldLineSpec;
  assignment: 'M' | 'V';
  movingVertices: Set<number>;
  /** アニメーション基準グラフ（分割済み・回転前） */
  baseGraph: FoldGraph;
}

export interface PaperState {
  graph: FoldGraph;
  history: FoldHistory;
  animating: AnimatingState | null;
}

// ─── ファクトリ ──────────────────────────────────────────────────

export function createPaperState(): PaperState {
  return {
    graph: createSquareGraph(1),
    history: createHistory(),
    animating: null,
  };
}

// ─── 折り開始 ─────────────────────────────────────────────────────

/**
 * 新しい折りを開始する。
 * 呼び出し前に自動確定（autoConfirm）はストア側で行うこと。
 */
export function startFold(
  state: PaperState,
  p1: [number, number, number],
  p2: [number, number, number],
  assignment: 'M' | 'V',
  targetAngleDeg: number,
): PaperState {
  const rawDir: [number, number, number] = [p2[0]-p1[0], p2[1]-p1[1], p2[2]-p1[2]];
  const foldLine: FoldLineSpec = {
    point: [...p1] as [number, number, number],
    direction: normalize(rawDir),
  };

  debugLog('[startFold] p1=', p1, 'p2=', p2, 'assignment=', assignment);
  debugLog('[startFold] foldLine point=', foldLine.point, 'dir=', foldLine.direction);

  // 面の分割
  const { graph: splitGraph, movingFaceIndices } = splitByFoldLine(state.graph, foldLine);

  debugLog('[startFold] split: vertices=', splitGraph.vertices_coords.length,
    'faces=', splitGraph.faces_vertices.length,
    'edges=', splitGraph.edges_vertices.length,
    'movingFaces=', [...movingFaceIndices]);

  // 動く頂点と折り線上頂点を収集
  const { movingVertices, foldLineVertices } = collectMovingVertices(splitGraph, movingFaceIndices, foldLine);

  debugLog('[startFold] foldLineVertices=', [...foldLineVertices],
    'coords=', [...foldLineVertices].map(vi => splitGraph.vertices_coords[vi]));
  debugLog('[startFold] movingVertices=', [...movingVertices]);

  // 折り線上の辺に M/V を設定
  const graph = markCreaseEdges(splitGraph, foldLineVertices, assignment);

  const baseGraph = cloneGraph(graph);

  // 履歴記録
  const newHistory = pushStep(
    state.history,
    foldLine,
    assignment,
    state.graph,   // prevGraph = 分割前のグラフ
    baseGraph,
    [...movingVertices],
    targetAngleDeg,
  );

  return {
    graph,
    history: newHistory,
    animating: {
      foldLine,
      assignment,
      movingVertices,
      baseGraph,
    },
  };
}

// ─── 自動確定 ─────────────────────────────────────────────────────

/**
 * 現在のアニメーション状態を確定し、履歴に角度を記録する。
 * 新しい折りを開始する前にストアから呼ばれる。
 */
export function autoConfirm(
  state: PaperState,
  targetAngleDeg: number,
): PaperState {
  if (!state.animating) return state;
  return {
    ...state,
    history: updateLastStepAngle(state.history, targetAngleDeg),
    animating: null,
  };
}

// ─── Undo / Redo ─────────────────────────────────────────────────

/**
 * 履歴ステップから animating 状態とグラフを復元するヘルパー。
 */
function restoreFromStep(
  step: FoldStep,
  history: FoldHistory,
): { paperState: PaperState; targetAngleDeg: number } {
  const movingVertices = new Set(step.movingVertices);
  const sign = step.assignment === 'V' ? 1 : -1;
  const angleRad = sign * step.targetAngleDeg * Math.PI / 180;
  const newCoords = applyFold(step.baseGraph, movingVertices, step.foldLine, angleRad);

  return {
    paperState: {
      graph: { ...step.baseGraph, vertices_coords: newCoords },
      history,
      animating: {
        foldLine: step.foldLine,
        assignment: step.assignment,
        movingVertices,
        baseGraph: step.baseGraph,
      },
    },
    targetAngleDeg: step.targetAngleDeg,
  };
}

/**
 * 直前の折り操作を取り消す。
 * currentTargetAngleDeg: 現在のスライダー角度（redo 用に履歴へ保存）
 */
export function undoFold(
  state: PaperState,
  currentTargetAngleDeg: number,
): { paperState: PaperState; targetAngleDeg: number } {
  // undo 前に現在の角度を履歴に保存（redo で復元するため）
  const saved = state.animating
    ? updateLastStepAngle(state.history, currentTargetAngleDeg)
    : state.history;

  const result = undoHistory(saved);
  if (!result) return { paperState: state, targetAngleDeg: currentTargetAngleDeg };

  const { history: newHistory } = result;

  // 前のステップがあれば、その折りのアニメーション状態を復元
  if (newHistory.currentIndex >= 0) {
    const prevStep = newHistory.steps[newHistory.currentIndex];
    return restoreFromStep(prevStep, newHistory);
  }

  // 前のステップがなければ、折り前の初期状態に戻す
  return {
    paperState: {
      graph: cloneGraph(result.poppedStep.prevGraph),
      history: newHistory,
      animating: null,
    },
    targetAngleDeg: 180,
  };
}

/**
 * 次の折り操作をやり直す（redo）。
 * currentTargetAngleDeg: 現在のスライダー角度（履歴へ保存）
 */
export function redoFold(
  state: PaperState,
  currentTargetAngleDeg: number,
): { paperState: PaperState; targetAngleDeg: number } {
  // redo 前に現在の角度を履歴に保存
  const saved = state.animating
    ? updateLastStepAngle(state.history, currentTargetAngleDeg)
    : state.history;

  const result = redoHistory(saved);
  if (!result) return { paperState: state, targetAngleDeg: currentTargetAngleDeg };

  const { history: newHistory, step } = result;
  return restoreFromStep(step, newHistory);
}

// ─── ユーティリティ ──────────────────────────────────────────────

function markCreaseEdges(
  graph: FoldGraph,
  foldLineVertices: Set<number>,
  assignment: 'M' | 'V',
): FoldGraph {
  const newAssignment = [...graph.edges_assignment];
  graph.edges_vertices.forEach(([a, b], i) => {
    if (foldLineVertices.has(a) && foldLineVertices.has(b)) {
      newAssignment[i] = assignment;
    }
  });
  return { ...graph, edges_assignment: newAssignment };
}
