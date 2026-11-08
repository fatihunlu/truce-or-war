import { useEffect, useRef } from 'react';
import { UNIT_KINDS } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { useGame } from './game-store.js';
import type { Minimap } from './minimap.js';
import { EconomyHud } from './EconomyHud.js';
import { WarHud } from './WarHud.js';
import { TutorialPanel } from './TutorialPanel.js';

function SelectionBox() {
  const drag = useGame((s) => s.drag);
  if (!drag) return null;
  const left = Math.min(drag.x0, drag.x1);
  const top = Math.min(drag.y0, drag.y1);
  return (
    <div
      className="tow-drag"
      style={{ left, top, width: Math.abs(drag.x1 - drag.x0), height: Math.abs(drag.y1 - drag.y0) }}
    />
  );
}

function SelectionPanel() {
  const sel = useGame((s) => s.selection);
  return (
    <div className="tow-panel tow-selection" data-testid="selection-panel">
      <div className="tow-selection-title" data-testid="selection-count">
        {sel.count === 0 ? t('selection.none') : t('selection.count', { count: sel.count, value: formatNumber(sel.count) })}
      </div>
      {sel.byKind.map(([kind, n]) => (
        <div key={kind} className="tow-selection-row">
          <span>{t(UNIT_KINDS[kind]?.nameKey ?? 'unit.unknown.name')}</span>
          <span>{formatNumber(n)}</span>
        </div>
      ))}
    </div>
  );
}

function MinimapPanel({ minimap }: { minimap: Minimap }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    el.appendChild(minimap.canvas);
    return () => {
      minimap.canvas.remove();
    };
  }, [minimap]);
  return <div className="tow-panel tow-minimap" ref={host} aria-label={t('minimap.label')} data-testid="minimap" />;
}

export function Hud({ minimap }: { minimap: Minimap | null }) {
  const tutorial = useGame((s) => s.tutorial);
  return (
    <>
      <SelectionBox />
      {minimap && <MinimapPanel minimap={minimap} />}
      <SelectionPanel />
      <EconomyHud />
      <WarHud />
      {tutorial && <TutorialPanel />}
    </>
  );
}
