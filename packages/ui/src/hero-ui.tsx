/**
 * The hero in the HUD (decision 0076): its title by nation, the button in the
 * resource bar that finds it, and its state at the Hall of Heroes. Everything
 * shown comes from the digest and the content tables; no rules live here.
 */
import { CLERGY, CLERGY_KIND, HERO, HERO_KIND, MISSIONARY_KIND, NATIONS, clergyNameKey, missionaryNameKey, heroAuraMilli, heroDescKey, heroNameKey, unitForm, type EntityKind } from '@truce-or-war/content';
import { TICK_RATE, type DigestMessage, type HeroInfo } from '@truce-or-war/protocol';
import { formatNumber, t } from './i18n/index.js';
import { hudActions, useGame } from './game-store.js';
import { UnitIcon } from './icons.js';
import { unitDescriptionKey } from './build-facts.js';

/** Nation index of the digest's own side. */
export function ownNation(e: Pick<DigestMessage, 'sides' | 'player'> | null): number {
  return e?.sides.find((s) => s.player === e.player)?.nation ?? 0;
}

/** The nation of any side in the digest (0 when it is not listed). */
export function sideNation(e: Pick<DigestMessage, 'sides'> | null, player: number): number {
  return e?.sides.find((s) => s.player === player)?.nation ?? 0;
}

/** A unit kind as the digest's own side fields it now: its nation's special unit from its age on (decision 0083). */
export function ownForm(e: Pick<DigestMessage, 'sides' | 'player'> | null, kind: number): EntityKind | undefined {
  return unitForm(ownNation(e), e?.sides.find((s) => s.player === e.player)?.age ?? 0, kind);
}

/** Name key of a unit kind as its side calls it: a hero carries its nation's title, a special unit its own name. */
export function unitTitleKey(kind: number, nation: number, age = 0): string {
  if (kind === CLERGY_KIND) return clergyNameKey(nation);
  if (kind === MISSIONARY_KIND) return missionaryNameKey(nation);
  return kind === HERO_KIND ? heroNameKey(nation) : (unitForm(nation, age, kind)?.nameKey ?? 'unit.unknown.name');
}

/** The same for the digest's own side. */
export function ownTitleKey(e: Pick<DigestMessage, 'sides' | 'player'> | null, kind: number): string {
  if (kind === CLERGY_KIND) return clergyNameKey(ownNation(e));
  if (kind === MISSIONARY_KIND) return missionaryNameKey(ownNation(e));
  return kind === HERO_KIND ? heroNameKey(ownNation(e)) : (ownForm(e, kind)?.nameKey ?? 'unit.unknown.name');
}

/** Description key of a unit kind, the hero's by nation. */
export function unitAboutKey(kind: number, nation: number, age = 0): string {
  return kind === HERO_KIND ? heroDescKey(nation) : unitDescriptionKey(unitForm(nation, age, kind)!);
}

/** "Hero of England": what a hero is called under its title. */
export function heroOf(nation: number): string {
  return t('hero.of', { nation: t(NATIONS[nation]?.nameKey ?? '') });
}

const share = (h: HeroInfo): number => (h.maxHp > 0 ? h.hp / h.maxHp : 0);

function HeroHealth({ h }: { h: HeroInfo }) {
  return <span className={share(h) < 0.34 ? 'tow-bar-fill tow-bar-low' : 'tow-bar-fill'} style={{ width: `${Math.round(share(h) * 100)}%` }} />;
}

/** The side's hero beside the idle citizens: its health, and a click that selects it and moves the camera there. Not shown without one. */
export function HeroButton({ e }: { e: DigestMessage }) {
  const h = e.hero;
  if (!h) return null;
  const nation = ownNation(e);
  const name = t(heroNameKey(nation));
  return (
    <button
      type="button"
      className="tow-idle tow-hero-button"
      data-testid="hero-button"
      disabled={h.aboard}
      title={`${name} · ${t('hud.hpValue', { hp: formatNumber(h.hp), max: formatNumber(h.maxHp) })}
${t(h.aboard ? 'hero.aboard' : 'hero.find')}`}
      aria-label={t('hero.button', { name })}
      onClick={() => hudActions.selectHero?.()}
    >
      <span className="tow-idle-icon">
        <UnitIcon id="hero" className="tow-icon" />
        <span className="tow-bar tow-hero-hp">
          <HeroHealth h={h} />
        </span>
      </span>
      <span className="tow-resource-name">{name}</span>
    </button>
  );
}

/** The hero's state, at the Hall of Heroes: who leads the army now, or that the seat is empty. */
export function HeroSection({ e }: { e: DigestMessage }) {
  const h = e.hero;
  const nation = ownNation(e);
  return (
    <div data-testid="hero-panel">
      <div className="tow-subtitle">{h ? t(heroNameKey(nation)) : t('hero.none')}</div>
      {h ? (
        <>
          <div className="tow-row">
            <span>{t('hud.hp')}</span>
            <span data-testid="hero-hp">{t('hud.hpValue', { hp: formatNumber(h.hp), max: formatNumber(h.maxHp) })}</span>
          </div>
          <div className="tow-bar">
            <HeroHealth h={h} />
          </div>
          <div className="tow-row">
            <span>{t('hero.attack')}</span>
            <span>{formatNumber(h.attack)}</span>
          </div>
          <div className="tow-row">
            <span>{t('hero.armor')}</span>
            <span>{formatNumber(h.armor)}</span>
          </div>
          <div className="tow-row">
            <span>{t('hero.steadied')}</span>
            <span data-testid="hero-steadied">{formatNumber(h.steadied)}</span>
          </div>
        </>
      ) : (
        <div className="tow-hint">{t('hero.noneHint')}</div>
      )}
    </div>
  );
}

/** In the selection panel, while the hero is selected: what it does for the soldiers around it. */
export function HeroSelectionHint() {
  const h = useGame((s) => s.economy?.hero ?? null);
  const nation = useGame((s) => ownNation(s.economy));
  if (!h) return null;
  return (
    <div className="tow-selection-row tow-selection-aboard" data-testid="selection-hero" title={t('hero.auraHint', auraParams(nation))}>
      <span className="tow-selection-kind">{t('hero.helping', { count: formatNumber(h.steadied) })}</span>
    </div>
  );
}

/** In the selection panel, while clergy are selected: what they do, as strong as the side's best temple (decision 0084). */
export function ClergySelectionHint() {
  const level = useGame((s) => s.economy?.clergy.level ?? 0);
  return (
    <div className="tow-selection-row tow-selection-aboard" data-testid="selection-clergy" title={t('clergy.hint', clergyParams(level))}>
      <span className="tow-selection-kind">{t('clergy.heals', clergyParams(level))}</span>
    </div>
  );
}

/** Numbers of the clergy for their texts, at a best temple level. */
export function clergyParams(level: number): { heal: string; battle: string; seconds: string; tiles: string; armor: string } {
  const at = Math.min(Math.max(0, level), CLERGY.heal.length - 1);
  return {
    heal: formatNumber(CLERGY.heal[at]!),
    battle: formatNumber(CLERGY.healInBattle[at]!),
    seconds: formatNumber(CLERGY.pulseTicks / TICK_RATE),
    tiles: formatNumber(CLERGY.reachTiles),
    armor: formatNumber(CLERGY.auraArmor[at]!),
  };
}

/** Numbers of the aura for its texts. */
export function auraParams(nation: number): { tiles: number; percent: number; armor: number } {
  return { tiles: Math.floor(heroAuraMilli(nation) / 1000), percent: HERO.auraAttackMilli / 10, armor: HERO.auraArmor };
}
