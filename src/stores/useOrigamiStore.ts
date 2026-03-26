import { create } from 'zustand';
import type { PaperState } from '../core/paper/paperState';
import {
  createPaperState,
  startFold as paperStartFold,
  autoConfirm,
  undoFold,
  redoFold,
} from '../core/paper/paperState';
import { applyFold } from '../core/operations/fold';

export type InteractionMode = 'idle' | 'defining_fold_line' | 'fold_type_select';

export interface OrigamiStore {
  paperState: PaperState;
  mode: InteractionMode;
  foldPoint1: [number, number, number] | null;
  foldPoint2: [number, number, number] | null;
  foldPointPreview: [number, number, number] | null;

  /** 現在のアクティブ折り目の目標角度 (deg, 0〜180) */
  targetAngleDeg: number;

  reset: () => void;
  setFoldPoint1: (p: [number, number, number]) => void;
  setFoldPointPreview: (p: [number, number, number] | null) => void;
  confirmFoldPoint2: (p: [number, number, number]) => void;
  executeFold: (assignment: 'M' | 'V') => void;
  /** スライダーで目標角度を変更 (deg) */
  setTargetAngle: (deg: number) => void;
  /** 毎フレーム更新（現在は何もしない） */
  tick: () => void;
  undo: () => void;
  redo: () => void;
  cancelFoldLine: () => void;
}

export const useOrigamiStore = create<OrigamiStore>((set, get) => ({
  paperState: createPaperState(),
  mode: 'idle',
  foldPoint1: null,
  foldPoint2: null,
  foldPointPreview: null,
  targetAngleDeg: 180,

  reset: () => {
    set({
      paperState: createPaperState(),
      mode: 'idle',
      foldPoint1: null,
      foldPoint2: null,
      foldPointPreview: null,
      targetAngleDeg: 180,
    });
  },

  setFoldPoint1: (p) => set({
    foldPoint1: [...p] as [number, number, number],
    foldPoint2: null,
    mode: 'defining_fold_line',
  }),

  setFoldPointPreview: (p) => set({
    foldPointPreview: p ? [...p] as [number, number, number] : null,
  }),

  confirmFoldPoint2: (p) => set({
    foldPoint2: [...p] as [number, number, number],
    foldPointPreview: null,
    mode: 'fold_type_select',
  }),

  executeFold: (assignment) => {
    const { foldPoint1, foldPoint2, paperState, targetAngleDeg } = get();
    if (!foldPoint1 || !foldPoint2) return;

    // 1. 前の折りがアクティブなら自動確定（現在の角度を履歴に記録）
    const confirmed = autoConfirm(paperState, targetAngleDeg);

    // 2. 新しい折りを開始（メッシュ分割、折り目辺マーク、履歴記録）
    const newPaperState = paperStartFold(confirmed, foldPoint1, foldPoint2, assignment, 180);
    if (!newPaperState.animating) return;

    // 3. 初期角度 180° で幾何学的回転を適用
    const { foldLine, movingVertices, baseGraph } = newPaperState.animating;
    const sign = assignment === 'V' ? 1 : -1;
    const angleRad = sign * Math.PI;
    const newCoords = applyFold(baseGraph, movingVertices, foldLine, angleRad);

    set({
      paperState: {
        ...newPaperState,
        graph: { ...newPaperState.graph, vertices_coords: newCoords },
      },
      mode: 'idle',
      foldPoint1: null,
      foldPoint2: null,
      targetAngleDeg: 180,
    });
  },

  setTargetAngle: (deg) => {
    const { paperState } = get();
    if (!paperState.animating) return;

    const { foldLine, assignment, movingVertices, baseGraph } = paperState.animating;
    const sign = assignment === 'V' ? 1 : -1;
    const angleRad = sign * deg * Math.PI / 180;

    const newCoords = applyFold(baseGraph, movingVertices, foldLine, angleRad);

    set({
      paperState: {
        ...paperState,
        graph: { ...paperState.graph, vertices_coords: newCoords },
      },
      targetAngleDeg: deg,
    });
  },

  tick: () => {},

  undo: () => {
    const { paperState, targetAngleDeg: currentAngle } = get();
    const { paperState: undone, targetAngleDeg } = undoFold(paperState, currentAngle);
    set({
      paperState: undone,
      targetAngleDeg,
    });
  },

  redo: () => {
    const { paperState, targetAngleDeg: currentAngle } = get();
    const { paperState: redone, targetAngleDeg } = redoFold(paperState, currentAngle);
    set({
      paperState: redone,
      targetAngleDeg,
    });
  },

  cancelFoldLine: () => set({
    mode: 'idle',
    foldPoint1: null,
    foldPoint2: null,
    foldPointPreview: null,
  }),
}));
