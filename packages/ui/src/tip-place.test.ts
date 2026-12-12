import { describe, expect, it } from 'vitest';
import { placeTip, secondsUntil, waitClock } from './tip-place.js';

const VIEW = { width: 1000, height: 600 };
const SIZE = { width: 200, height: 100 };

describe('hover tooltip placement', () => {
  it('sits centred above the element when there is room', () => {
    const p = placeTip({ left: 400, top: 300, width: 40, height: 20 }, SIZE, VIEW);
    expect(p).toEqual({ left: 320, top: 192, below: false, caret: 100 });
  });

  it('flips below when the top of the window is too close', () => {
    const p = placeTip({ left: 400, top: 30, width: 40, height: 20 }, SIZE, VIEW);
    expect(p.below).toBe(true);
    expect(p.top).toBe(58);
  });

  it('goes below by preference, and above when the bottom is too close', () => {
    expect(placeTip({ left: 400, top: 10, width: 40, height: 40 }, SIZE, VIEW, 'below').below).toBe(true);
    expect(placeTip({ left: 400, top: 560, width: 40, height: 20 }, SIZE, VIEW, 'below').below).toBe(false);
  });

  it('stays inside the window and keeps the caret on the element', () => {
    const left = placeTip({ left: 0, top: 300, width: 20, height: 20 }, SIZE, VIEW);
    expect(left.left).toBe(6);
    expect(left.caret).toBe(12);
    const right = placeTip({ left: 990, top: 300, width: 10, height: 20 }, SIZE, VIEW);
    expect(right.left).toBe(VIEW.width - 6 - SIZE.width);
    expect(right.caret).toBe(SIZE.width - 12);
  });
});

describe('waiting for a resource', () => {
  it('turns the shortfall and the income per minute into seconds', () => {
    expect(secondsUntil(0, 100)).toBe(0);
    expect(secondsUntil(-5, 0)).toBe(0);
    expect(secondsUntil(50, 300)).toBe(10);
    expect(secondsUntil(1, 7)).toBe(9);
    expect(secondsUntil(10, 0)).toBeNull();
  });

  it('shows seconds as m:ss', () => {
    expect(waitClock(0)).toBe('0:00');
    expect(waitClock(9.2)).toBe('0:10');
    expect(waitClock(125)).toBe('2:05');
  });
});
