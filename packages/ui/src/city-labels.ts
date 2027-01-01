/**
 * The names of city-states over their cities (decision 0093): one small DOM
 * label each, under the HUD, moved with the camera every frame. Plain DOM,
 * not React, since they follow the scene and not the digest.
 */
import { CITY_STATES } from '@truce-or-war/content';
import type { CityStateInfo } from '@truce-or-war/protocol';
import { cityStateName, stateStatus } from './city-state-ui.js';

/** A name stands this far below the middle of its city, clear of its City Center (tiles). */
const BELOW = 3.9;
/** Names this far outside the window are not moved (px). */
const MARGIN = 80;

export type Project = (x: number, z: number) => { x: number; y: number; inFront: boolean };

export class CityLabels {
  private readonly root: HTMLElement;
  private readonly labels = new Map<number, { el: HTMLElement; x: number; z: number; at: string | null }>();

  /** The names go in front of the scene and behind `hud`. */
  constructor(hud: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'tow-cs-names';
    this.root.dataset['testid'] = 'city-names';
    hud.before(this.root);
  }

  /** On every digest: a name for each city-state found, in the words and colour of how it stands to the player. */
  set(states: readonly CityStateInfo[], player: number): void {
    for (const s of states) {
      if (!s.found) continue;
      let label = this.labels.get(s.side);
      if (!label) {
        const el = document.createElement('span');
        el.dataset['testid'] = `city-name-${CITY_STATES[s.kind]?.id ?? ''}`;
        el.style.setProperty('--city', `#${(CITY_STATES[s.kind]?.color ?? 0xffffff).toString(16).padStart(6, '0')}`);
        this.root.append(el);
        // Not placed yet, so the first frame hides it if its city is out of the window.
        label = { el, x: 0, z: 0, at: null };
        this.labels.set(s.side, label);
      }
      label.x = s.tileX + 0.5;
      label.z = s.tileY + 0.5 + BELOW;
      const name = cityStateName(s.kind);
      if (label.el.textContent !== name) label.el.textContent = name;
      const look = `tow-cs-name is-${stateStatus(s, player)}`;
      if (label.el.className !== look) label.el.className = look;
    }
  }

  /** On every frame. */
  place(project: Project, width: number, height: number): void {
    for (const label of this.labels.values()) {
      const p = project(label.x, label.z);
      const seen = p.inFront && p.x > -MARGIN && p.x < width + MARGIN && p.y > -MARGIN && p.y < height + MARGIN;
      const at = seen ? `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)` : '';
      if (at === label.at) continue;
      label.at = at;
      label.el.hidden = !seen;
      label.el.style.transform = at;
    }
  }
}
