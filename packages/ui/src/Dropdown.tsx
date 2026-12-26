/**
 * A dropdown: the trigger shows the chosen option, the list every option with
 * its mark and an optional hint. Used for nations and the game's language.
 * A listbox rather than a native select, so flags can be drawn and it has the
 * look of the game. `aside` draws a panel beside the open list about the option
 * under the pointer or the keyboard, such as a nation's powers.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';

export interface DropdownOption {
  readonly id: string;
  readonly name: string;
  readonly hint?: string;
  /** Drawn before the name, such as a flag. */
  readonly mark?: ReactNode;
  /** A thin rule under this option sets it apart from the rest. */
  readonly apart?: boolean;
  /** The language the name is written in, when it is not the game's. */
  readonly lang?: string;
}

/** The open list fits the room under the trigger, within these bounds; the menu scrolls for the rest. */
const LIST_MIN_PX = 220;
const LIST_MAX_PX = 360;
/** The side panel's width (as in ui.css) and its gap from the list. */
const ASIDE_PX = 330;
const ASIDE_GAP_PX = 10;

export function Dropdown({ value, options, onChange, label, testId, aside }: { value: string; options: readonly DropdownOption[]; onChange: (id: string) => void; label: string; testId: string; aside?: (id: string) => ReactNode }) {
  const chosen = options.find((o) => o.id === value) ?? options[0]!;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [maxHeight, setMaxHeight] = useState(LIST_MAX_PX);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const asideRef = useRef<HTMLDivElement>(null);
  const [asideAt, setAsideAt] = useState<CSSProperties | null>(null);
  const asideContent = open && aside ? aside(options[active]?.id ?? '') : null;

  const show = () => {
    const box = trigger.current?.getBoundingClientRect();
    const room = box ? Math.floor(window.innerHeight - box.bottom - 16) : LIST_MAX_PX;
    setMaxHeight(Math.min(LIST_MAX_PX, Math.max(LIST_MIN_PX, room)));
    setActive(Math.max(0, options.findIndex((o) => o.id === value)));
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

  // The side panel stands beside the list, level with the active option, on whichever side has room; with room on neither it stays hidden.
  useLayoutEffect(() => {
    const ul = list.current;
    if (!asideContent || !ul) return setAsideAt(null);
    const box = ul.getBoundingClientRect();
    const li = ul.querySelector<HTMLElement>(`[data-index="${active}"]`);
    const height = asideRef.current?.offsetHeight ?? 0;
    const left = box.right + ASIDE_GAP_PX + ASIDE_PX <= window.innerWidth ? box.right + ASIDE_GAP_PX : box.left - ASIDE_GAP_PX - ASIDE_PX;
    if (left < 0) return setAsideAt(null);
    const want = li ? li.getBoundingClientRect().top - 6 : box.top;
    const top = Math.max(8, Math.min(want, window.innerHeight - height - 8));
    setAsideAt({ left, top });
  }, [asideContent !== null, open, active]);

  const onTriggerKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      show();
    }
  };
  const onListKey = (e: KeyboardEvent) => {
    // Keys in the open list are for the list: Escape must not close the window around it, nor Space pause the match.
    e.stopPropagation();
    const last = options.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(active + 1, last), ArrowUp: Math.max(active - 1, 0), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]!);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(options[active]!.id);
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
        aria-label={`${label}: ${chosen.name}`}
        data-testid={testId}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={onTriggerKey}
      >
        {chosen.mark}
        <span className="tow-npick-name" lang={chosen.lang}>{chosen.name}</span>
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
          {options.map(({ id, name, hint, mark, apart, lang }, i) => {
            const cls = ['tow-npick-option', apart ? 'tow-npick-apart' : '', id === value ? 'tow-npick-chosen' : '', i === active ? 'tow-npick-active' : ''].filter(Boolean).join(' ');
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
                {mark}
                <span className="tow-npick-text">
                  <span className="tow-npick-oname" lang={lang}>{name}</span>
                  {hint && <span className="tow-npick-hint">{hint}</span>}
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
      {asideContent && (
        <div ref={asideRef} className="tow-npick-aside" style={asideAt ?? { visibility: 'hidden' }} data-testid={`${testId}-aside`} aria-hidden="true">
          {asideContent}
        </div>
      )}
    </div>
  );
}
