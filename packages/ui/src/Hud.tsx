import { useEffect, useRef } from 'react';
import { BUILDING_KINDS, CLERGY_KIND, FORMATIONS, HERO_KIND, MISSIONARY_KIND, UNIT_KINDS, buildingNameKey, unitForm } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { hudActions, useGame } from './game-store.js';
import type { Minimap } from './minimap.js';
import { useFeed } from './alerts.js';
import { ActionIcon, ResourceIcon, UnitIcon, type ActionIconId } from './icons.js';
import { EconomyHud } from './EconomyHud.js';
import { WarHud } from './WarHud.js';
import { TutorialPanel } from './TutorialPanel.js';
import { MissionaryOrders } from './faith-ui.js';
import { useKeyLabel } from './keys-ui.js';
import { ClergySelectionHint, HeroSelectionHint, ownForm, ownNation, ownTitleKey } from './hero-ui.js';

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

const SCOUT = UNIT_KINDS.findIndex((k) => k.role === 'scout');

/** One order in the unit command card: an icon tile with its name and shortcut. */
function CommandTile({ id, icon, label, hint, shortcut, active, onClick }: { id: string; icon: ActionIconId; label: string; hint: string; shortcut?: string; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={active ? 'tow-tile tow-cmd-tile tow-active' : 'tow-tile tow-cmd-tile'} data-testid={id} title={hint} aria-pressed={active} onClick={onClick}>
      {shortcut && <span className="tow-tile-key">{shortcut}</span>}
      <ActionIcon id={icon} className="tow-icon tow-action-icon tow-cmd-icon" />
      <span className="tow-tile-name">{label}</span>
    </button>
  );
}

const FORMATION_ICONS: Readonly<Record<string, ActionIconId>> = { standard: 'formationStandard', line: 'formationLine', column: 'formationColumn' };

/**
 * The formation picker (decision 0063): one segment per formation, the
 * chosen one lit. Choosing one also re-forms the selected soldiers.
 */
function FormationPicker() {
  const formation = useGame((s) => s.formation);
  const current = FORMATIONS[formation] ?? FORMATIONS[0]!;
  return (
    <div className="tow-formation" data-testid="formation-picker">
      <div className="tow-formation-head">
        <span className="tow-dock-label">{t('formation.title')}</span>
        <span className="tow-formation-current" data-testid="formation-current">{t(current.nameKey)}</span>
      </div>
      <div className="tow-formation-seg" role="radiogroup" aria-label={t('formation.title')}>
        {FORMATIONS.map((f, i) => (
          <button
            key={f.id}
            type="button"
            role="radio"
            aria-checked={i === formation}
            className={i === formation ? 'tow-formation-btn tow-active' : 'tow-formation-btn'}
            data-testid={`formation-${f.id}`}
            title={`${t(f.hintKey)}
${t('formation.applyHint')}`}
            onClick={() => hudActions.setFormation?.(i)}
          >
            <ActionIcon id={FORMATION_ICONS[f.id] ?? 'formationStandard'} className="tow-icon tow-action-icon tow-formation-icon" />
            <span className="tow-formation-name">{t(f.nameKey)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Orders for the selected units: attack-move, stop, with soldiers hold and patrol, and with scouts explore. */
function CommandCard() {
  const sel = useGame((s) => s.selection);
  const mode = useGame((s) => s.orderMode);
  const keys = { attackMove: useKeyLabel('attackMove'), stop: useKeyLabel('stop'), hold: useKeyLabel('hold'), patrol: useKeyLabel('patrol'), explore: useKeyLabel('explore') };
  if (sel.count === 0) return null;
  const scouts = sel.byKind.some(([k]) => k === SCOUT);
  const soldiers = sel.byKind.some(([k]) => UNIT_KINDS[k]?.role === 'military' && !UNIT_KINDS[k]?.naval);
  const fighters = sel.byKind.some(([k]) => UNIT_KINDS[k]?.role === 'military');
  const loaded = (sel.aboard ?? 0) > 0;
  const missionaries = sel.byKind.some(([k]) => k === MISSIONARY_KIND);
  return (
    <div className="tow-cmd-card" data-testid="command-palette">
      <div className="tow-cmd-row">
        <div className="tow-cmd-group">
          <div className="tow-dock-label">{t('cmd.title')}</div>
          <div className="tow-tiles">
            <CommandTile id="cmd-attack-move" icon="attackMove" label={t('cmd.attackMove')} hint={t('cmd.attackMoveHint')} shortcut={keys.attackMove} active={mode === 'attackMove'} onClick={() => hudActions.attackMoveMode?.()} />
            <CommandTile id="cmd-stop" icon="stop" label={t('cmd.stop')} hint={t('cmd.stopHint')} shortcut={keys.stop} onClick={() => hudActions.stop?.()} />
            {fighters && <CommandTile id="cmd-hold" icon="hold" label={t('cmd.hold')} hint={t('cmd.holdHint')} shortcut={keys.hold} active={sel.standing === 'hold'} onClick={() => hudActions.hold?.()} />}
            {fighters && <CommandTile id="cmd-patrol" icon="patrol" label={t('cmd.patrol')} hint={t('cmd.patrolHint')} shortcut={keys.patrol} active={mode === 'patrol' || sel.standing === 'patrol'} onClick={() => hudActions.patrolMode?.()} />}
            {scouts && <CommandTile id="cmd-explore" icon="explore" label={t('cmd.explore')} hint={t('cmd.exploreHint')} shortcut={keys.explore} onClick={() => hudActions.explore?.()} />}
            {loaded && <CommandTile id="cmd-unload" icon="unload" label={t('cmd.unload')} hint={t('cmd.unloadHint')} onClick={() => hudActions.unload?.()} />}
          </div>
        </div>
        {soldiers && <FormationPicker />}
        {missionaries && <MissionaryOrders />}
      </div>
      <div className="tow-hint tow-cmd-hint">{t('cmd.queueHint')}</div>
    </div>
  );
}

/** The selected units by kind, with their orders beside them. */
function SelectionPanel() {
  const sel = useGame((s) => s.selection);
  const own = useGame((s) => s.economy);
  return (
    <div className={sel.count > 0 ? 'tow-panel tow-selection tow-selection-some' : 'tow-panel tow-selection'} data-testid="selection-panel">
      <div className="tow-selection-units">
        <div className="tow-selection-title" data-testid="selection-count">
          {sel.count === 0 ? t('selection.none') : t('selection.count', { count: sel.count, value: formatNumber(sel.count) })}
        </div>
        {sel.byKind.map(([kind, n]) => (
          <div key={kind} className="tow-selection-row">
            <span className="tow-selection-kind">
              <UnitIcon id={ownForm(own, kind)?.id ?? ''} className="tow-icon tow-selection-icon" />
              {t(ownTitleKey(own, kind))}
            </span>
            <span className="tow-selection-n">{formatNumber(n)}</span>
          </div>
        ))}
        {sel.byKind.some(([k]) => k === HERO_KIND) && <HeroSelectionHint />}
        {sel.byKind.some(([k]) => k === CLERGY_KIND) && <ClergySelectionHint />}
        {(sel.hold ?? 0) > 0 && (
          <div className="tow-selection-row tow-selection-aboard" data-testid="selection-aboard">
            <span className="tow-selection-kind">{t('selection.aboard', { count: formatNumber(sel.aboard ?? 0), max: formatNumber(sel.hold ?? 0) })}</span>
          </div>
        )}
      </div>
      <CommandCard />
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
  const sides = useGame((s) => s.economy?.sides);
  const nation = useGame((s) => ownNation(s.economy));
  if (!hover) return null;
  if (hover.action === 'attack') {
    // An enemy's special unit under its own name (decision 0083).
    const owner = sides?.find((s) => s.player === hover.owner);
    const building = BUILDING_KINDS[hover.kind];
    const target = hover.unit ? unitForm(owner?.nation ?? -1, owner?.age ?? 0, hover.kind) : building && { nameKey: buildingNameKey(building, owner?.nation ?? -1) };
    return (
      <div className="tow-panel tow-hover-hint is-attack" style={{ left: hover.x + 22, top: hover.y + 16 }} data-testid="hover-hint" role="status">
        <div className="tow-hover-hint-name">
          <ActionIcon id="attack" className="tow-icon tow-action-icon" />
          {target ? t(target.nameKey) : ''}
        </div>
        <div className="tow-hover-hint-action">{t('hover.attack')}</div>
      </div>
    );
  }
  const k = BUILDING_KINDS[hover.kind];
  if (!k) return null;
  const counted = hover.action === 'work' || hover.action === 'full';
  return (
    <div className={`tow-panel tow-hover-hint is-${hover.action}`} style={{ left: hover.x + 18, top: hover.y + 14 }} data-testid="hover-hint" role="status">
      <div className="tow-hover-hint-name">
        {k.workers && <ResourceIcon id={k.workers.resource} />}
        {t(buildingNameKey(k, nation))}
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
