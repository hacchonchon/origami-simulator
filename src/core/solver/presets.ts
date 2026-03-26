/**
 * 紙質プリセット定義
 */

import type { SolverConfig } from './types';

const DEFAULT_DT = 0.005;

export const SOLVER_PRESETS: Record<string, SolverConfig> = {
  /** 標準的な折り紙（15cm角） */
  standard: {
    baseFoldStiffness: 30.0,
    axialStiffness: 100.0,
    faceStiffness: 0.2,
    dampingRatio: 0.4,
    nodeMass: 1.0,
    stepsPerFrame: 15,
    convergenceThreshold: 0.05,
    dt: DEFAULT_DT,
  },

  /** 厚紙・ケント紙 */
  cardboard: {
    baseFoldStiffness: 15.0,
    axialStiffness: 150.0,
    faceStiffness: 0.4,
    dampingRatio: 0.5,
    nodeMass: 1.5,
    stepsPerFrame: 15,
    convergenceThreshold: 0.05,
    dt: DEFAULT_DT,
  },

  /** 薄い紙・トレーシングペーパー */
  tissue: {
    baseFoldStiffness: 40.0,
    axialStiffness: 60.0,
    faceStiffness: 0.1,
    dampingRatio: 0.3,
    nodeMass: 0.5,
    stepsPerFrame: 15,
    convergenceThreshold: 0.05,
    dt: DEFAULT_DT,
  },

  /** 即座に折る（現行挙動互換） */
  instant: {
    baseFoldStiffness: 50.0,
    axialStiffness: 500.0,
    faceStiffness: 5.0,
    dampingRatio: 0.5,
    nodeMass: 1.0,
    stepsPerFrame: 30,
    convergenceThreshold: 0.05,
    dt: DEFAULT_DT,
  },
};

export const PRESET_LABELS: Record<string, string> = {
  standard:  '標準',
  cardboard: '厚紙',
  tissue:    '薄紙',
  instant:   '瞬間',
};
