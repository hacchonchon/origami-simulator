/**
 * fold.ts — ロドリゲスの回転公式による折り変換
 *
 * Three.js に一切依存しない。
 * FOLD仕様: 谷折り = 正の角度、山折り = 負の角度
 */

import type { Vec3 } from '../geometry/vec3';
import { add, sub, scale, dot, cross, normalize, lerp } from '../geometry/vec3';
import type { FoldGraph, FoldLineSpec } from '../fold/types';

// ─── ロドリゲスの回転公式 ─────────────────────────────────────────

/**
 * ベクトル v を、単位ベクトル axis まわりに angle ラジアン回転させる。
 * r = v·cos(θ) + (k×v)·sin(θ) + k·(k·v)·(1-cos(θ))
 */
export function rotateAround(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const k = normalize(axis);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const kDotV = dot(k, v);

  return add(
    add(scale(v, cos), scale(cross(k, v), sin)),
    scale(k, kDotV * (1 - cos)),
  );
}

// ─── メッシュへの適用 ────────────────────────────────────────────

/**
 * 指定した頂点インデックス群を折り線まわりに angle ラジアン回転させる。
 * 新しい vertices_coords を返す（元の配列は変更しない）。
 */
export function applyFold(
  graph: FoldGraph,
  movingVertexIndices: Set<number>,
  foldLine: FoldLineSpec,
  angle: number,
): Vec3[] {
  const axis = normalize(foldLine.direction);
  const pivot = foldLine.point;

  return graph.vertices_coords.map((v, i) => {
    if (!movingVertexIndices.has(i)) return v;
    // ピボット相対に変換 → 回転 → 元に戻す
    const rel = sub(v, pivot);
    const rotated = rotateAround(rel, axis, angle);
    return add(rotated, pivot);
  });
}

// ─── 折り角度 ────────────────────────────────────────────────────

/** イージング（ease-in-out cubic）t: 0→1 */
export function easeInOut(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** 折り完了時の目標角度（ラジアン）。FOLD仕様: 谷折り=+π、山折り=-π */
export function targetAngle(assignment: 'M' | 'V'): number {
  return assignment === 'V' ? Math.PI : -Math.PI;
}

/** 線形補間（アニメーション用） */
export { lerp };
