/**
 * デバッグログユーティリティ
 * console.log に加えて内部バッファに蓄積し、ファイルとしてダウンロードできる。
 */

const LOG_BUFFER: string[] = [];
const MAX_LINES = 5000;

export function debugLog(...args: unknown[]): void {
  const line = args
    .map((a) =>
      typeof a === 'object' ? JSON.stringify(a) : String(a),
    )
    .join(' ');
  LOG_BUFFER.push(line);
  if (LOG_BUFFER.length > MAX_LINES) LOG_BUFFER.shift();
  console.log(...args);
}

/** ログバッファをテキストファイルとしてダウンロード */
export function downloadLogs(): void {
  const text = LOG_BUFFER.join('\n');
  const blob = new Blob([text], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `origami-debug-${Date.now()}.log`;
  a.click();
  URL.revokeObjectURL(url);
}

/** ログバッファをクリア */
export function clearLogs(): void {
  LOG_BUFFER.length = 0;
}

// グローバルからアクセスできるようにする
(window as unknown as Record<string, unknown>).__origamiDownloadLogs = downloadLogs;
