import type { FoldGraph, FoldLineSpec, FoldStep } from '../fold/types';
import { cloneGraph } from '../fold/create';

export interface FoldHistory {
  steps: FoldStep[];
  currentIndex: number; // -1 = 未操作
}

export function createHistory(): FoldHistory {
  return { steps: [], currentIndex: -1 };
}

/** 折り操作を記録する。以降の redo 履歴は破棄される。 */
export function pushStep(
  history: FoldHistory,
  foldLine: FoldLineSpec,
  assignment: 'M' | 'V',
  prevGraph: FoldGraph,
  baseGraph: FoldGraph,
  movingVertices: number[],
  targetAngleDeg: number,
): FoldHistory {
  const newSteps = [
    ...history.steps.slice(0, history.currentIndex + 1),
    {
      foldLine,
      assignment,
      prevGraph: cloneGraph(prevGraph),
      baseGraph: cloneGraph(baseGraph),
      movingVertices: [...movingVertices],
      targetAngleDeg,
    } satisfies FoldStep,
  ];
  return { steps: newSteps, currentIndex: newSteps.length - 1 };
}

/** 最後のステップの targetAngleDeg を更新する（自動確定時に呼ぶ） */
export function updateLastStepAngle(
  history: FoldHistory,
  targetAngleDeg: number,
): FoldHistory {
  if (history.currentIndex < 0) return history;
  const steps = [...history.steps];
  steps[history.currentIndex] = {
    ...steps[history.currentIndex],
    targetAngleDeg,
  };
  return { ...history, steps };
}

/** undo: 直前の操作を取り消す。取り消したステップと更新後の履歴を返す。 */
export function undoHistory(
  history: FoldHistory,
): { history: FoldHistory; poppedStep: FoldStep } | null {
  if (history.currentIndex < 0) return null;
  const poppedStep = history.steps[history.currentIndex];
  return {
    history: { ...history, currentIndex: history.currentIndex - 1 },
    poppedStep,
  };
}

/** redo: 次のステップへ進む。進んだ先のステップと更新後の履歴を返す。 */
export function redoHistory(
  history: FoldHistory,
): { history: FoldHistory; step: FoldStep } | null {
  const nextIndex = history.currentIndex + 1;
  if (nextIndex >= history.steps.length) return null;
  const step = history.steps[nextIndex];
  return {
    history: { ...history, currentIndex: nextIndex },
    step,
  };
}
