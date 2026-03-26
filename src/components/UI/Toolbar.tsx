/**
 * Toolbar.tsx — 操作ボタン
 */

import { useOrigamiStore } from '../../stores/useOrigamiStore';
import { downloadLogs } from '../../utils/debugLog';

export function Toolbar() {
  const mode = useOrigamiStore((s) => s.mode);
  const history = useOrigamiStore((s) => s.paperState.history);
  const executeFold = useOrigamiStore((s) => s.executeFold);
  const undo = useOrigamiStore((s) => s.undo);
  const redo = useOrigamiStore((s) => s.redo);
  const reset = useOrigamiStore((s) => s.reset);
  const cancelFoldLine = useOrigamiStore((s) => s.cancelFoldLine);

  const canUndo = history.currentIndex >= 0;
  const canRedo = history.currentIndex < history.steps.length - 1;

  return (
    <div style={styles.toolbar}>
      {mode === 'fold_type_select' ? (
        <>
          <span style={styles.label}>折り方を選択:</span>
          <button style={styles.btnMountain} onClick={() => executeFold('M')}>
            山折り ▲
          </button>
          <button style={styles.btnValley} onClick={() => executeFold('V')}>
            谷折り ▼
          </button>
          <button style={styles.btnCancel} onClick={cancelFoldLine}>
            キャンセル
          </button>
        </>
      ) : (
        <>
          <span style={styles.label}>
            {mode === 'idle' && '紙の上で2点をタップして折り線を定義'}
            {mode === 'defining_fold_line' && '2点目をタップ'}
          </span>
          <button style={{ ...styles.btn, opacity: canUndo ? 1 : 0.4 }} onClick={undo} disabled={!canUndo}>
            ↩ 戻る
          </button>
          <button style={{ ...styles.btn, opacity: canRedo ? 1 : 0.4 }} onClick={redo} disabled={!canRedo}>
            進む ↪
          </button>
          <button style={styles.btnCancel} onClick={reset}>
            リセット
          </button>
          <button style={{ ...styles.btn, fontSize: 11 }} onClick={downloadLogs}>
            Log DL
          </button>
        </>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  toolbar: {
    position: 'absolute',
    bottom: 24,
    left: '50%',
    transform: 'translateX(-50%)',
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    background: 'rgba(20,20,30,0.85)',
    borderRadius: 12,
    padding: '10px 18px',
    backdropFilter: 'blur(8px)',
    color: '#fff',
    fontSize: 14,
    userSelect: 'none',
    zIndex: 10,
  },
  label: {
    color: '#ccc',
    marginRight: 4,
  },
  btn: {
    padding: '6px 14px',
    borderRadius: 8,
    border: 'none',
    cursor: 'pointer',
    fontWeight: 600,
    background: '#3a3a4a',
    color: '#fff',
  },
  btnMountain: {
    padding: '6px 16px',
    borderRadius: 8,
    border: 'none',
    cursor: 'pointer',
    fontWeight: 700,
    background: '#d64040',
    color: '#fff',
    fontSize: 14,
  },
  btnValley: {
    padding: '6px 16px',
    borderRadius: 8,
    border: 'none',
    cursor: 'pointer',
    fontWeight: 700,
    background: '#3a7bd5',
    color: '#fff',
    fontSize: 14,
  },
  btnCancel: {
    padding: '6px 14px',
    borderRadius: 8,
    border: 'none',
    cursor: 'pointer',
    fontWeight: 600,
    background: '#555',
    color: '#ccc',
  },
};
