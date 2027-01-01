/**
 * Which cursor the game canvas shows (decision 0077). The canvas carries the
 * answer in `data-cursor`; ui.css draws it. '' is the plain arrow.
 */
export type SceneCursor = '' | 'work' | 'blocked' | 'attack' | 'attack-move';

export interface SceneCursorState {
  /** A building is being placed. */
  readonly placing: boolean;
  /** The next left click orders an attack-move or a patrol. */
  readonly ordering: boolean;
  /** What a right click here would make the selection do: the hover hint's action, or null. */
  readonly action: string | null;
}

/** Modes win over what lies under the cursor, as their click does. */
export function sceneCursor(s: SceneCursorState): SceneCursor {
  if (s.placing) return 'work';
  if (s.ordering) return 'attack-move';
  if (s.action === null) return '';
  if (s.action === 'attack') return 'attack';
  return s.action === 'full' ? 'blocked' : 'work';
}
