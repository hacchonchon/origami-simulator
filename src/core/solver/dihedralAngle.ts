/**
 * 二面角の計算
 *
 *       p1
 *      / \
 *     / f1 \
 *    p3----p4   (p3-p4 が折り線)
 *     \ f2 /
 *      \ /
 *       p2
 *
 * @returns 二面角 (rad)。平坦=0、谷折り=正、山折り=負
 */

import type { Vec3 } from '../geometry/vec3';
import { sub, cross, dot, normalize } from '../geometry/vec3';

export function computeDihedralAngle(
  p1: Vec3, p2: Vec3, p3: Vec3, p4: Vec3,
): number {
  const edge = sub(p4, p3);
  const v1 = sub(p1, p3);
  const v2 = sub(p2, p3);

  const n1 = cross(edge, v1);  // 面1の法線
  const n2 = cross(v2, edge);  // 面2の法線（巻き方向逆）

  const n1n = normalize(n1);
  const n2n = normalize(n2);

  const cosAngle = dot(n1n, n2n);
  const sinAngle = dot(cross(n1n, n2n), normalize(edge));

  return Math.atan2(sinAngle, cosAngle);
}
