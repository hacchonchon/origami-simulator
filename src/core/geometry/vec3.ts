/**
 * 軽量な3Dベクトル演算
 * Three.js に一切依存しない。
 * Vec3 = [x, y, z] のタプルを直接操作する。
 */

export type Vec3 = [number, number, number];

export const add  = (a: Vec3, b: Vec3): Vec3 => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
export const sub  = (a: Vec3, b: Vec3): Vec3 => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
export const scale = (v: Vec3, s: number): Vec3 => [v[0]*s, v[1]*s, v[2]*s];
export const dot  = (a: Vec3, b: Vec3): number => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const len  = (v: Vec3): number => Math.sqrt(dot(v, v));
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 =>
  [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

export function normalize(v: Vec3): Vec3 {
  const l = len(v);
  return l < 1e-14 ? [0, 0, 0] : scale(v, 1 / l);
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1]*b[2] - a[2]*b[1],
    a[2]*b[0] - a[0]*b[2],
    a[0]*b[1] - a[1]*b[0],
  ];
}

/** 三角形の法線（正規化あり） */
export function triNormal(a: Vec3, b: Vec3, c: Vec3): Vec3 {
  return normalize(cross(sub(b, a), sub(c, a)));
}

/** 重心（任意の頂点リスト） */
export function centroid(verts: Vec3[]): Vec3 {
  const s: Vec3 = [0, 0, 0];
  for (const v of verts) { s[0]+=v[0]; s[1]+=v[1]; s[2]+=v[2]; }
  return scale(s, 1 / verts.length);
}
