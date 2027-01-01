/**
 * The Great Work in the HUD (decision 0092): the window where one of the
 * nation's three is chosen, its state in the building dock, and the words
 * the match panel, the event feed and the result screen use for it.
 * Everything shown comes from the digest and the content tables.
 */
import { BUILDING_KINDS, ECONOMY, GREAT_WORK_KIND, VICTORY, greatWork, greatWorksOf, type GreatWork } from '@truce-or-war/content';
import { TICK_RATE, type BuildingInfo, type BuildOption, type DigestMessage } from '@truce-or-war/protocol';
import { TipCost, affordable } from './dock-tip.js';
import { gameStore, hudActions } from './game-store.js';
import { greatWorkPicture } from './great-work-pictures.js';
import { ownNation, sideNation } from './hero-ui.js';
import { formatNumber, t } from './i18n/index.js';
import { BuildingIcon } from './icons.js';
import { clock, isOurs } from './match-text.js';
import { ModalClose } from './modal.js';

const KIND = BUILDING_KINDS[GREAT_WORK_KIND]!;

/** The picture says nothing its name beside it does not: an empty description keeps screen readers to the name. */
const DECORATION = '';

/** Seconds it takes to build with every builder that can work on it. */
export const GREAT_WORK_SECONDS = Math.ceil(KIND.buildTicks / ECONOMY.maxBuilders / TICK_RATE);

/** The name of a side's Great Work. */
export function greatWorkName(e: Pick<DigestMessage, 'sides'>, owner: number, choice: number): string {
  return t(greatWork(sideNation(e, owner), choice).nameKey);
}

/** Less time is left than building one and keeping it standing take, so it can no longer win. */
export function tooLateFor(e: Pick<DigestMessage, 'tick' | 'match'>): boolean {
  return e.tick + GREAT_WORK_SECONDS * TICK_RATE + e.match.greatWorkNeedSeconds * TICK_RATE > e.match.timeLimitTicks;
}

/** Why none can be begun now, as a translation key and its parameters; null when one can. */
export function greatWorkBar(option: BuildOption | undefined, stock: readonly number[], age: string): { key: string; params?: Record<string, string> } | null {
  if (!option) return { key: 'place.victoryOff' };
  if (option.code === 'place.age') return { key: 'build.needsAge', params: { age } };
  if (option.code !== 'ok') return { key: 'build.haveWork' };
  return affordable(stock, option.price) ? null : { key: 'build.cannotAfford' };
}

export function GreatWorkPicture({ work, className }: { work: GreatWork; className?: string }) {
  const src = greatWorkPicture(work.id);
  return src ? <img className={className} src={src} alt={DECORATION} loading="lazy" draggable={false} /> : <BuildingIcon id="great_work" className={`tow-icon ${className ?? ''}`} />;
}

/** The window with the nation's three works. Choosing one closes it and asks for a place on the map. */
export function GreatWorkPicker({ e }: { e: DigestMessage }) {
  const option = e.build.find((b) => b.building === GREAT_WORK_KIND);
  const age = t(`age.${KIND.age}.name`);
  const bar = greatWorkBar(option, e.stock, age);
  return (
    <div className="tow-modal tow-modal-works" role="dialog" aria-modal="true" aria-label={t('greatWork.pick')} data-testid="great-work-picker">
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('greatWork.pick')}</span>
        <ModalClose testId="close-great-work" />
      </div>
      <div className="tow-greats">
        {greatWorksOf(ownNation(e)).map((work, choice) => (
          <article key={work.id} className={bar ? 'tow-great-card is-closed' : 'tow-great-card'}>
            <span className="tow-great-frame">
              <GreatWorkPicture work={work} className="tow-great-picture" />
            </span>
            <h3 className="tow-great-name">{t(work.nameKey)}</h3>
            <p className="tow-great-desc">{t(work.descKey)}</p>
            <button
              type="button"
              className="tow-primary-sm tow-great-pick"
              data-testid={`great-work-${choice}`}
              disabled={bar !== null}
              onClick={() => {
                gameStore.setState({ modal: null });
                hudActions.startPlacing?.(GREAT_WORK_KIND, choice);
              }}
            >
              {t('greatWork.place')}
            </button>
          </article>
        ))}
      </div>
      <div className="tow-greats-terms">
        <div className="tow-greats-term">
          <span className="tow-greats-label">{t('greatWork.price')}</span>
          {option && <TipCost price={option.price} stock={e.stock} />}
        </div>
        <div className="tow-greats-term">
          <span className="tow-greats-label">{t('greatWork.time')}</span>
          <span>{t('greatWork.timeValue', { seconds: formatNumber(GREAT_WORK_SECONDS), count: formatNumber(ECONOMY.maxBuilders) })}</span>
        </div>
        <div className="tow-greats-term">
          <span className="tow-greats-label">{t('greatWork.wins')}</span>
          <span>{t('greatWork.winsValue', { minutes: formatNumber(VICTORY.greatWorkHoldTicks / TICK_RATE / 60) })}</span>
        </div>
      </div>
      {bar && <div className="tow-greats-bar tow-short" data-testid="great-work-closed">{t(bar.key, bar.params)}</div>}
      {!bar && tooLateFor(e) && <div className="tow-greats-bar tow-short" data-testid="great-work-late">{t('build.tooLate')}</div>}
      <div className="tow-hint">{t('greatWork.warn')}</div>
      <div className="tow-hint">{t('greatWork.pickHint')}</div>
    </div>
  );
}

/** The inspected Great Work in the dock: which one it is, and its countdown once it stands. */
export function GreatWorkSection({ b, e }: { b: BuildingInfo; e: DigestMessage }) {
  const g = b.greatWork;
  if (!g) return null;
  const work = greatWork(sideNation(e, b.owner), g.choice);
  const mine = b.owner === e.player;
  const ours = isOurs(e, b.owner);
  return (
    <div className="tow-great-dock" data-testid="great-work">
      <div className="tow-hint">{t(work.descKey)}</div>
      {b.complete && e.match.winner < 0 && (
        <>
          <div className={ours ? 'tow-row tow-ok' : 'tow-row tow-short'} data-testid="great-work-left">
            {t('greatWork.left', { time: clock(Math.max(0, g.needSeconds - g.seconds) * TICK_RATE) })}
          </div>
          <div className="tow-bar">
            <span className={ours ? 'tow-bar-fill' : 'tow-bar-fill tow-bar-low'} style={{ width: `${g.needSeconds > 0 ? Math.min(100, (g.seconds * 100) / g.needSeconds) : 0}%` }} />
          </div>
        </>
      )}
      {mine && b.complete && tooLateForNow(e, g) && <div className="tow-hint">{t('build.tooLate')}</div>}
    </div>
  );
}

/** A finished one whose count cannot end before the match does. */
function tooLateForNow(e: DigestMessage, g: { seconds: number; needSeconds: number }): boolean {
  return e.match.winner < 0 && e.tick + (g.needSeconds - g.seconds) * TICK_RATE > e.match.timeLimitTicks;
}

/** One line per Great Work for the match panel: whose it is, how far it has come, and a button to its place. */
export function GreatWorkRows({ e, side }: { e: DigestMessage; side: (player: number) => string }) {
  const need = e.match.greatWorkNeedSeconds;
  return (
    <>
      {e.match.greatWorks.map((g) => {
        const mine = g.owner === e.player;
        const ours = isOurs(e, g.owner);
        const done = g.builtMilli >= 1000;
        const work = greatWorkName(e, g.owner, g.choice);
        const text = t(done ? (mine ? 'victory.workMine' : 'victory.workOther') : mine ? 'victory.workMineBuilding' : 'victory.workOtherBuilding', { side: side(g.owner), work });
        const share = done ? (need > 0 ? (g.seconds * 100) / need : 0) : g.builtMilli / 10;
        return (
          <div key={g.handle} data-testid={`great-work-${g.owner}`}>
            <div className={ours ? 'tow-row tow-ok' : 'tow-row tow-short'}>
              {g.tileX >= 0 ? (
                <button type="button" className="tow-great-goto" title={t('victory.goTo')} onClick={() => hudActions.focus?.(g.tileX + 0.5, g.tileY + 0.5)}>
                  <span className="tow-feed-pin" aria-hidden="true" />
                  <span>{text}</span>
                </button>
              ) : (
                <span>{text}</span>
              )}
              {done && <span className="tow-capital-left">{clock(Math.max(0, need - g.seconds) * TICK_RATE)}</span>}
            </div>
            <div className="tow-bar tow-bar-thin">
              <span className={done ? (ours ? 'tow-bar-fill' : 'tow-bar-fill tow-bar-low') : 'tow-bar-fill tow-bar-build'} style={{ width: `${Math.min(100, share)}%` }} />
            </div>
          </div>
        );
      })}
    </>
  );
}
