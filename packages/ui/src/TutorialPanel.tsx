import { useCameraKeys, useKeyLabel } from './keys-ui.js';
import { useEffect } from 'react';
import { formatNumber, t } from './i18n/index.js';
import { gameStore, hudActions, useGame } from './game-store.js';
import { TUTORIAL_STEPS, citizensToSelect } from './tutorial.js';
import { categoryOfTarget } from './build-facts.js';

const HIGHLIGHT = 'tow-highlight';

/** Keeps a highlight on a control that React may redraw or that may appear later. */
function useHighlight(target: string | undefined): void {
  useEffect(() => {
    if (!target) return;
    const tab = categoryOfTarget(target);
    if (tab) gameStore.setState({ buildTab: tab });
    const mark = (): void => document.querySelector(`[data-testid="${target}"]`)?.classList.add(HIGHLIGHT);
    mark();
    const id = setInterval(mark, 400);
    return () => {
      clearInterval(id);
      document.querySelectorAll(`.${HIGHLIGHT}`).forEach((el) => el.classList.remove(HIGHLIGHT));
    };
  }, [target]);
}

/** The step is kept in the store, so a reload puts the guide back where it was (decision 0043). */
const next = (): void => gameStore.setState((s) => ({ tutorialStep: s.tutorialStep + 1 }));

export function TutorialPanel() {
  const e = useGame((s) => s.economy);
  const selected = useGame((s) => s.selection.count);
  const index = useGame((s) => s.tutorialStep);
  const camera = useCameraKeys();
  const pause = useKeyLabel('pause');
  const step = TUTORIAL_STEPS[index];
  const finished = step?.done && e ? step.done({ e, selected }) : false;
  useEffect(() => {
    if (finished) {
      hudActions.sound?.('notice');
      next();
    }
  }, [finished]);
  useHighlight(step?.target);
  if (!step) return null;
  const last = index === TUTORIAL_STEPS.length - 1;
  const citizens = e ? citizensToSelect(e) : [];
  return (
    <div className="tow-panel tow-tutorial" data-testid="tutorial">
      <div className="tow-hint">{t('tutorial.progress', { step: formatNumber(index + 1), total: formatNumber(TUTORIAL_STEPS.length) })}</div>
      <div data-testid={`tutorial-step-${step.id}`}>{t(`tutorial.${step.id}`, { camera, pause })}</div>
      <div className="tow-buttons">
        {step.citizens && (
          <button type="button" data-testid="tutorial-citizens" disabled={citizens.length === 0} onClick={() => hudActions.selectUnits?.(citizens)}>
            {t('tutorial.selectForMe')}
          </button>
        )}
        {!step.done && !last && (
          <button type="button" data-testid="tutorial-next" onClick={next}>
            {t('tutorial.next')}
          </button>
        )}
        {step.done && (
          <button type="button" data-testid="tutorial-skip" onClick={next}>
            {t('tutorial.skip')}
          </button>
        )}
        {last ? (
          <>
            <button type="button" data-testid="tutorial-continue" onClick={() => gameStore.setState({ tutorial: false })}>
              {t('tutorial.keepPlaying')}
            </button>
            <button type="button" data-testid="tutorial-menu" onClick={() => hudActions.mainMenu?.()}>
              {t('menu.mainMenu')}
            </button>
          </>
        ) : (
          <button type="button" data-testid="tutorial-close" onClick={() => gameStore.setState({ tutorial: false })}>
            {t('tutorial.close')}
          </button>
        )}
      </div>
    </div>
  );
}
