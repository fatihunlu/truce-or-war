/**
 * City-states on the screen (decision 0093): the window about one, their
 * strip in the diplomacy window, and the choice of how many on the skirmish
 * screen. Everything shown comes from the digest and the content tables.
 */
import { useState, type CSSProperties, type ReactNode } from 'react';
import { AGES, CITY_STATE, CITY_STATES } from '@truce-or-war/content';
import { TICK_RATE, type CityStateInfo, type DigestMessage } from '@truce-or-war/protocol';
import { cityStatePicture } from './city-state-pictures.js';
import { FRIEND_MARK, cityStateName, cityStatePlan, powerText, stateStatus, type StateStatus } from './city-state-ui.js';
import { DipEmblem, type DipEmblemId } from './diplomacy-icons.js';
import { gaugePercent } from './diplomacy-view.js';
import { TreeMark } from './field-icons.js';
import { gameStore, hudActions } from './game-store.js';
import { formatNumber, t } from './i18n/index.js';
import { ResourceIcon } from './icons.js';
import { clock, sideTitle } from './match-text.js';
import { AgeIcon, MenuGlyph } from './menu-icons.js';
import { ModalClose } from './modal.js';

const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;
const colorOf = (kind: number): CSSProperties => ({ '--city': hex(CITY_STATES[kind]?.color ?? 0xffffff) }) as CSSProperties;

/** The card's colour and the seal's emblem for each way it can stand to the player. */
const STANCE: Record<StateStatus, { card: string; emblem: DipEmblemId; tone: string }> = {
  unknown: { card: 'tow-dip-neutral', emblem: 'neutral', tone: 'neutral' },
  free: { card: 'tow-dip-neutral', emblem: 'neutral', tone: 'neutral' },
  friend: { card: 'tow-dip-alliance', emblem: 'alliance', tone: 'alliance' },
  war: { card: 'tow-dip-war', emblem: 'war', tone: 'war' },
  yours: { card: 'tow-dip-alliance', emblem: 'alliance', tone: 'alliance' },
  held: { card: 'tow-dip-neutral', emblem: 'neutral', tone: 'neutral' },
};

function statusText(e: DigestMessage, s: CityStateInfo): string {
  return t(`cityStates.status.${stateStatus(s, e.player)}`, { side: sideTitle(e, s.holder) });
}

/** The city's own shield: its walls on its colour on the map. */
function CityShield({ kind, small }: { kind: number; small?: boolean }) {
  return (
    <span className={small ? 'tow-cs-shield tow-cs-shield-sm' : 'tow-cs-shield'} style={colorOf(kind)}>
      <MenuGlyph id="cityState" className="tow-icon tow-cs-glyph" />
    </span>
  );
}

function Fact({ label, value, hint, testId, children }: { label: string; value: string; hint?: string; testId: string; children?: ReactNode }) {
  return (
    <span className="tow-dip-fact" title={hint}>
      {children}
      <span className="tow-dip-fact-label">{label}</span>
      <span className="tow-dip-fact-value" data-testid={testId}>{value}</span>
    </span>
  );
}

/** The power, whole and as a friend's share, with a mark on the one the player has. */
function Powers({ s }: { s: CityStateInfo }) {
  return (
    <div className="tow-cs-powers" data-testid="city-state-power">
      {(['holder', 'friend'] as const).map((tie) => (
        <div key={tie} className={s.tie === tie ? 'tow-cs-power is-ours' : 'tow-cs-power'}>
          <span className="tow-cs-power-head">
            {t(tie === 'holder' ? 'cityStates.whole' : 'cityStates.share')}
            {s.tie === tie && (
              <span className="tow-cs-have" data-testid="city-state-have">
                <TreeMark id="check" className="tow-icon tow-tree-mark" />
                {t('cityStates.have')}
              </span>
            )}
          </span>
          <span>{powerText(s.kind, tie)}</span>
        </div>
      ))}
    </div>
  );
}

/** How the player stands with a free city: the gauge of the nations, with the mark a friendship begins at. */
function Standing({ s }: { s: CityStateInfo }) {
  const at = formatNumber(CITY_STATE.friendAt);
  return (
    <div className="tow-dip-trust" title={t('cityStates.standingHint', { value: at })}>
      <div className="tow-dip-trust-head">
        <span className="tow-cs-standing-label">{t('cityStates.standing')}</span>
        <span className="tow-dip-trust-value" data-testid="city-state-standing">{formatNumber(s.standing)}</span>
      </div>
      <div className="tow-dip-gauge" style={{ '--at': `${gaugePercent(s.standing)}%`, '--friend': `${FRIEND_MARK}%` } as CSSProperties}>
        <span className="tow-dip-gauge-mid" />
        <span className="tow-cs-gauge-friend" />
        <span className="tow-dip-gauge-mark" />
      </div>
      <div className="tow-cs-gauge-note">{t('cityStates.friendMark', { value: at })}</div>
    </div>
  );
}

function Tile({ id, emblem, label, note, title, tone, disabled, armed, onClick }: { id: string; emblem: DipEmblemId; label: string; note: ReactNode; title: string; tone: 'good' | 'plain' | 'danger'; disabled?: boolean; armed?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`tow-dip-tile tow-dip-tile-${tone}${armed ? ' tow-dip-tile-armed' : ''}`} data-testid={id} disabled={disabled} title={title} onClick={onClick}>
      <span className={`tow-tt-medal tow-tt-medal-sm tow-dip-tone-${emblem}`}>
        <DipEmblem id={emblem} />
      </span>
      <span className="tow-dip-tile-label">{label}</span>
      <span className="tow-dip-tile-note">{note}</span>
    </button>
  );
}

const WEALTH = 'wealth';

/** What a gift costs, or why none can be sent now. */
function giftNote(s: CityStateInfo): ReactNode {
  if (s.giftCode === 'gift.wait') return t('cityStates.giftWait', { seconds: formatNumber(s.giftWait) });
  if (s.giftCode !== 'ok' && s.giftCode !== 'gift.cannotAfford') return t(s.giftCode);
  return (
    <>
      <span className="tow-cs-price">
        <ResourceIcon id={WEALTH} />
        {formatNumber(Math.max(...s.giftPrice))}
      </span>
      {s.giftCode === 'ok' ? t('cityStates.giftEffect', { value: formatNumber(CITY_STATE.giftStanding) }) : t(s.giftCode)}
    </>
  );
}

/** A picture beside words that say the same needs no text of its own. */
const DECORATION = '';

function CityPicture({ id }: { id: string }) {
  const src = cityStatePicture(id);
  return src ? <img className="tow-cs-picture" src={src} alt={DECORATION} draggable={false} data-testid="city-state-picture" /> : null;
}

/** A gift, war (asked twice) and a look at the city. */
function Actions({ s }: { s: CityStateInfo }) {
  const [armed, setArmed] = useState(false);
  const war = s.warCode === 'ok';
  return (
    <div className="tow-dip-actions" onMouseLeave={() => setArmed(false)}>
      <Tile
        id="city-state-gift"
        emblem="trade"
        tone="good"
        label={t('cityStates.gift')}
        note={giftNote(s)}
        title={t('cityStates.giftHint', { value: formatNumber(CITY_STATE.giftStanding) })}
        disabled={s.giftCode !== 'ok'}
        onClick={() => hudActions.sendGift?.(s.side)}
      />
      <Tile
        id={armed ? 'city-state-war-confirm' : 'city-state-war'}
        emblem="war"
        tone="danger"
        label={t(armed ? 'cityStates.warConfirm' : 'cityStates.war')}
        note={war ? (s.tie === 'friend' ? t('cityStates.warEffect') : '') : t(s.war ? 'cityStates.status.war' : s.warCode)}
        title={t('cityStates.warHint')}
        disabled={!war}
        armed={armed && war}
        onClick={() => {
          if (armed) hudActions.declareWar?.(s.side);
          setArmed(!armed);
        }}
      />
      <Look s={s} />
    </div>
  );
}

function Look({ s }: { s: CityStateInfo }) {
  return <Tile id="city-state-look" emblem="neutral" tone="plain" label={t('cityStates.goTo')} note="" title={t('cityStates.goTo')} disabled={!s.found} onClick={() => hudActions.focus?.(s.tileX + 0.5, s.tileY + 0.5)} />;
}

/** The window about one city-state: who it is, what it gives, how strong it is, and what can be done about it. */
export function CityStateWindow({ e, s }: { e: DigestMessage; s: CityStateInfo }) {
  const status = stateStatus(s, e.player);
  const stance = STANCE[status];
  const kind = CITY_STATES[s.kind]!;
  const age = AGES[s.age] ?? AGES[0]!;
  const free = s.found && s.holder === s.side;
  return (
    <div className="tow-modal tow-dip tow-side-view tow-cs" data-testid="city-state-window">
      <div className="tow-modal-head">
        <span className="tow-side-unit">
          <CityShield kind={s.kind} />
          <span className="tow-side-unit-text">
            <span className="tow-panel-title" data-testid="city-state-name">{cityStateName(s.kind)}</span>
            <span className="tow-side-unit-sub">{t('cityStates.of')}</span>
          </span>
        </span>
        <button type="button" className="tow-action tow-side-all" data-testid="city-state-all" onClick={() => gameStore.setState({ modal: 'diplomacy' })}>
          {t('sideView.allNations')}
        </button>
        <ModalClose testId="close-city-state" />
      </div>
      <article className={`tow-dip-card ${stance.card}`}>
        <header className="tow-dip-head">
          <CityPicture id={kind.id} />
          <p className="tow-cs-desc">{t(kind.descKey)}</p>
          <span className="tow-dip-seal" data-testid="city-state-status">
            <span className={`tow-tt-medal tow-dip-tone-${stance.tone}`}>
              <DipEmblem id={stance.emblem} />
            </span>
            <span className="tow-dip-seal-text">{statusText(e, s)}</span>
          </span>
        </header>

        <Powers s={s} />

        {free && (
          <div className="tow-dip-facts tow-cs-facts">
            <Fact label={t('score.age')} value={t(`age.${age.id}.short`)} hint={t('hud.sideAge', { age: t(age.nameKey) })} testId="city-state-age">
              <AgeIcon id={age.id} className={`tow-icon tow-dip-fact-icon tow-age-${age.id}`} />
            </Fact>
            <Fact label={t('cityStates.guards')} value={s.guards < 0 ? formatNumber(s.guardsFull) : t('hud.hpValue', { hp: formatNumber(s.guards), max: formatNumber(s.guardsFull) })} hint={t('cityStates.guardsHint')} testId="city-state-guards" />
            <Fact label={t('cityStates.towers')} value={formatNumber(s.towersFull)} testId="city-state-towers" />
          </div>
        )}

        {free && !s.war && <Standing s={s} />}
        {free && s.war && (
          <div className="tow-dip-talks tow-dip-talks-no" data-testid="city-state-peace">
            <TreeMark id="hourglass" className="tow-icon tow-tree-mark" />
            {t('cityStates.peaceIn', { time: clock(s.peaceSeconds * TICK_RATE) })}
          </div>
        )}
        {status === 'yours' && <div className="tow-hint">{t(s.tie === 'holder' ? 'cityStates.wholeNote' : 'cityStates.settling')}</div>}
        {free && s.besieged && <div className="tow-hint tow-short">{t('cityStates.besieged')}</div>}
        {s.friends.length > 0 && <div className="tow-hint">{t('cityStates.friends', { sides: s.friends.map((p) => sideTitle(e, p)).join(', ') })}</div>}
        {free && <div className="tow-hint">{t('cityStates.howTo')}</div>}

        {free ? <Actions s={s} /> : s.found && (
          <div className="tow-dip-actions">
            <Look s={s} />
          </div>
        )}
      </article>
    </div>
  );
}

/** The city-states the player has found, in the diplomacy window: each a button to its own window. */
export function CityStateStrip({ e }: { e: DigestMessage }) {
  if (e.cityStates.length === 0) return null;
  const known = e.cityStates.filter((s) => s.found || s.holder === e.player);
  const hidden = e.cityStates.length - known.length;
  return (
    <section className="tow-cs-strip" data-testid="city-states">
      <div className="tow-cs-strip-head">
        <span className="tow-match-label">{t('cityStates.title')}</span>
        <span className="tow-hint">{hidden > 0 ? t('cityStates.unfound', { count: hidden, value: formatNumber(hidden) }) : t('cityStates.hint')}</span>
      </div>
      {known.length > 0 && (
        <div className="tow-cs-rows">
          {known.map((s) => (
            <button key={s.side} type="button" className={`tow-cs-row is-${stateStatus(s, e.player)}`} data-testid={`city-state-${CITY_STATES[s.kind]!.id}`} title={powerText(s.kind, 'holder')} onClick={() => gameStore.setState({ modal: 'side', sideView: { player: s.side, kind: -1 } })}>
              <CityShield kind={s.kind} small />
              <span className="tow-cs-row-text">
                <span className="tow-cs-row-name">{cityStateName(s.kind)}</span>
                <span className="tow-cs-row-status">{statusText(e, s)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/** The skirmish screen's card: how many city-states per player, and what that comes to on the chosen land. */
export function CityStateChoice({ map, players, value, onChange }: { map: string; players: number; value: number; onChange: (n: number) => void }) {
  const plan = cityStatePlan(map, players, value);
  const total = t('cityStates.total', { count: plan.total, value: formatNumber(plan.total) });
  return (
    <section className="tow-menu-card" data-testid="menu-city-states">
      <h2 className="tow-menu-h2">
        <MenuGlyph id="cityState" className="tow-icon tow-menu-h2-icon" />
        {t('cityStates.title')}
      </h2>
      <div className="tow-levels">
        <div className="tow-levels-track tow-cs-track" role="radiogroup" aria-label={t('cityStates.title')}>
          {CITY_STATE.perPlayer.map((n) => {
            const over = n > plan.max;
            return (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={n === plan.each}
                disabled={over}
                className={n === plan.each ? 'tow-level tow-level-on' : 'tow-level'}
                data-testid={`menu-city-states-${n}`}
                title={over ? t(plan.max === 0 ? 'cityStates.landNone' : 'cityStates.landMax', { n: formatNumber(plan.max) }) : undefined}
                onClick={() => onChange(n)}
              >
                <span className="tow-level-name">{n === 0 ? t('cityStates.none') : t('cityStates.each', { n: formatNumber(n) })}</span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="tow-format-desc" data-testid="menu-city-states-total">
        {plan.max === 0 ? t('cityStates.landNone') : plan.total === 0 ? t('cityStates.off') : plan.upTo ? t('cityStates.upTo', { value: formatNumber(plan.total) }) : total}
      </p>
      {plan.where && <p className="tow-format-desc">{t(plan.where)}</p>}
      <p className="tow-format-desc">{t('cityStates.hint')}</p>
    </section>
  );
}
