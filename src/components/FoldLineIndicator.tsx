import { useOrigamiStore } from '../stores/useOrigamiStore';
import { Line } from '@react-three/drei';

export function FoldLineIndicator() {
  const foldPoint1       = useOrigamiStore((s) => s.foldPoint1);
  const foldPoint2       = useOrigamiStore((s) => s.foldPoint2);
  const foldPointPreview = useOrigamiStore((s) => s.foldPointPreview);
  const mode             = useOrigamiStore((s) => s.mode);

  if (!foldPoint1 || mode === 'idle') return null;

  const end = foldPoint2 ?? foldPointPreview;
  if (!end) return null;

  const p1: [number, number, number] = [foldPoint1[0], foldPoint1[1] + 0.002, foldPoint1[2]];
  const p2: [number, number, number] = [end[0], end[1] + 0.002, end[2]];

  return (
    <>
      <Line
        points={[p1, p2]}
        color={foldPoint2 ? '#00ff88' : '#ffcc00'}
        lineWidth={2}
        dashed={!foldPoint2}
        dashSize={0.04}
        gapSize={0.02}
      />
      <mesh position={p1}>
        <sphereGeometry args={[0.015, 8, 8]} />
        <meshBasicMaterial color="#ffcc00" />
      </mesh>
      {foldPoint2 && (
        <mesh position={p2}>
          <sphereGeometry args={[0.015, 8, 8]} />
          <meshBasicMaterial color="#00ff88" />
        </mesh>
      )}
    </>
  );
}
