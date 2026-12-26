/**
 * The dropdown for a side's nation: every nation with its flag and lean, plus
 * "random" first (`allowRandom`). Beside the open list, the nation under the
 * pointer shows its powers and special unit (decision 0083).
 */
import { NATIONS } from '@truce-or-war/content';
import { t } from './i18n/index.js';
import { RANDOM_NATION } from './game-store.js';
import { Dropdown, type DropdownOption } from './Dropdown.js';
import { NationFlag, RandomFlag } from './menu-icons.js';
import { NationPowers } from './nation-ui.js';

const FLAG = 'tow-flag tow-flag-xs';

export function NationPicker({ value, onChange, label, testId, allowRandom = true }: { value: string; onChange: (id: string) => void; label: string; testId: string; allowRandom?: boolean }) {
  const random: DropdownOption = { id: RANDOM_NATION, name: t('menu.randomNation'), hint: t('menu.randomNationHint'), mark: <RandomFlag className={FLAG} />, apart: true };
  const nations = NATIONS.map((n): DropdownOption => ({ id: n.id, name: t(n.nameKey), hint: t(`nation.${n.id}.desc`), mark: <NationFlag id={n.id} className={FLAG} /> }));
  return <Dropdown value={value} options={allowRandom ? [random, ...nations] : nations} onChange={onChange} label={label} testId={testId} aside={NationAside} />;
}

/** The panel beside the list: the nation's flag, name and lean, then its powers. Nothing for "random". */
function NationAside(id: string) {
  const at = NATIONS.findIndex((n) => n.id === id);
  const n = NATIONS[at];
  if (!n?.powers) return null;
  return (
    <>
      <div className="tow-npick-aside-head">
        <NationFlag id={n.id} className="tow-flag tow-flag-sm" />
        <span className="tow-npick-aside-text">
          <span className="tow-npick-aside-name">{t(n.nameKey)}</span>
          <span className="tow-npick-aside-hint">{t(`nation.${n.id}.desc`)}</span>
        </span>
      </div>
      <NationPowers nation={at} testId={`nation-aside-${n.id}`} />
    </>
  );
}
