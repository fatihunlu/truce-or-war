/**
 * The diplomacy window (decision 0066): one card per other side, side by
 * side. Each card shows the side's flag and nation, its stance as a seal,
 * what it brings (age, land, score), how it feels toward you on a gauge,
 * the talks under way, and three action slots that never move: war or
 * peace, alliance or its end, trade or its end. Each action says what it
 * does, from content, or why it cannot be done now.
 *
 * The side window (decision 0071) opens on a click on another side's unit:
 * the unit at the top, then the same card for its side alone.
 */
import { useState, type CSSProperties } from 'react';
import { AGES, NATIONS, unitForm } from '@truce-or-war/content';
import type { DigestMessage, SideInfo } from '@truce-or-war/protocol';
import { unitTitleKey } from './hero-ui.js';
import { NationPowers } from './nation-ui.js';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';
import { AgeIcon, NationFlag } from './menu-icons.js';
import { IntelFacts } from './faith-ui.js';
import { ActionIcon, UnitIcon } from './icons.js';
import { ModalClose } from './modal.js';
import { CityStateStrip, CityStateWindow } from './CityStates.js';
import { cityStateOfSide } from './city-state-ui.js';
import { TreeMark } from './field-icons.js';
import { DipEmblem, type DipEmblemId } from './diplomacy-icons.js';
import { actionEffect, actionSlots, gaugePercent, landShare, moodOf, stanceOf, standing, type ActionKind, type ActionSlot, type Stance } from './diplomacy-view.js';

/** A signed number with a true minus sign. */
function signed(n: number): string {
  return n > 0 ? `+${formatNumber(n)}` : n < 0 ? `−${formatNumber(-n)}` : formatNumber(0);
}

const STANCE_EMBLEM: Record<Stance, DipEmblemId> = { war: 'war', alliance: 'alliance', neutral: 'neutral', teammate: 'alliance' };
const STANCE_TEXT: Record<Stance, string> = { war: 'diplomacy.war', alliance: 'diplomacy.alliance', neutral: 'diplomacy.neutral', teammate: 'diplomacy.teammate' };

const ACTION: Record<ActionKind, { label: string; confirm?: string; hint: string; emblem: DipEmblemId; testId: string; confirmTestId?: string }> = {
  declareWar: { label: 'diplomacy.declareWar', confirm: 'diplomacy.confirm', hint: 'diplomacy.neutralHint', emblem: 'war', testId: 'declare-war', confirmTestId: 'confirm-war' },
  peace: { label: 'diplomacy.proposePeace', hint: 'diplomacy.peaceHint', emblem: 'peace', testId: 'propose-peace' },
  alliance: { label: 'diplomacy.proposeAlliance', hint: 'diplomacy.allianceHint', emblem: 'alliance', testId: 'propose-alliance' },
  breakAlliance: { label: 'diplomacy.breakAlliance', confirm: 'diplomacy.confirmBreak', hint: 'diplomacy.breakHint', emblem: 'breakAlliance', testId: 'break-alliance', confirmTestId: 'confirm-break' },
  trade: { label: 'diplomacy.proposeTrade', hint: 'diplomacy.tradeHint', emblem: 'trade', testId: 'propose-trade' },
  cancelTrade: { label: 'diplomacy.cancelTrade', hint: 'diplomacy.cancelTradeHint', emblem: 'cancelTrade', testId: 'cancel-trade' },
};

/** What an action does, in one short line. */
function effectLine(kind: ActionKind): string {
  const e = actionEffect(kind);
  const parts = [t('diplomacy.effect.relation', { n: signed(e.relation) })];
  if (e.others !== undefined) parts.push(t('diplomacy.effect.others', { n: signed(e.others) }));
  if (e.wealthPerMin !== undefined) parts.unshift(t('diplomacy.effect.wealth', { n: signed(e.wealthPerMin) }));
  return parts.join(' · ');
}

function run(kind: ActionKind, p: number): void {
  if (kind === 'declareWar') hudActions.declareWar?.(p);
  else if (kind === 'breakAlliance') hudActions.breakAlliance?.(p);
  else if (kind === 'cancelTrade') hudActions.cancelTrade?.(p);
  else hudActions.propose?.(p, kind);
}

/** One action slot: an emblem, the action and what it does, or why not. A second click confirms war and betrayal. */
function ActionTile({ slot, player, armed, onArm }: { slot: ActionSlot; player: number; armed: boolean; onArm: (kind: ActionKind | null) => void }) {
  const a = ACTION[slot.kind];
  const ok = slot.code === 'ok';
  const confirming = armed && slot.confirm;
  return (
    <button
      type="button"
      className={`tow-dip-tile tow-dip-tile-${slot.tone}${confirming ? ' tow-dip-tile-armed' : ''}`}
      data-testid={confirming ? `${a.confirmTestId}-${player}` : `${a.testId}-${player}`}
      disabled={!ok}
      title={ok ? t(a.hint) : t(slot.code)}
      onClick={() => {
        if (slot.confirm && !confirming) return onArm(slot.kind);
        run(slot.kind, player);
        onArm(null);
      }}
    >
      <span className={`tow-tt-medal tow-tt-medal-sm tow-dip-tone-${a.emblem}`}>
        <DipEmblem id={a.emblem} />
      </span>
      <span className="tow-dip-tile-label">{t(confirming ? a.confirm! : a.label)}</span>
      <span className="tow-dip-tile-note">{ok ? effectLine(slot.kind) : t(slot.code)}</span>
    </button>
  );
}

/** The talks under way: an offer to answer, ours waiting, or the last answer. The slot keeps its height. */
function Talks({ s, name }: { s: SideInfo; name: string }) {
  const p = s.player;
  if (s.incoming) {
    return (
      <div className="tow-dip-talks tow-dip-talks-offer" data-testid={`offer-${p}`}>
        <span className="tow-dip-talks-text">{t(`diplomacy.offer.${s.incoming}`, { side: name })}</span>
        <span className="tow-dip-talks-buttons">
          <button type="button" className="tow-dip-answer tow-dip-answer-yes" data-testid={`accept-${p}`} onClick={() => hudActions.respond?.(p, true)}>
            <ActionIcon id="accept" />
            {t('diplomacy.accept')}
          </button>
          <button type="button" className="tow-dip-answer" data-testid={`decline-${p}`} onClick={() => hudActions.respond?.(p, false)}>
            <ActionIcon id="decline" />
            {t('diplomacy.decline')}
          </button>
        </span>
      </div>
    );
  }
  if (s.outgoing) {
    return (
      <div className="tow-dip-talks tow-dip-talks-wait">
        <TreeMark id="hourglass" className="tow-icon tow-tree-mark" />
        {t(`diplomacy.waiting.${s.outgoing}`)}
      </div>
    );
  }
  if (s.answer) {
    const yes = s.answer.reason === 'accepted';
    return (
      <div className={`tow-dip-talks ${yes ? 'tow-dip-talks-yes' : 'tow-dip-talks-no'}`} data-testid={`answer-${p}`}>
        <TreeMark id={yes ? 'check' : 'open'} className="tow-icon tow-tree-mark" />
        {t('diplomacy.lastAnswer', { offer: t(`diplomacy.kind.${s.answer.proposal}`), reason: t(`diplomacy.reason.${s.answer.reason}`) })}
      </div>
    );
  }
  return <div className="tow-dip-talks tow-dip-talks-idle">{t('diplomacy.talksIdle')}</div>;
}

function SideCard({ s, landTiles }: { s: SideInfo; landTiles: number }) {
  const [armed, setArmed] = useState<ActionKind | null>(null);
  const p = s.player;
  const nation = NATIONS[s.nation];
  const name = t(nation?.nameKey ?? 'nation.turkiye.name');
  const stance = stanceOf(s);
  const age = AGES[s.age];
  const mood = moodOf(s.relationScore);
  return (
    <article className={`tow-dip-card tow-dip-${stance}`} data-testid={`side-${p}`} onMouseLeave={() => setArmed(null)}>
      <header className="tow-dip-head">
        <span className="tow-dip-flag">
          <NationFlag id={nation?.id ?? ''} className="tow-flag tow-dip-flag-svg" />
        </span>
        <span className="tow-dip-who">
          <span className="tow-dip-name">{name}</span>
          <span className="tow-dip-sub">
            <span className="tow-dip-sidenum">{t('diplomacy.sideNumber', { n: formatNumber(p + 1) })}</span>
            {s.trading && (
              <span className="tow-dip-pact" title={t('diplomacy.tradeHint')}>
                <DipEmblem id="trade" className="tow-icon tow-dip-chip-icon tow-dip-pact-icon" />
                {t('diplomacy.pact', { n: signed(actionEffect('trade').wealthPerMin!) })}
              </span>
            )}
          </span>
        </span>
        <span className="tow-dip-seal" title={t(STANCE_TEXT[stance])}>
          <span className={`tow-tt-medal tow-dip-tone-${STANCE_EMBLEM[stance] === 'alliance' ? 'alliance' : stance}`}>
            <DipEmblem id={STANCE_EMBLEM[stance]} />
          </span>
          <span className="tow-dip-seal-text">{t(STANCE_TEXT[stance])}</span>
        </span>
      </header>

      <div className="tow-dip-facts">
        {age && (
          <span className={`tow-dip-fact tow-age-${age.id}`} title={t('hud.sideAge', { age: t(age.nameKey) })}>
            <AgeIcon id={age.id} className="tow-icon tow-dip-fact-icon" />
            <span className="tow-dip-fact-label">{t('score.age')}</span>
            <span className="tow-dip-fact-value">{t(`age.${age.id}.short`)}</span>
          </span>
        )}
        <span className="tow-dip-fact">
          <span className="tow-dip-fact-label">{t('diplomacy.land')}</span>
          <span className="tow-dip-fact-value" title={t('diplomacy.tiles', { n: formatNumber(s.tiles) })}>
            {t('diplomacy.landShare', { n: formatNumber(landShare(s.tiles, landTiles)) })}
          </span>
        </span>
        <span className="tow-dip-fact">
          <span className="tow-dip-fact-label">{t('diplomacy.scoreLabel')}</span>
          <span className="tow-dip-fact-value">{formatNumber(s.score.total)}</span>
        </span>
      </div>

      <NationPowers nation={s.nation} compact testId={`side-powers-${p}`} />

      <IntelFacts player={p} intel={s.intel} />

      <div className="tow-dip-trust" title={t('diplomacy.gaugeHint')}>
        <div className="tow-dip-trust-head">
          <span>{t('diplomacy.score')}</span>
          <span className={`tow-dip-mood tow-dip-mood-${mood}`}>{t(`diplomacy.mood.${mood}`)}</span>
          <span className="tow-dip-trust-value" data-testid={`score-${p}`}>
            {formatNumber(s.relationScore)}
          </span>
        </div>
        <div className="tow-dip-gauge" style={{ '--at': `${gaugePercent(s.relationScore)}%` } as CSSProperties}>
          <span className="tow-dip-gauge-mid" />
          <span className="tow-dip-gauge-mark" />
        </div>
        <div className="tow-dip-gauge-ends">
          <span>{t('diplomacy.mood.hostile')}</span>
          <span>{t('diplomacy.mood.friendly')}</span>
        </div>
      </div>

      <Talks s={s} name={name} />

      <div className="tow-dip-actions">
        {actionSlots(s).map((slot) => (
          <ActionTile key={slot.kind} slot={slot} player={p} armed={armed === slot.kind} onArm={setArmed} />
        ))}
      </div>
    </article>
  );
}

export function DiplomacyPanel({ e }: { e: DigestMessage }) {
  const others = e.sides.filter((s) => s.relation !== 'self');
  const st = standing(e.sides);
  const wealth = st.trading * actionEffect('trade').wealthPerMin!;
  return (
    <div className={e.cityStates.length > 0 ? 'tow-modal tow-dip tow-dip-with-cities' : 'tow-modal tow-dip'} data-testid="diplomacy" style={{ '--cols': others.length } as CSSProperties}>
      <div className="tow-modal-head">
        <span className="tow-panel-title">{t('diplomacy.panelTitle')}</span>
        <span className="tow-dip-standing">
          <span className={st.war > 0 ? 'tow-dip-chip tow-dip-chip-war' : 'tow-dip-chip tow-dip-chip-peace'}>
            <DipEmblem id={st.war > 0 ? 'war' : 'peace'} className="tow-icon tow-dip-chip-icon" />
            {st.war > 0 ? t('diplomacy.summary.war', { count: st.war }) : t('diplomacy.summary.peace')}
          </span>
          {st.allied > 0 && (
            <span className="tow-dip-chip tow-dip-chip-ally">
              <DipEmblem id="alliance" className="tow-icon tow-dip-chip-icon" />
              {t('diplomacy.summary.allied', { count: st.allied })}
            </span>
          )}
          <span className={st.trading > 0 ? 'tow-dip-chip tow-dip-chip-trade' : 'tow-dip-chip tow-dip-chip-none'}>
            <DipEmblem id="trade" className="tow-icon tow-dip-chip-icon" />
            {st.trading > 0 ? t('diplomacy.summary.trading', { count: st.trading, wealth: signed(wealth) }) : t('diplomacy.summary.noTrade')}
          </span>
        </span>
        <ModalClose testId="close-diplomacy" />
      </div>
      <div className="tow-dip-cards">
        {others.map((s) => (
          <SideCard key={s.player} s={s} landTiles={e.match.landTiles} />
        ))}
      </div>
      <CityStateStrip e={e} />
    </div>
  );
}

/** The unit clicked, as its side fields and calls it now: a special unit, or the form of the age (decisions 0083, 0086). */
export function SideUnit({ kind, side }: { kind: number; side: Pick<SideInfo, 'player' | 'nation' | 'age'> }) {
  const unit = unitForm(side.nation, side.age, kind);
  return (
    <span className="tow-side-unit">
      {unit && <UnitIcon id={unit.id} className="tow-icon tow-side-unit-icon" />}
      <span className="tow-side-unit-text">
        <span className="tow-panel-title" data-testid="side-view-unit">{unit ? t(unitTitleKey(kind, side.nation, side.age)) : ''}</span>
        <span className="tow-side-unit-sub">{t('sideView.of', { nation: t(NATIONS[side.nation]?.nameKey ?? 'nation.turkiye.name'), n: formatNumber(side.player + 1) })}</span>
      </span>
    </span>
  );
}

/** The window about the side of a unit the player clicked (decision 0071), or about a city-state (decision 0093). */
export function SideView({ e }: { e: DigestMessage }) {
  const view = useGame((st) => st.sideView);
  const city = view ? cityStateOfSide(e, view.player) : undefined;
  if (city) return <CityStateWindow key={city.side} e={e} s={city} />;
  const s = view ? e.sides.find((x) => x.player === view.player && x.relation !== 'self') : undefined;
  if (!view || !s) return null;
  return (
    <div className="tow-modal tow-dip tow-side-view" data-testid="side-view" style={{ '--cols': 1 } as CSSProperties}>
      <div className="tow-modal-head">
        <SideUnit kind={view.kind} side={s} />
        <button type="button" className="tow-action tow-side-all" data-testid="side-view-all" onClick={() => gameStore.setState({ modal: 'diplomacy' })}>
          {t('sideView.allNations')}
        </button>
        <ModalClose testId="close-side-view" />
      </div>
      <div className="tow-dip-cards">
        <SideCard s={s} landTiles={e.match.landTiles} />
      </div>
    </div>
  );
}
