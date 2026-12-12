/**
 * The land on the skirmish screen (decision 0068). A card shows the chosen
 * land (or "Random land", the default) with its character and size; a framed
 * window lists every land as a drawn card beside the focused one's details,
 * so the list can grow as lands are added.
 */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MAP_SIZE_BY_PLAYERS, MAP_TYPES, mapTraits, mapType, type MapType, type TraitLevel } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { RANDOM_MAP } from './game-store.js';
import { MenuGlyph } from './menu-icons.js';
import { ActionIcon, ResourceIcon } from './icons.js';
import { MapArt, RandomMapArt } from './map-art.js';
import { FrameCorner } from './title-scene.js';

const LAND_IDS = MAP_TYPES.map((m) => m.id);
/** Random first, then every land in content order. */
const CHOICES = [RANDOM_MAP, ...LAND_IDS];

const landOf = (id: string): MapType | null => (id === RANDOM_MAP ? null : mapType(id));
const nameOf = (id: string): string => {
  const land = landOf(id);
  return land ? t(land.nameKey) : t('menu.randomMap');
};

function LandArt({ id, className }: { id: string; className: string }) {
  return id === RANDOM_MAP ? <RandomMapArt ids={LAND_IDS} className={className} /> : <MapArt id={id} className={className} />;
}

function TraitIcon({ id, className }: { id: string; className: string }) {
  if (id === 'forest') return <ResourceIcon id="timber" className={className} />;
  if (id === 'metal') return <ResourceIcon id="metal" className={className} />;
  return <MenuGlyph id="water" className={className} />;
}

function Pips({ level }: { level: TraitLevel }) {
  return (
    <span className="tow-trait-pips" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= level ? 'tow-trait-pip tow-trait-pip-on' : 'tow-trait-pip'} />
      ))}
    </span>
  );
}

/** Forest, water and metal of a land, each with an icon, three marks and a word. */
function Traits({ land, prefix }: { land: MapType; prefix: string }) {
  const traits = mapTraits(land);
  const rows: { id: string; level: TraitLevel; note?: string }[] = [
    { id: 'forest', level: traits.forest },
    // A land apart (decision 0069): the sea is the only way to the others.
    { id: 'water', level: traits.water, ...(traits.naval ? { note: t('menu.navalNote') } : {}) },
    { id: 'metal', level: traits.metal, note: t('menu.minesAtHome', { n: formatNumber(traits.minesPerStart) }) },
  ];
  return (
    <div className="tow-traits">
      {rows.map((r) => (
        <div key={r.id} className={`tow-trait tow-trait-${r.level}`} data-testid={`${prefix}-${r.id}`} data-level={r.level}>
          <TraitIcon id={r.id} className="tow-icon tow-trait-icon" />
          <span className="tow-trait-name">{t(`menu.trait.${r.id}`)}</span>
          <Pips level={r.level} />
          <span className="tow-trait-level">{r.note ?? t(`menu.traitLevel.${r.level}`)}</span>
        </div>
      ))}
    </div>
  );
}

/** For "Random land": the lands the seed draws from. */
function Pool({ prefix }: { prefix: string }) {
  return (
    <div className="tow-landpool" data-testid={`${prefix}-pool`}>
      <span className="tow-landpool-label">{t('menu.randomMapPool')}</span>
      <ul>
        {MAP_TYPES.map((m) => (
          <li key={m.id}>
            <MapArt id={m.id} className="tow-landpool-art" />
            {t(m.nameKey)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A land's story: what it is like, its character (or the pool for random) and its size for this format. */
function LandFacts({ id, sides, prefix }: { id: string; sides: number; prefix: string }) {
  const land = landOf(id);
  const size = MAP_SIZE_BY_PLAYERS[sides] ?? 0;
  return (
    <>
      <p className="tow-map-desc" data-testid={`${prefix}-desc`}>
        {land ? t(land.descKey) : t('menu.randomMapDesc')}
      </p>
      {land ? <Traits land={land} prefix={prefix} /> : <Pool prefix={prefix} />}
      <p className="tow-map-size" data-testid={`${prefix}-size`}>
        {t('menu.mapSize', { size: formatNumber(size), sides: formatNumber(sides) })}
      </p>
    </>
  );
}

/** A card in the window: the drawn land, its name, and its character as three small gauges. */
function Choice({ id, focused, chosen, onFocus, onChoose, onKey }: { id: string; focused: boolean; chosen: boolean; onFocus: () => void; onChoose: () => void; onKey: (ev: KeyboardEvent<HTMLButtonElement>) => void }) {
  const land = landOf(id);
  const traits = land ? mapTraits(land) : null;
  const cls = ['tow-mpick-opt', focused ? 'tow-mpick-opt-on' : '', id === RANDOM_MAP ? 'tow-mpick-opt-random' : ''].filter(Boolean).join(' ');
  return (
    <button
      type="button"
      role="radio"
      aria-checked={focused}
      tabIndex={focused ? 0 : -1}
      className={cls}
      data-testid={`map-picker-${id}`}
      data-choice={id}
      onClick={onFocus}
      onDoubleClick={onChoose}
      onKeyDown={onKey}
    >
      <span className="tow-mpick-frame">
        <LandArt id={id} className="tow-mpick-art" />
        {chosen && (
          <span className="tow-mpick-chosen">
            <svg viewBox="0 0 48 48" className="tow-icon" aria-hidden="true" focusable="false">
              <path d="M12 25l8 8 16-18" />
            </svg>
            {t('menu.mapChosen')}
          </span>
        )}
      </span>
      <span className="tow-mpick-name">{nameOf(id)}</span>
      {traits ? (
        <span className="tow-mpick-mini" aria-hidden="true">
          {(['forest', 'water', 'metal'] as const).map((k) => (
            <span key={k} className={`tow-mpick-gauge tow-trait-${traits[k]}`}>
              <TraitIcon id={k} className="tow-icon tow-mpick-gauge-icon" />
              <Pips level={traits[k]} />
            </span>
          ))}
        </span>
      ) : (
        <span className="tow-mpick-sub">{t('menu.randomMapShort')}</span>
      )}
    </button>
  );
}

/** The window: every land as a card on the left, the focused one in full on the right. */
function MapPicker({ value, sides, onChoose, onClose }: { value: string; sides: number; onChoose: (id: string) => void; onClose: () => void }) {
  const [focus, setFocus] = useState(value);
  const gridRef = useRef<HTMLDivElement>(null);
  // Open on the chosen land, with the keyboard on it.
  useEffect(() => {
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-choice="${value}"]`)?.focus();
  }, []);
  // Escape closes the window only, not the skirmish screen behind it.
  useEffect(() => {
    const onKey = (ev: globalThis.KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      ev.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);
  // Arrow keys move through the cards (up and down by a row), Enter chooses.
  const onKey = (ev: KeyboardEvent<HTMLButtonElement>) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      onChoose(focus);
      return;
    }
    const grid = gridRef.current;
    if (!grid) return;
    const cols = Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length);
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[ev.key];
    if (step === undefined) return;
    ev.preventDefault();
    const next = CHOICES[Math.min(Math.max(CHOICES.indexOf(focus) + step, 0), CHOICES.length - 1)]!;
    setFocus(next);
    grid.querySelector<HTMLButtonElement>(`[data-choice="${next}"]`)?.focus();
  };
  return (
    <div
      className="tow-mpick-scrim"
      data-testid="map-picker"
      onPointerDown={(ev) => {
        if (ev.target === ev.currentTarget) onClose();
      }}
    >
      <div className="tow-mpick" role="dialog" aria-modal="true" aria-labelledby="tow-mpick-title">
        {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
          <FrameCorner key={c} className={`tow-home-corner tow-home-corner-${c}`} />
        ))}
        <header className="tow-mpick-head">
          <h2 id="tow-mpick-title" className="tow-mpick-title">
            <MenuGlyph id="map" className="tow-icon tow-mpick-title-icon" />
            {t('menu.mapPickerTitle')}
          </h2>
          <span className="tow-mpick-count">{t('menu.mapCount', { count: LAND_IDS.length, value: formatNumber(LAND_IDS.length) })}</span>
          <button type="button" className="tow-mpick-close" data-testid="map-picker-close" aria-label={t('hud.close')} title={t('hud.close')} onClick={onClose}>
            <ActionIcon id="close" />
          </button>
        </header>
        <div className="tow-mpick-body">
          <div ref={gridRef} className="tow-mpick-grid" role="radiogroup" aria-label={t('menu.map')}>
            {CHOICES.map((id) => (
              <Choice key={id} id={id} focused={id === focus} chosen={id === value} onFocus={() => setFocus(id)} onChoose={() => onChoose(id)} onKey={onKey} />
            ))}
          </div>
          <aside className="tow-mpick-detail" data-testid="map-picker-detail">
            <LandArt id={focus} className="tow-mpick-hero" />
            <h3 className="tow-mpick-detail-name" data-testid="map-picker-name">
              {nameOf(focus)}
            </h3>
            <LandFacts id={focus} sides={sides} prefix="map-picker" />
          </aside>
        </div>
        <footer className="tow-mpick-foot">
          <span className="tow-mpick-tip">{t('menu.mapPickerTip')}</span>
          <button type="button" className="tow-mpick-cancel" data-testid="map-picker-cancel" onClick={onClose}>
            {t('hud.cancel')}
          </button>
          <button type="button" className="tow-menu-primary tow-mpick-choose" data-testid="map-picker-choose" onClick={() => onChoose(focus)}>
            {focus === RANDOM_MAP ? t('menu.mapChooseRandom') : t('menu.mapChoose')}
          </button>
        </footer>
      </div>
    </div>
  );
}

/** The skirmish screen's land card: the chosen land drawn large, its character and size; it opens the window. */
export function MapCard({ map, sides, onChange }: { map: string; sides: number; onChange: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const changeRef = useRef<HTMLButtonElement>(null);
  const close = (): void => {
    setOpen(false);
    changeRef.current?.focus();
  };
  return (
    <section className="tow-menu-card tow-mapcard" data-testid="menu-map">
      <div className="tow-mapcard-head">
        <h2 className="tow-menu-h2">
          <MenuGlyph id="map" className="tow-icon tow-menu-h2-icon" />
          {t('menu.map')}
        </h2>
        <button ref={changeRef} type="button" className="tow-mapcard-change" data-testid="menu-map-change" onClick={() => setOpen(true)}>
          {t('menu.mapChange')}
          <svg viewBox="0 0 48 48" className="tow-icon tow-mapcard-change-icon" aria-hidden="true" focusable="false">
            <path d="M20 12l12 12-12 12" />
          </svg>
        </button>
      </div>
      <button type="button" className="tow-mapcard-view" data-testid="menu-map-open" title={t('menu.mapOpen')} aria-label={t('menu.mapOpen')} onClick={() => setOpen(true)}>
        <LandArt id={map} className="tow-mapcard-art" />
        <span className="tow-mapcard-name" data-testid="menu-map-name">
          {nameOf(map)}
        </span>
      </button>
      <LandFacts id={map} sides={sides} prefix="menu-map" />
      {open && (
        <MapPicker
          value={map}
          sides={sides}
          onClose={close}
          onChoose={(id) => {
            onChange(id);
            close();
          }}
        />
      )}
    </section>
  );
}
