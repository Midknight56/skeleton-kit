// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { setupCompare } from './level-compare-ui';
import { EXAMPLE_ROWS, exportFile, importFile, routeFor, shippedLevel } from './level-compare';

// Spec level-edit-compare. The page module is played with real click events on the real section of index.html.
const html = readFileSync(join(process.cwd(), 'site', 'index.html'), 'utf8');
const section = /<section class="compare"[\s\S]*?<\/section>/.exec(html)![0];
const el = (name: string): HTMLElement => document.querySelector<HTMLElement>(`[data-compare="${name}"]`)!;
const click = (name: string): void => el(name).click();

describe('level compare page', () => {
  beforeEach(() => {
    document.body.innerHTML = section;
    setupCompare();
  });

  it('keeps the table readable on a phone: minimum widths, and scrolling only inside its container', () => {
    expect(html).toMatch(/\.cmp-table \{[^}]*min-width: 640px/);
    expect(html).toMatch(/\.cmp-scroll \{[^}]*max-width: 100%[^}]*overflow-x: auto/);
    expect(html).toMatch(/td:nth-child\(3\)[^{]*td:nth-child\(4\)[^{]*\{ min-width: 200px/);
  });

  it('starts equal and links from the intro', () => {
    expect(html).toContain('href="#compare"');
    expect(el('first').textContent).toBe('No move changes its outcome.');
    expect((el('grid') as HTMLTextAreaElement).value).toBe('2f1..\nm..#.\n.f...');
  });

  it('the example names the first changed turn in text and then restore shows the win holds', () => {
    click('example');
    expect(el('first').textContent).toContain('On turn 2 (wait)');
    expect(el('route').textContent).toContain('does not say whether another route wins');
    expect(el('edited-squares').textContent).toContain('flower');
    expect(el('status').textContent).toContain('turn 2');
    expect(document.querySelectorAll('[data-compare="table"] tbody tr')).toHaveLength(2);
    click('restore');
    expect(el('first').textContent).toBe('No move changes its outcome.');
    expect(el('status').textContent).toContain('wins again');
  });

  it('steps through the moves and stays inside the range', () => {
    click('example');
    click('start');
    expect((el('prev') as HTMLButtonElement).disabled).toBe(true);
    click('next');
    click('next');
    expect((el('next') as HTMLButtonElement).disabled).toBe(true);
    expect(el('edited-text').textContent).toContain('Turn 2');
    expect(el('original-text').textContent).toContain('The level is won');
  });

  it('shows an inline problem for a bad grid and keeps the last comparison', () => {
    click('example');
    (el('grid') as HTMLTextAreaElement).value = '2f1..\nm..#x\n.f...';
    click('run');
    expect(el('error').textContent).toContain('Row 2, column 5');
    expect(el('grid').getAttribute('aria-invalid')).toBe('true');
    expect(el('first').textContent).toContain('On turn 2');
    (el('grid') as HTMLTextAreaElement).value = '2f1..\nm..#.\n.f...';
    click('run');
    expect(el('error').textContent).toBe('');
  });
});

describe('level compare import and export in the page', () => {
  const base = shippedLevel();
  const original = { ...base, maxTurns: 6 };
  const edited = { ...base, title: 'Short copy', maxTurns: 1, rows: EXAMPLE_ROWS };
  const route = routeFor(original, 1)!;
  const downloads: Blob[] = [];

  beforeEach(() => {
    downloads.length = 0;
    URL.createObjectURL = (blob: Blob | MediaSource): string => {
      downloads.push(blob as Blob);
      return 'blob:test';
    };
    URL.revokeObjectURL = (): void => undefined;
    HTMLAnchorElement.prototype.click = (): void => undefined;
  });

  const importText = async (text: string): Promise<void> => {
    const input = el('import') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [{ name: 'saved.json', size: text.length, text: () => Promise.resolve(text) }], configurable: true });
    input.dispatchEvent(new Event('change'));
    await new Promise((resolve) => setTimeout(resolve, 0));
  };
  const exported = async (): Promise<ReturnType<typeof importFile>> => {
    click('export');
    const blob = downloads[downloads.length - 1]!;
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });
    return importFile(text);
  };

  it('keeps the edited title and turn limit through import, compare and export, and restore resets them', async () => {
    await importText(exportFile(original, edited, 1, route));
    expect(el('error').textContent).toBe('');
    expect(el('edited-text').textContent).toContain('of 1');

    for (const step of ['export', 'run'] as const) {
      if (step === 'run') click('run');
      const back = await exported();
      expect(back.ok).toBe(true);
      if (back.ok) {
        expect(back.file.edited.title).toBe('Short copy');
        expect(back.file.edited.maxTurns).toBe(1);
        expect(back.file.original.maxTurns).toBe(6);
        expect(back.file.original.title).toBe(base.title);
      }
    }

    click('restore');
    expect(el('status').textContent).toContain('whole original level');
    const restored = await exported();
    expect(restored.ok && restored.file.edited.title).toBe(base.title);
    expect(restored.ok && restored.file.edited.maxTurns).toBe(6);
  });

  it('shows a reason for a file whose route is empty, never wins or is refused, and changes nothing', async () => {
    for (const [moves, reason] of [
      [[], 'no moves'],
      [['light:1'], 'does not win'],
      [['light:5', 'wait'], 'is refused'],
    ] as const) {
      await importText(exportFile(original, edited, 1, [...moves]));
      expect(el('error').textContent).toContain(reason);
      expect(el('status').textContent).toBe('The file was not used.');
      expect(el('grid').getAttribute('aria-invalid')).toBe('true');
    }
    expect((el('grid') as HTMLTextAreaElement).value).toBe('2f1..\nm..#.\n.f...');
  });

  it('says the saved route wins again only from the actual result', async () => {
    click('example');
    click('restore');
    expect(el('status').textContent).toContain('wins again on turn 2');
  });
});

// Spec level-click-editor. Real click and key events on the real section of index.html.
describe('level compare click editor', () => {
  const tile = (side: string, row: number, col: number): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-compare="${side}-grid"] [data-row="${row}"][data-col="${col}"]`)!;
  const choose = (ch: string): void => {
    const radio = document.querySelector<HTMLInputElement>(`[data-compare="palette"] input[data-tile="${ch}"]`)!;
    radio.checked = true;
    radio.dispatchEvent(new Event('change'));
  };
  const result = (side: string): HTMLElement => el(`${side}-result`);
  const changed = (side: string): number => document.querySelectorAll(`[data-compare="${side}-grid"] [data-changed="true"]`).length;

  beforeEach(() => {
    document.body.innerHTML = section;
    setupCompare();
  });

  it('starts useful: both boards drawn as tiles, a labelled palette, and Won on both with nothing changed', () => {
    expect(document.querySelectorAll('[data-compare="palette"] label')).toHaveLength(10);
    expect(el('palette').textContent).toContain('Lantern 3');
    expect(tile('edited', 0, 1).getAttribute('aria-label')).toBe('Row 1, column 2: flower.');
    expect(tile('edited', 0, 1).tagName).toBe('BUTTON');
    expect(tile('original', 0, 1).tagName).toBe('SPAN');
    expect(el('original-result-label').textContent).toBe('Won');
    expect(el('edited-result-label').textContent).toBe('Won');
    expect(result('edited').dataset.won).toBe('true');
    expect(changed('original') + changed('edited')).toBe(0);
    expect(el('changes').textContent).toContain('No square is changed');
  });

  it('moves the flower with real clicks and marks the changed squares on both boards', () => {
    choose('.');
    click('start');
    tile('edited', 0, 1).click();
    expect((el('grid') as HTMLTextAreaElement).value).toBe('2.1..\nm..#.\n.f...');
    choose('f');
    tile('edited', 0, 3).click();
    expect((el('grid') as HTMLTextAreaElement).value).toBe(EXAMPLE_ROWS.join('\n'));
    expect(changed('original')).toBe(2);
    expect(changed('edited')).toBe(2);
    expect(tile('edited', 0, 3).textContent).toContain('≠');
    expect(tile('original', 0, 3).textContent).toContain('≠');
    expect(tile('edited', 0, 3).getAttribute('aria-label')).toContain('Changed: the original has empty.');
    expect(tile('original', 0, 1).getAttribute('aria-label') ?? tile('original', 0, 1).parentElement!.getAttribute('aria-label')).toContain('Changed');
    expect(el('changes').textContent).toContain('row 1, column 2: flower to empty');
    // The same saved moves, the true end of the route on each board.
    expect(el('original-result-label').textContent).toBe('Won');
    expect(result('original').dataset.won).toBe('true');
    expect(el('edited-result-label').textContent).toBe('Not won');
    expect(result('edited').dataset.won).toBe('false');
    expect(el('edited-result-detail').textContent).toContain('still in play');
    expect(el('status').textContent).toContain('edited board Not won');
    // Same outcome as the Example button.
    const viaClicks = el('first').textContent;
    click('example');
    expect(el('first').textContent).toBe(viaClicks);
    expect(el('first').textContent).toContain('On turn 2 (wait)');
  });

  it('clicking the flower back restores an identical board with no marker, and Restore does the same', () => {
    click('example');
    expect(changed('edited')).toBe(2);
    choose('.');
    tile('edited', 0, 3).click();
    choose('f');
    tile('edited', 0, 1).click();
    expect(changed('original') + changed('edited')).toBe(0);
    expect(el('edited-result-label').textContent).toBe('Won');
    expect(el('first').textContent).toBe('No move changes its outcome.');
    click('example');
    click('restore');
    expect(changed('edited')).toBe(0);
    expect((el('grid') as HTMLTextAreaElement).value).toBe('2f1..\nm..#.\n.f...');
  });

  it('pressing a square that already holds the tile changes nothing and says so', () => {
    choose('f');
    tile('edited', 0, 1).click();
    expect(el('status').textContent).toContain('already flower');
    expect(changed('edited')).toBe(0);
  });

  it('keeps an invalid half way edit visible, gives the edited board no result, and recovers', () => {
    choose('.');
    tile('edited', 0, 1).click();
    tile('edited', 2, 1).click();
    expect(el('error').textContent).not.toBe('');
    expect(el('grid').getAttribute('aria-invalid')).toBe('true');
    expect((el('grid') as HTMLTextAreaElement).value).toBe('2.1..\nm..#.\n.....');
    expect(tile('edited', 2, 1).dataset.ch).toBe('.');
    expect(el('edited-result-label').textContent).toBe('No result');
    expect(result('edited').dataset.won).toBe('none');
    expect(el('original-result-label').textContent).toBe('Won');
    expect((el('stale') as HTMLElement).hidden).toBe(false);
    expect(el('stale').textContent).toContain('last valid edit');
    expect(el('status').textContent).toContain('not a valid level');
    choose('f');
    tile('edited', 0, 3).click();
    expect(el('error').textContent).toBe('');
    expect((el('stale') as HTMLElement).hidden).toBe(true);
    expect(['Won', 'Not won']).toContain(el('edited-result-label').textContent);
  });

  it('keeps the text box and the tiles equal in both directions', () => {
    (el('grid') as HTMLTextAreaElement).value = EXAMPLE_ROWS.join('\n');
    click('run');
    expect(tile('edited', 0, 3).dataset.ch).toBe('f');
    expect(changed('edited')).toBe(2);
    expect(el('edited-result-label').textContent).toBe('Not won');
    (el('grid') as HTMLTextAreaElement).value = '2f1..\nm..#x\n.f...';
    click('run');
    expect(el('error').textContent).toContain('Row 2, column 5');
    expect(tile('edited', 1, 4).dataset.ch).toBe('.');
    expect(el('edited-result-label').textContent).toBe('No result');
  });

  it('moves between squares with the arrow keys, Home and End, and has one tab stop', () => {
    const key = (target: HTMLElement, name: string): void => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    };
    const stops = (): number => document.querySelectorAll('[data-compare="edited-grid"] [tabindex="0"]').length;
    expect(stops()).toBe(1);
    tile('edited', 0, 0).focus();
    key(tile('edited', 0, 0), 'ArrowRight');
    expect(document.activeElement).toBe(tile('edited', 0, 1));
    key(tile('edited', 0, 1), 'ArrowDown');
    expect(document.activeElement).toBe(tile('edited', 1, 1));
    key(tile('edited', 1, 1), 'End');
    expect(document.activeElement).toBe(tile('edited', 1, 4));
    key(tile('edited', 1, 4), 'ArrowRight');
    expect(document.activeElement).toBe(tile('edited', 1, 4));
    key(tile('edited', 1, 4), 'Home');
    expect(document.activeElement).toBe(tile('edited', 1, 0));
    key(tile('edited', 1, 0), 'ArrowUp');
    key(tile('edited', 0, 0), 'ArrowUp');
    expect(document.activeElement).toBe(tile('edited', 0, 0));
    expect(stops()).toBe(1);
    expect(tile('edited', 0, 0).getAttribute('tabindex')).toBe('0');
  });

  it('keeps focus on the pressed square after the board is drawn again', () => {
    choose('.');
    tile('edited', 0, 3).focus();
    tile('edited', 0, 3).click();
    choose('#');
    tile('edited', 0, 3).focus();
    tile('edited', 0, 4).click();
    expect(document.activeElement).toBe(tile('edited', 0, 4));
  });

  it('says in the step status that a frame is not the final result and repeats the final results', () => {
    click('example');
    click('start');
    expect(el('step-status').textContent).toContain('Start board');
    click('next');
    const text = el('step-status').textContent!;
    expect(text).toContain('Frame view, move 1 of 2');
    expect(text).toContain('not the final result');
    expect(text).toContain('still in play at this frame');
    expect(text).toContain('original board Won, edited board Not won');
    expect(el('original-text').textContent).toContain('not the final result');
    expect(el('edited-result-label').textContent).toBe('Not won');
    click('next');
    expect(el('step-status').textContent).toContain('move 2 of 2');
    expect(el('original-text').textContent).toContain('the last move');
    expect(el('original-result-label').textContent).toBe('Won');
  });

  it('offers one short link to the Broom Runner comparison, and the target exists on the page', () => {
    const link = el('to-jump') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('#jump-compare');
    expect(link.textContent).toContain('Broom Runner');
    expect(html).toContain('id="jump-compare"');
  });

  it('puts the text box under an advanced fold and gives phone sized tiles', () => {
    expect(document.querySelector('details.cmp-advanced [data-compare="grid"]')).not.toBeNull();
    expect(html).toMatch(/\.cmp-trow \{[^}]*repeat\(var\(--cols, 5\), minmax\(44px, 1fr\)\)/);
    expect(html).toMatch(/\.cmp-tile \{[^}]*width: 100%; min-width: 44px; min-height: 52px/);
    expect(html).toMatch(/\.cmp-scroll \{[^}]*overflow-x: auto/);
    expect(html).toMatch(/\.cmp-result strong \{[^}]*font-size: 36px/);
    expect(html).toMatch(/prefers-reduced-motion: reduce\) \{ \.cmp-tile/);
    expect(html).toMatch(/\.cmp-tile\[data-changed="true"\] \{ border: 3px dashed/);
  });

  it('exports the clicked edit and imports a legacy file back into the tiles', async () => {
    const downloads: Blob[] = [];
    URL.createObjectURL = (blob: Blob | MediaSource): string => {
      downloads.push(blob as Blob);
      return 'blob:test';
    };
    URL.revokeObjectURL = (): void => undefined;
    HTMLAnchorElement.prototype.click = (): void => undefined;
    choose('.');
    tile('edited', 0, 1).click();
    choose('f');
    tile('edited', 0, 3).click();
    click('export');
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(downloads[0]!);
    });
    const back = importFile(text);
    expect(back.ok && back.file.edited.rows).toEqual(EXAMPLE_ROWS);
    click('restore');
    expect(changed('edited')).toBe(0);
    const input = el('import') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [{ name: 'old.json', size: text.length, text: () => Promise.resolve(text) }], configurable: true });
    input.dispatchEvent(new Event('change'));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(tile('edited', 0, 3).dataset.ch).toBe('f');
    expect(changed('edited')).toBe(2);
    expect(el('edited-result-label').textContent).toBe('Not won');
    expect(el('original-result-label').textContent).toBe('Won');
  });
});
// Spec level-click-editor, close-out: one summary, two columns on a phone, facts under Details, rings on the drawn boards.
describe('level compare close-out', () => {
  beforeEach(() => {
    document.body.innerHTML = section;
    setupCompare();
  });

  it('shows one summary right under the buttons, and announces only the status region', () => {
    click('example');
    const summary = el('summary');
    expect(summary.textContent).toBe('Original board: Won on turn 2. Edited board: Not won. First difference: turn 2.');
    expect(summary.previousElementSibling?.classList.contains('cmp-row')).toBe(true);
    expect(summary.closest('[aria-live], [role="status"], [role="alert"]')).toBeNull();
    click('restore');
    expect(summary.textContent).toBe('Original board: Won on turn 2. Edited board: Won on turn 2. First difference: none.');
  });

  it('keeps both boards in two columns on a phone and scales the squares to the column', () => {
    expect(html).toMatch(/\.cmp-boards \{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
    expect(html).not.toMatch(/\.cmp-boards \{[^}]*grid-template-columns: minmax\(0, 1fr\); \}/);
    expect(html).toMatch(/\.cmp-tiles \{[^}]*width: 100%/);
  });

  it('holds the long text, the table and the search in one closed Details', () => {
    const details = document.querySelector<HTMLDetailsElement>('details.cmp-details')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')!.textContent).toBe('Details');
    click('example');
    for (const name of ['original-text', 'edited-text', 'original-squares', 'edited-squares', 'route', 'search', 'table', 'step-status', 'first']) {
      expect(details.contains(el(name)), name).toBe(true);
      expect(el(name).textContent!.length).toBeGreaterThan(0);
    }
    expect(el('frame-line').textContent).toContain('not the final result');
    expect(el('frame-line').textContent!.length).toBeLessThan(80);
  });

  it('rings every changed square on both drawn boards, exactly on the square of the view', () => {
    click('example');
    for (const side of ['original', 'edited']) {
      const rings = Array.from(el(`${side}-scene`).querySelectorAll('[data-changed-mark]'));
      expect(rings.map((r) => r.getAttribute('data-changed-mark'))).toEqual(['1,2', '1,4']);
      expect(rings[0]!.querySelector('title')!.textContent).toBe('Changed square: row 1, column 2');
      expect(el(`${side}-scene`).getAttribute('aria-label')).toContain('2 changed squares ringed.');
    }
    // The ring of row 1, column 2 sits on the flower sprite of the original board (same cell geometry).
    const sprite = el('original-scene').querySelector('svg')!.innerHTML;
    const ring = el('original-scene').querySelector('[data-changed-mark="1,2"] rect')!;
    const x = Number(ring.getAttribute('x')) - 1.5;
    expect(sprite).toContain(`x="${x}"`);
    click('restore');
    expect(document.querySelectorAll('[data-changed-mark]')).toHaveLength(0);
  });
});