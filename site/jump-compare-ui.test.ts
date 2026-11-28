// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { setupJumpCompare } from './jump-compare-ui';

// Spec jump-compare. The page module is played with real click and input events on the real section of index.html.
const html = readFileSync(join(process.cwd(), 'site', 'index.html'), 'utf8');
const section = /<section class="jump"[\s\S]*?<\/section>/.exec(html)![0];
const el = (name: string): HTMLElement => document.querySelector<HTMLElement>(`[data-jump="${name}"]`)!;
const click = (name: string): void => el(name).click();

describe('jump compare page', () => {
  beforeEach(() => {
    document.body.innerHTML = section;
    setupJumpCompare();
  });

  it('is reachable by a direct anchor and from the page nav, and the grid has an area for it', () => {
    expect(html).toContain('id="jump-compare"');
    expect(html).toContain('href="#jump-compare"');
    expect(html.match(/"actions" "jump" "compare"/g)).toHaveLength(1);
    expect(html).toContain('"jump jump jump" "compare compare compare"');
  });

  it('starts on the original course with the first frame on the right and no earlier-jump button', () => {
    expect(el('before-value').textContent).toBe('0.37 s (22 frames)');
    expect(el('after-value').textContent).toBe('\u2013');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect(document.querySelector('[data-jump="earlier"]')).toBeNull();
    expect(document.body.textContent).not.toContain('Show the earlier jump');
    expect(el('left-scene').querySelector('svg')).not.toBeNull();
    expect(el('right-scene').querySelector('svg')).not.toBeNull();
    expect(el('right-scene').hidden).toBe(false);
  });

  it('one press on widen: old jump loses at 252, earlier jump wins at 235, 22 to 10 frames shown together', () => {
    click('widen');
    expect(el('status').textContent).toContain('loses at tick 241');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect(el('left-title').textContent).toBe('Old jump at tick 252');
    expect(el('right-title').textContent).toBe('Earlier jump at tick 235');
    expect(el('right-scene').querySelector('svg')).not.toBeNull();
    expect(document.body.textContent).not.toContain('Not shown yet');
    expect(el('before-value').textContent).toBe('0.37 s (22 frames)');
    expect(el('after-value').textContent).toBe('0.17 s (10 frames)');
    expect(el('tolerance').textContent).toContain('0.37 s (22 frames) before, 0.17 s (10 frames) after');
  });

  it('steps, scrubs and describes the lost board in words', () => {
    click('widen');
    (el('range') as HTMLInputElement).value = '300';
    el('range').dispatchEvent(new Event('input'));
    expect(el('left-text').textContent).toBe('Tick 241: fell into the gap, run lost; jump at tick 252 not yet taken.');
    click('restart');
    expect(el('tick').textContent).toBe('Tick 220 of 300');
    const rightBefore = el('right-text').textContent;
    click('step');
    expect(el('tick').textContent).toBe('Tick 221 of 300');
    expect(el('right-text').textContent).not.toBe(rightBefore);
    click('back');
    expect(el('tick').textContent).toBe('Tick 220 of 300');
  });

  it('reset returns to the original course', () => {
    click('widen');
    click('reset');
    expect(el('status').textContent).toContain('Reset');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect(el('after-value').textContent).toBe('–');
    expect((el('widen') as HTMLButtonElement).disabled).toBe(false);
    expect(el('right-scene').hidden).toBe(false);
    expect(el('right-text').textContent).toContain('Press "Widen');
  });
});
