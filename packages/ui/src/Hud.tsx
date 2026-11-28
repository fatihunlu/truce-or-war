import { useEffect, useRef } from 'react';
import { BUILDING_KINDS, UNIT_KINDS } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { useGame } from './game-store.js';
import type { Minimap } from './minimap.js';
import { useFeed } from './alerts.js';
import { ResourceIcon } from './icons.js';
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
  return (
    <div className="tow-panel tow-minimap" aria-label={t('minimap.label')} data-testid="minimap">
      <div ref={host} />
      <MinimapPings width={minimap.width} height={minimap.height} />
    </div>
  );
}

/** Expanding rings over the minimap where events with a place just happened. */
function MinimapPings({ width, height }: { width: number; height: number }) {
  const pings = useFeed((s) => s.pings);
  return (
    <div className="tow-minimap-pings" aria-hidden="true">
      {pings.map((p) => (
        <span
          key={p.id}
          className={`tow-minimap-ping is-${p.tone}`}
          data-testid="minimap-ping"
          style={{ left: `${(p.x / width) * 100}%`, top: `${(p.z / height) * 100}%` }}
        />
      ))}
    </div>
  );
}

/** Next to the cursor over an own building: what a right click would make the selected citizens do. */
function HoverHintTag() {
  const hover = useGame((s) => s.hover);
  if (!hover) return null;
  const k = BUILDING_KINDS[hover.kind];
  if (!k) return null;
  const counted = hover.action === 'work' || hover.action === 'full';
  return (
    <div className={`tow-panel tow-hover-hint is-${hover.action}`} style={{ left: hover.x + 18, top: hover.y + 14 }} data-testid="hover-hint" role="status">
      <div className="tow-hover-hint-name">
        {k.workers && <ResourceIcon id={k.workers.resource} />}
        {t(k.nameKey)}
      </div>
      <div className="tow-hover-hint-action">{t(`hover.${hover.action}`)}</div>
      {counted && <div className="tow-hover-hint-count">{t('hover.workers', { count: formatNumber(hover.workers), max: formatNumber(hover.slots) })}</div>}
    </div>
  );
}

export function Hud({ minimap }: { minimap: Minimap | null }) {
  const tutorial = useGame((s) => s.tutorial);
  return (
    <>
      <SelectionBox />
      <HoverHintTag />
      {minimap && <MinimapPanel minimap={minimap} />}
      <SelectionPanel />
      <EconomyHud />
      <WarHud />
      {tutorial && <TutorialPanel />}
    </>
  );
}
