/**
 * What the page does on opening, read from its URL: the main menu, a new
 * match, a saved game, or the resume save of a match that was running when
 * the page was reloaded (decision 0043).
 */
export type BootPlan =
  | { readonly kind: 'menu' }
  /** A new match; `resume` keeps a resume save of it (matches from the menu, not tests or benchmarks). */
  | { readonly kind: 'start'; readonly resume: boolean }
  | { readonly kind: 'load'; readonly id: string }
  | { readonly kind: 'resume'; readonly id: string };

/** Parameters that start no match: a failed load's reason, and the `v` (upload version) itch.io adds to the page's address. */
const MENU_PARAMS = ['saveError', 'v'];

export function bootPlan(params: URLSearchParams): BootPlan {
  if ([...params.keys()].every((k) => MENU_PARAMS.includes(k))) return { kind: 'menu' };
  const resume = params.get('resume');
  if (resume) return { kind: 'resume', id: resume };
  const load = params.get('load');
  if (load) return { kind: 'load', id: load };
  return { kind: 'start', resume: params.has('play') && !params.has('bench') };
}

/** Whether the match plays like one started from the menu (no forced stats overlay). */
export function playsAsFromMenu(plan: BootPlan, params: URLSearchParams): boolean {
  return plan.kind === 'load' || plan.kind === 'resume' || params.has('play');
}

/** Whether this match keeps a resume save. */
export function keepsResume(plan: BootPlan): boolean {
  return plan.kind === 'load' || plan.kind === 'resume' || (plan.kind === 'start' && plan.resume);
}

/** The URL a reload of a match with this resume save opens. */
export function resumeUrl(pathname: string, id: string): string {
  return `${pathname}?resume=${encodeURIComponent(id)}`;
}
