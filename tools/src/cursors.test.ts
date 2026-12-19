import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ui = new URL('../../packages/ui/src/', import.meta.url);
const css = readFileSync(new URL('ui.css', ui), 'utf8');
const dir = new URL('cursors/', ui);
const files = readdirSync(dir).filter((f) => f.endsWith('.svg'));
const declared = [...css.matchAll(/--cursor-[\w-]+: url\('\.\/cursors\/([\w-]+\.svg)'\) (\d+) (\d+), ([\w-]+);/g)];

describe('game cursors (decision 0077)', () => {
  it('declares every drawing once, with its hot spot inside it and a system cursor behind it', () => {
    expect(declared.map((m) => m[1]).sort()).toEqual([...files].sort());
    for (const [, , x, y] of declared) {
      expect(Number(x)).toBeLessThan(32);
      expect(Number(y)).toBeLessThan(32);
    }
  });

  it('keeps drawings at 32 px and small enough to be built into the stylesheet', () => {
    // Browsers drop larger cursors near the window's edge; Vite inlines files under 4 KiB.
    for (const f of files) {
      const svg = readFileSync(new URL(f, dir), 'utf8');
      expect(svg, f).toContain('width="32" height="32"');
      expect(svg.length, f).toBeLessThan(4096);
    }
  });

  it('never falls back to a bare system cursor in the stylesheet', () => {
    const bare = [...css.matchAll(/^\s*cursor: (.+);$/gm)].map((m) => m[1]!).filter((v) => !/^var\(--cursor-[\w-]+\)$/.test(v) && v !== 'text');
    expect(bare).toEqual([]);
  });
});
