import { Canvas3D } from './components/Canvas3D';
import { Toolbar } from './components/UI/Toolbar';
import { FoldSlider } from './components/FoldSlider';
import { FoldHistoryPanel } from './components/UI/FoldHistory';
import { CreasePatternView } from './components/CreasePatternView';

function App() {
  return (
    <div style={styles.root}>
      {/* 左: 3D ビュー */}
      <div style={styles.left}>
        <Canvas3D />
        <FoldSlider />
        <Toolbar />
      </div>

      {/* 右: 展開図パネル */}
      <div style={styles.right}>
        <CreasePatternView />
        <FoldHistoryPanel />
      </div>
    </div>
  );
}

export default App;

const styles: Record<string, React.CSSProperties> = {
  root: {
    width: '100vw',
    height: '100vh',
    display: 'flex',
    background: '#1a1a2e',
    overflow: 'hidden',
  },
  left: {
    flex: 1,
    position: 'relative',
    minWidth: 0,
  },
  right: {
    width: 290,
    flexShrink: 0,
    background: '#16162a',
    borderLeft: '1px solid rgba(255,255,255,0.07)',
    overflowY: 'auto',
    display: 'flex',
    flexDirection: 'column',
  },
};
