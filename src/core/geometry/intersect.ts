/**
 * 線分と直線の交差計算（XZ平面上）
 * Three.js 非依存。
 */

import type { Vec3 } from './vec3';

const EPS = 1e-10;

/**
 * 辺 A→B と、`linePoint` を通り `lineDir` 方向の無限直線の
 * 交点パラメータ t (辺上: 0=A, 1=B) を返す。
 *
 * XZ平面上（Y成分は無視）で計算する。
 * 平行 or 交差しない場合は null。
 * t が [0,1] の範囲外なら辺の外（辺上に交点なし）なので null。
 */
export function edgeLineIntersectXZ(
  a: Vec3,
  b: Vec3,
  linePoint: Vec3,
  lineDir: Vec3,
): number | null {
  const ax = a[0], az = a[2];
  const bx = b[0], bz = b[2];
  const cx = linePoint[0], cz = linePoint[2];
  const dx = lineDir[0], dz = lineDir[2];

  // 2D 直線交差
  // 辺: P = A + t*(B-A)
  // 直線: Q = C + u*(D-C) — u は無制限（無限直線）
  const denom = (bx - ax) * dz - (bz - az) * dx;
  if (Math.abs(denom) < EPS) return null; // 平行

  const t = ((cx - ax) * dz - (cz - az) * dx) / denom;

  // 辺の外側
  if (t <= EPS || t >= 1 - EPS) return null;

  return t;
}

/**
 * 折り線の「右側」法線（XZ平面内）を返す。
 * n = (dir.z, 0, -dir.x) — 右手系で dir の右方向
 */
export function foldNormalXZ(lineDir: Vec3): Vec3 {
  return [lineDir[2], 0, -lineDir[0]];
}
