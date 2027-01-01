import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ui = new URL('../../packages/ui/src/', import.meta.url);
const classes = (file: string) => new Set(readFileSync(new URL(file, ui), 'utf8').match(/\btow-[a-z-]+/g));

describe('class names in the stylesheet', () => {
  it("keeps the Great Works' window apart from the city additions, both of which are works (decision 0092)", () => {
    // They once shared `.tow-works` and `.tow-work-name`: on a low screen the names of the Great Works were hidden,
    // and the city additions took the window's columns.
    const additions = [...classes('CityWorks.tsx')].filter((c) => c.startsWith('tow-work'));
    const window = classes('great-work-ui.tsx');
    expect(additions).toContain('tow-works');
    expect(additions.filter((c) => window.has(c))).toEqual([]);
  });
});
