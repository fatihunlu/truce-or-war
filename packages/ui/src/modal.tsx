/** Shared parts of the in-game windows (tech tree, diplomacy, score, menu). */
import { t } from './i18n/index.js';
import { gameStore } from './game-store.js';
import { ActionIcon } from './icons.js';

/** Round × button in a window's top-right corner; Escape closes too. */
export function ModalClose({ testId }: { testId?: string }) {
  return (
    <button type="button" className="tow-modal-close" data-testid={testId} aria-label={t('hud.close')} title={t('hud.close')} onClick={() => gameStore.setState({ modal: null })}>
      <ActionIcon id="close" />
    </button>
  );
}
