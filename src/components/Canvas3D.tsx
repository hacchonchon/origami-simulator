import { useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { PaperMesh } from './PaperMesh';
import { FoldLineIndicator } from './FoldLineIndicator';
import { Controls } from './Controls';
import { useOrigamiStore } from '../stores/useOrigamiStore';

/** クリック判定の閾値（ピクセル） — これ以下ならクリック、超えればドラッグ */
const CLICK_THRESHOLD = 5;

function PickPlane() {
  const mode             = useOrigamiStore((s) => s.mode);
  const foldPoint1       = useOrigamiStore((s) => s.foldPoint1);
  const setFoldPoint1    = useOrigamiStore((s) => s.setFoldPoint1);
  const setFoldPointPreview = useOrigamiStore((s) => s.setFoldPointPreview);
  const confirmFoldPoint2   = useOrigamiStore((s) => s.confirmFoldPoint2);

  // ドラッグ検出用: PointerDown 時のスクリーン座標を記録
  const downPos = useRef<{ x: number; y: number } | null>(null);

  const handleDown = (e: ThreeEvent<PointerEvent>) => {
    downPos.current = { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY };
  };

  const handleUp = (e: ThreeEvent<PointerEvent>) => {
    if (!downPos.current) return;

    // ドラッグ距離を計算 — 閾値を超えていたらカメラ回転とみなしスキップ
    const dx = e.nativeEvent.clientX - downPos.current.x;
    const dy = e.nativeEvent.clientY - downPos.current.y;
    downPos.current = null;
    if (Math.hypot(dx, dy) > CLICK_THRESHOLD) return;

    // ここからはクリック処理
    if (mode === 'fold_type_select') return;

    const p: [number, number, number] = [e.point.x, 0, e.point.z];

    if (!foldPoint1 || mode === 'idle') {
      setFoldPoint1(p);
    } else if (mode === 'defining_fold_line') {
      const d = Math.hypot(p[0] - foldPoint1[0], p[2] - foldPoint1[2]);
      if (d < 0.01) return;
      confirmFoldPoint2(p);
    }
  };

  const handleMove = (e: ThreeEvent<PointerEvent>) => {
    if (mode === 'defining_fold_line') {
      setFoldPointPreview([e.point.x, 0, e.point.z]);
    }
  };

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} onPointerDown={handleDown} onPointerUp={handleUp} onPointerMove={handleMove}>
      <planeGeometry args={[10, 10]} />
      <meshBasicMaterial transparent opacity={0} depthWrite={false} />
    </mesh>
  );
}

export function Canvas3D() {
  return (
    <Canvas camera={{ position: [0, 1.5, 1.5], fov: 50 }} style={{ width: '100%', height: '100%' }}>
      <ambientLight intensity={0.6} />
      <directionalLight position={[2, 4, 2]} intensity={0.8} />
      <PickPlane />
      <PaperMesh />
      <FoldLineIndicator />
      <Controls />
      <gridHelper args={[2, 20, '#666', '#333']} />
    </Canvas>
  );
}
