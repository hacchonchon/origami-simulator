import { useOrigamiStore } from '../../stores/useOrigamiStore';

export function FoldHistoryPanel() {
  const history = useOrigamiStore((s) => s.paperState.history);
  const { steps, currentIndex } = history;

  if (steps.length === 0) return null;

  return (
    <div style={styles.panel}>
      <div style={styles.title}>折り手順</div>
      {steps.map((step, i) => (
        <div
          key={i}
          style={{
            ...styles.item,
            opacity: i <= currentIndex ? 1 : 0.35,
            fontWeight: i === currentIndex ? 700 : 400,
          }}
        >
          {i + 1}. {step.assignment === 'M' ? '山折り ▲' : '谷折り ▼'}
        </div>
      ))}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  panel: {
    padding: '8px 14px 12px',
    borderTop: '1px solid rgba(255,255,255,0.07)',
    color: '#fff',
    fontSize: 13,
  },
  title: {
    fontWeight: 700,
    marginBottom: 6,
    color: '#aaa',
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  item: {
    padding: '3px 0',
    borderBottom: '1px solid rgba(255,255,255,0.07)',
  },
};
