/**
 * FoldAngleSlider — 折り角度スライダー
 *
 * 折り操作がアクティブな間（animating !== null）のみ表示。
 * 確定ボタンは廃止。新しい折りを開始すると自動確定される。
 */

import { useOrigamiStore } from '../stores/useOrigamiStore';

/** よく使う角度へのスナップ (deg) */
const SNAP_ANGLES = [0, 30, 45, 60, 90, 120, 135, 150, 180];
const SNAP_THRESHOLD = 3;

function snapAngle(deg: number): number {
  for (const snap of SNAP_ANGLES) {
    if (Math.abs(deg - snap) <= SNAP_THRESHOLD) return snap;
  }
  return deg;
}

export function FoldSlider() {
  const animating      = useOrigamiStore((s) => s.paperState.animating);
  const targetAngleDeg = useOrigamiStore((s) => s.targetAngleDeg);
  const setTargetAngle = useOrigamiStore((s) => s.setTargetAngle);

  if (!animating) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = Number(e.target.value);
    setTargetAngle(snapAngle(raw));
  };

  const label = animating.assignment === 'V' ? '谷折り' : '山折り';

  return (
    <div style={styles.container}>
      <div style={styles.row}>
        <label style={styles.label}>
          {label}: {Math.round(targetAngleDeg)}°
        </label>
        <input
          type="range"
          min={0}
          max={180}
          step={1}
          value={targetAngleDeg}
          onChange={handleChange}
          style={styles.slider}
        />
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'absolute',
    bottom: 80,
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    background: 'rgba(20,20,30,0.85)',
    borderRadius: 12,
    padding: '12px 18px',
    backdropFilter: 'blur(8px)',
    zIndex: 10,
    minWidth: 300,
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    color: '#ccc',
    fontSize: 13,
    minWidth: 100,
    whiteSpace: 'nowrap',
  },
  slider: {
    flex: 1,
    accentColor: '#00e87a',
    cursor: 'pointer',
  },
};
