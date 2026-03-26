/**
 * Controls.tsx — カメラ操作（OrbitControls）
 *
 * 折り線定義中はカメラ回転を無効化し、
 * 紙へのタップが OrbitControls に横取りされないようにする。
 */

import { OrbitControls } from '@react-three/drei';
import { useOrigamiStore } from '../stores/useOrigamiStore';

export function Controls() {
  const mode = useOrigamiStore((s) => s.mode);
  // 折りタイプ選択中（山/谷ボタン表示中）のみカメラ回転を止める
  const enabled = mode !== 'fold_type_select';

  return (
    <OrbitControls
      enabled={enabled}
      enablePan={false}
      minDistance={0.5}
      maxDistance={5}
      makeDefault
    />
  );
}
