/**
 * A styled tooltip that appears at once on hover, instead of the browser's
 * slow, plain `title`. It floats in a portal, so scroll boxes never clip it,
 * and sits above the element (or below when there is no room), with a caret
 * pointing at it. The empty `title` on the anchor keeps an ancestor's native
 * tooltip from showing on top of it.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { placeTip, type TipPlace } from './tip-place.js';

export interface HoverTipProps {
  /** Drawn only while open, so it can read live state. */
  readonly content: () => ReactNode;
  readonly children: ReactNode;
  readonly className?: string | undefined;
  readonly testId?: string | undefined;
  readonly prefer?: 'above' | 'below';
  /** Render the anchor as a block (div) instead of a span. */
  readonly block?: boolean;
}

/** An empty title: not text, it only hides an ancestor's native tooltip. */
const NO_NATIVE_TIP = '';

export function HoverTip({ content, children, className, testId, prefer = 'above', block = false }: HoverTipProps) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const Tag = block ? 'div' : 'span';
  return (
    <Tag
      className={className}
      data-testid={testId}
      title={NO_NATIVE_TIP}
      onPointerEnter={(ev) => setAnchor(ev.currentTarget)}
      onPointerLeave={() => setAnchor(null)}
    >
      {children}
      {anchor && (
        <FloatingTip anchor={anchor} prefer={prefer}>
          {content()}
        </FloatingTip>
      )}
    </Tag>
  );
}

function FloatingTip({ anchor, prefer, children }: { anchor: HTMLElement; prefer: 'above' | 'below'; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<TipPlace | null>(null);
  const place = useCallback(() => {
    const el = box.current;
    if (!el || !anchor.isConnected) return;
    const r = anchor.getBoundingClientRect();
    const p = placeTip({ left: r.left, top: r.top, width: r.width, height: r.height }, { width: el.offsetWidth, height: el.offsetHeight }, { width: window.innerWidth, height: window.innerHeight }, prefer);
    setAt((old) => (old && old.left === p.left && old.top === p.top && old.below === p.below && old.caret === p.caret ? old : p));
  }, [anchor, prefer]);
  // Every render: live content can change the tooltip's size.
  useLayoutEffect(place);
  useEffect(() => {
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [place]);
  const style: CSSProperties = at ? ({ left: at.left, top: at.top, '--caret': `${at.caret}px` } as CSSProperties) : { left: 0, top: 0, visibility: 'hidden' };
  return createPortal(
    <div ref={box} className={at?.below ? 'tow-htip is-below' : 'tow-htip'} style={style} role="tooltip" data-testid="hover-tip">
      {children}
    </div>,
    document.body,
  );
}
