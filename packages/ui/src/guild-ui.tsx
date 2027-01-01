/**
 * The Explorers' Guild in the HUD (decision 0086): who is away and what they
 * went for, and the expeditions to choose from, a row per goal and a button
 * per trip. Everything comes from the digest and the content tables.
 */
import { EXPEDITIONS, EXPEDITION_GOALS, EXPEDITION_SOLDIER, RESOURCES, expeditionHaul, expeditionSoldiers, resourceNameKey } from '@truce-or-war/content';
import type { DigestMessage, GuildInfo } from '@truce-or-war/protocol';
import { TICK_RATE } from '@truce-or-war/protocol';
import { TilePrice } from './dock-tip.js';
import { hudActions } from './game-store.js';
import { ownForm, ownTitleKey } from './hero-ui.js';
import { formatNumber, formatPercent, t } from './i18n/index.js';
import { ResourceIcon, UnitIcon } from './icons.js';

const WEALTH = RESOURCES.indexOf('wealth');

/** What a trip brings home for a goal: "70 Knowledge", "2 Line Infantry", "70 Food, 70 Timber, 50 Metal". */
export function haulText(e: Pick<DigestMessage, 'sides' | 'player'> | null, goal: number, trip: number): string {
  const soldiers = expeditionSoldiers(goal, trip);
  if (soldiers > 0) return t('expedition.amount', { amount: formatNumber(soldiers), name: t(ownTitleKey(e, EXPEDITION_SOLDIER)) });
  const haul = expeditionHaul(goal, trip);
  return RESOURCES.filter((r) => (haul[r] ?? 0) > 0)
    .map((r) => t('expedition.amount', { amount: formatNumber(haul[r]!), name: t(resourceNameKey(r)) }))
    .join(', ');
}

/** Why an expedition cannot leave. */
const codeText = (code: string): string => t(code === 'expedition.age' ? 'expedition.needAge' : code);

/** The Guild's party, in the building's own column. */
export function PartySection({ g }: { g: GuildInfo }) {
  return (
    <div data-testid="guild-panel">
      <div className="tow-row">
        <span>{t('expedition.party')}</span>
        <span data-testid="guild-party">{g.goal < 0 ? t('expedition.home') : t(`expedition.goal.${EXPEDITION_GOALS[g.goal]!}`)}</span>
      </div>
      {g.goal >= 0 && (
        <>
          <div className="tow-bar">
            <span className="tow-bar-fill tow-bar-build" style={{ width: `${g.progressMilli / 10}%` }} />
          </div>
          <div className="tow-hint" data-testid="guild-back">{t('expedition.back', { seconds: formatNumber(g.secondsLeft) })}</div>
        </>
      )}
    </div>
  );
}

function GoalIcons({ goal, e }: { goal: number; e: DigestMessage }) {
  if (EXPEDITION_GOALS[goal] === 'soldiers') return <UnitIcon id={ownForm(e, EXPEDITION_SOLDIER)?.id ?? ''} className="tow-icon tow-exp-icon" />;
  const haul = expeditionHaul(goal, 0);
  return <>{RESOURCES.filter((r) => haul[r]).map((r) => <ResourceIcon key={r} id={r} className="tow-icon tow-exp-icon" />)}</>;
}

/** The expeditions to choose from. */
export function Expeditions({ g, e }: { g: GuildInfo; e: DigestMessage }) {
  return (
    <div className="tow-dock-col tow-exp" data-testid="expeditions">
      <div className="tow-dock-label">{t('expedition.title')}</div>
      <div className="tow-exp-grid">
        <span />
        {EXPEDITIONS.trips.map((trip) => (
          <span key={trip.id} className="tow-exp-trip">
            <span className="tow-exp-trip-name">{t(trip.nameKey)}</span>
            <span className={trip.lostMilli > 0 ? 'tow-hint tow-exp-risk' : 'tow-hint'}>{trip.lostMilli > 0 ? t('expedition.risk', { percent: formatPercent(trip.lostMilli) }) : t('expedition.safe')}</span>
          </span>
        ))}
        {EXPEDITION_GOALS.map((id, goal) => [
          <span key={id} className="tow-exp-goal">
            <span className="tow-exp-icons"><GoalIcons goal={goal} e={e} /></span>
            {t(`expedition.goal.${id}`)}
          </span>,
          ...EXPEDITIONS.trips.map((trip, i) => {
            const o = g.options.find((x) => x.goal === goal && x.trip === i);
            const ok = o?.code === 'ok';
            const price = RESOURCES.map((_, r) => (r === WEALTH ? (o?.wealth ?? 0) : 0));
            return (
              <button
                key={`${id}-${trip.id}`}
                type="button"
                className={ok ? 'tow-exp-go' : 'tow-exp-go is-off'}
                data-testid={`expedition-${id}-${trip.id}`}
                aria-disabled={!ok}
                aria-label={t('expedition.send', { goal: t(`expedition.goal.${id}`), trip: t(trip.nameKey), haul: haulText(e, goal, i) })}
                title={ok ? t('expedition.sendHint', { haul: haulText(e, goal, i), seconds: formatNumber(trip.ticks / TICK_RATE) }) : codeText(o?.code ?? 'expedition.notGuild')}
                onClick={() => {
                  if (ok) hudActions.sendExpedition?.(goal, i);
                }}
              >
                <span className="tow-exp-haul">{haulText(e, goal, i)}</span>
                <TilePrice price={price} stock={e.stock} compact />
              </button>
            );
          }),
        ])}
      </div>
      <div className="tow-hint">{g.away > 0 ? t('expedition.dearer', { percent: formatPercent(EXPEDITIONS.awayMilli * g.away) }) : t('expedition.hint')}</div>
    </div>
  );
}
