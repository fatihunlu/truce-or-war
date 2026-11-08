import { formatNumber, t } from './i18n/index.js';
import { debugActions, useDebug, type BenchResult } from './store.js';

function downloadJson(result: BenchResult): void {
  const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bench-${result.backend}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function Row({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="tow-debug-row">
      <span>{label}</span>
      <span data-testid={testId}>{value}</span>
    </div>
  );
}

export function DebugOverlay() {
  const s = useDebug((d) => d);
  return (
    <div className="tow-debug" data-testid="debug-overlay">
      <Row label={t('debug.backend')} value={s.backend ? t(`backend.${s.backend}`) : t('app.loading')} testId="debug-backend" />
      <Row label={t('debug.fps')} value={formatNumber(s.fps)} testId="debug-fps" />
      <Row label={t('debug.frameTime')} value={t('debug.ms', { value: formatNumber(s.frameMs, 1) })} testId="debug-frame" />
      <Row label={t('debug.tickTime')} value={t('debug.ms', { value: formatNumber(s.tickMs, 2) })} testId="debug-tick-ms" />
      <Row label={t('debug.tick')} value={formatNumber(s.tick)} testId="debug-tick" />
      <Row label={t('debug.entities')} value={formatNumber(s.entities)} testId="debug-entities" />
      {s.bench.status === 'running' && (
        <div className="tow-debug-bench">{t('bench.running', { seconds: formatNumber(s.bench.secondsLeft) })}</div>
      )}
      {s.bench.status === 'done' && (
        <div className="tow-debug-bench" data-testid="bench-done">
          <div>{t('bench.done')}</div>
          <div>
            {t('bench.summary', {
              fps: formatNumber(s.bench.result.fpsAvg, 1),
              low: formatNumber(s.bench.result.fps1Low, 1),
              tick: formatNumber(s.bench.result.tickMs.avg, 2),
            })}
          </div>
          <button type="button" onClick={() => s.bench.status === 'done' && downloadJson(s.bench.result)}>
            {t('bench.download')}
          </button>
        </div>
      )}
      {debugActions.downloadReplay && (
        <button type="button" className="tow-debug-action" data-testid="download-replay" onClick={() => debugActions.downloadReplay?.()}>
          {t('debug.downloadReplay')}
        </button>
      )}
      {debugActions.grantResources && (
        <button type="button" className="tow-debug-action" data-testid="grant-resources" onClick={() => debugActions.grantResources?.()}>
          {t('debug.grantResources')}
        </button>
      )}
      {s.error && <div className="tow-debug-error">{t('app.error', { message: s.error })}</div>}
    </div>
  );
}
