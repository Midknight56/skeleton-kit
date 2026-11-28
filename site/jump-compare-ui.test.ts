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

  it('starts on the original course with 22 good frames and a winning old jump', () => {
    expect(el('before-value').textContent).toBe('22');
    expect(el('tolerance').textContent).toContain('22 frames (0.37 s)');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect((el('earlier') as HTMLButtonElement).disabled).toBe(true);
    expect(el('left-scene').querySelector('svg')).not.toBeNull();
  });

  it('widens: the old jump loses at tick 241, then the earlier jump wins and shows 22 to 10', () => {
    click('widen');
    expect(el('status').textContent).toContain('loses at tick 241');
    expect(el('after-value').textContent).toBe('–');
    click('earlier');
    expect(el('status').textContent).toContain('tick 235');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect(el('after-value').textContent).toBe('10');
    expect(el('tolerance').textContent).toContain('10 frames (0.17 s)');
    expect(el('right-title').textContent).toBe('Earlier jump at tick 235');
    expect(el('right-scene').querySelector('svg')).not.toBeNull();
  });

  it('steps, scrubs and describes the lost board in words', () => {
    click('widen');
    (el('range') as HTMLInputElement).value = '300';
    el('range').dispatchEvent(new Event('input'));
    expect(el('left-text').textContent).toBe('Tick 241: fell into the gap, run lost; jump at tick 252 not yet taken.');
    click('restart');
    expect(el('tick').textContent).toBe('Tick 220 of 300');
    click('step');
    expect(el('tick').textContent).toBe('Tick 221 of 300');
    click('back');
    expect(el('tick').textContent).toBe('Tick 220 of 300');
  });

  it('reset returns to the original course', () => {
    click('widen');
    click('earlier');
    click('reset');
    expect(el('status').textContent).toContain('Reset');
    expect(el('status').textContent).toContain('wins at tick 687');
    expect(el('after-value').textContent).toBe('–');
    expect((el('widen') as HTMLButtonElement).disabled).toBe(false);
    expect(el('right-scene').hidden).toBe(true);
  });
});
