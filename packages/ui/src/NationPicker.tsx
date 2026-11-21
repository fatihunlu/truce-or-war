/**
 * A dropdown for one other side's nation: the trigger shows the chosen flag
 * and name, the list shows every nation with its flag and lean, plus "random"
 * for the other sides (`allowRandom`). Used for the player's own nation too.
 * A listbox rather than a native select, so the flags can be drawn.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { NATIONS } from '@truce-or-war/content';
import { t } from './i18n/index.js';
import { RANDOM_NATION } from './game-store.js';
import { NationFlag, RandomFlag } from './menu-icons.js';

const NATION_IDS = NATIONS.map((n) => n.id);
const WITH_RANDOM = [RANDOM_NATION, ...NATION_IDS];
/** The open list fits the room under the trigger, within these bounds; the menu scrolls for the rest. */
const LIST_MIN_PX = 220;
const LIST_MAX_PX = 360;

function choiceName(id: string): string {
  const n = NATIONS.find((x) => x.id === id);
  return n ? t(n.nameKey) : t('menu.randomNation');
}

function choiceHint(id: string): string {
  return id === RANDOM_NATION ? t('menu.randomNationHint') : t(`nation.${id}.desc`);
}

function ChoiceFlag({ id, className }: { id: string; className: string }) {
  return id === RANDOM_NATION ? <RandomFlag className={className} /> : <NationFlag id={id} className={className} />;
}

export function NationPicker({ value, onChange, label, testId, allowRandom = true }: { value: string; onChange: (id: string) => void; label: string; testId: string; allowRandom?: boolean }) {
  const CHOICES = allowRandom ? WITH_RANDOM : NATION_IDS;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [maxHeight, setMaxHeight] = useState(LIST_MAX_PX);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();

  const show = () => {
    const box = trigger.current?.getBoundingClientRect();
    const room = box ? Math.floor(window.innerHeight - box.bottom - 16) : LIST_MAX_PX;
    setMaxHeight(Math.min(LIST_MAX_PX, Math.max(LIST_MIN_PX, room)));
    setActive(Math.max(0, CHOICES.indexOf(value)));
    setOpen(true);
  };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const pick = (id: string) => {
    onChange(id);
    close(true);
  };

  // Close on a click anywhere else.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);

  // The menu scrolls, so the list always opens downwards and is brought into view.
  useEffect(() => {
    if (open) list.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [open]);

  // Keep keyboard focus on the list and the active option in view.
  useEffect(() => {
    if (!open) return;
    const ul = list.current;
    if (!ul) return;
    ul.focus({ preventScroll: true });
    // Scroll only the list (not the page) to keep the active option visible.
    const li = ul.querySelector<HTMLElement>(`[data-index="${active}"]`);
    if (li && li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li && li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [open, active]);

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show();
    }
  };
  const onListKey = (e: KeyboardEvent) => {
    const last = CHOICES.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]!);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(CHOICES[active]!);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={root} className={open ? 'tow-npick tow-npick-open' : 'tow-npick'}>
      <button
        ref={trigger}
        type="button"
        className="tow-npick-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${choiceName(value)}`}
        data-testid={testId}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onTriggerKey}
      >
        <ChoiceFlag id={value} className="tow-flag tow-flag-xs" />
        <span className="tow-npick-name">{choiceName(value)}</span>
        <svg className="tow-npick-chevron" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${active}`}
          className="tow-npick-list"
          style={{ maxHeight }}
          onKeyDown={onListKey}
        >
          {CHOICES.map((id, i) => {
            const cls = ['tow-npick-option', id === RANDOM_NATION ? 'tow-npick-random' : '', id === value ? 'tow-npick-chosen' : '', i === active ? 'tow-npick-active' : ''].filter(Boolean).join(' ');
            return (
              <li
                key={id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={id === value}
                data-index={i}
                data-testid={`${testId}-${id}`}
                className={cls}
                onPointerEnter={() => setActive(i)}
                onClick={() => pick(id)}
              >
                <ChoiceFlag id={id} className="tow-flag tow-flag-xs" />
                <span className="tow-npick-text">
                  <span className="tow-npick-oname">{choiceName(id)}</span>
                  <span className="tow-npick-hint">{choiceHint(id)}</span>
                </span>
                {id === value && (
                  <svg className="tow-npick-tick" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
                    <path d="M2.5 6.5 5 9l4.5-5.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
