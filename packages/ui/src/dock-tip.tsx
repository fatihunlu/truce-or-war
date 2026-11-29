/**
 * Shared pieces for the bottom docks: a tooltip anchored above a tile and kept inside the dock,
 * a cost line with resource icons, and a fact list.
 */
import { useRef, useState, type ReactNode } from 'react';
import { RESOURCES, resourceNameKey } from '@truce-or-war/content';
import { formatNumber, t } from './i18n/index.js';
import { ResourceIcon } from './icons.js';
import { pricedResources, type Fact } from './build-facts.js';

export const TIP_WIDTH = 288;

/** Where a tooltip sits on screen: fixed, so a dock that scrolls never clips it. */
export interface TipAt {
  /** Viewport left edge, px. */
  readonly x: number;
  /** Distance from the viewport bottom to the tooltip's bottom edge, px. */
  readonly bottom: number;
}

export interface DockTip<K> {
  readonly host: React.RefObject<HTMLDivElement | null>;
  readonly tip: ({ readonly key: K } & TipAt) | null;
  show(key: K, el: HTMLElement): void;
  hide(): void;
}

/** Tracks which tile is hovered or focused and where its tooltip should sit inside the dock. */
export function useDockTip<K>(): DockTip<K> {
  const host = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<({ key: K } & TipAt) | null>(null);
  return {
    host,
    tip,
    show(key, el) {
      const h = host.current;
      if (!h) return;
      const hostRect = h.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      // Centred over the tile, kept inside the dock's width, just above the dock.
      const dock = h.closest('.tow-dock')?.getBoundingClientRect() ?? hostRect;
      const centre = r.left + r.width / 2;
      const x = Math.max(dock.left, Math.min(centre - TIP_WIDTH / 2, dock.right - TIP_WIDTH));
      setTip({ key, x, bottom: window.innerHeight - dock.top + 10 });
    },
    hide() {
      setTip(null);
    },
  };
}

export function affordable(stock: readonly number[], price: readonly number[]): boolean {
  return price.every((p, i) => (stock[i] ?? 0) >= p);
}

/** Translate a fact, formatting numbers and resolving nested name keys. */
export function factText(f: Fact): string {
  const params: Record<string, string> = {};
  for (const [name, value] of Object.entries(f.params ?? {})) {
    if (typeof value === 'number') params[name] = formatNumber(value);
    else if (name === 'resource' || name === 'class' || name === 'age') params[name] = t(value);
    else if (name === 'units' || name === 'targets') params[name] = value.split('|').map((k) => t(k)).join(', ');
    else params[name] = value;
  }
  return t(f.key, params);
}

export function TipFrame({ at, children, testId }: { at: TipAt; children: ReactNode; testId: string }) {
  return (
    <div className="tow-tip" style={{ left: at.x, bottom: at.bottom, width: TIP_WIDTH }} role="tooltip" data-testid={testId}>
      {children}
    </div>
  );
}

export function TipHead({ icon, name, kicker }: { icon: ReactNode; name: string; kicker: string }) {
  return (
    <div className="tow-tip-head">
      {icon}
      <div>
        <div className="tow-tip-name">{name}</div>
        <div className="tow-tip-cat">{kicker}</div>
      </div>
    </div>
  );
}

/** Full cost line for a tooltip: icon, name and amount per resource, with the stock shown where it falls short. */
export function TipCost({ price, stock }: { price: readonly number[]; stock: readonly number[] }) {
  return (
    <div className="tow-tip-cost">
      {pricedResources(price).map((i) => {
        const have = stock[i] ?? 0;
        const need = price[i]!;
        return (
          <span key={RESOURCES[i]} className={have >= need ? 'tow-tip-cost-item' : 'tow-tip-cost-item tow-short'}>
            <ResourceIcon id={RESOURCES[i]!} />
            <span>{t(resourceNameKey(RESOURCES[i]!))} {formatNumber(need)}</span>
            {have < need && <span className="tow-tip-have">{t('build.have', { have: formatNumber(have) })}</span>}
          </span>
        );
      })}
    </div>
  );
}

export function TipFacts({ facts }: { facts: readonly Fact[] }) {
  return (
    <ul className="tow-tip-facts">
      {facts.map((f) => (
        <li key={f.key}>{factText(f)}</li>
      ))}
    </ul>
  );
}

/** Compact price for a tile: resource icon and amount, red where the stock falls short. */
export function TilePrice({ price, stock }: { price: readonly number[]; stock: readonly number[] }) {
  return (
    <span className="tow-tile-price">
      {pricedResources(price).map((r) => (
        <span key={RESOURCES[r]} className={(stock[r] ?? 0) >= price[r]! ? undefined : 'tow-short'} title={t(resourceNameKey(RESOURCES[r]!))}>
          <ResourceIcon id={RESOURCES[r]!} />
          {formatNumber(price[r]!)}
        </span>
      ))}
    </span>
  );
}
