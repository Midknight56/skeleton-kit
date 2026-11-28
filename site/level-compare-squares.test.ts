import { describe, expect, it } from 'vitest';
import { EXAMPLE_ROWS, changeWords, changedSquares, compare, routeFor, setSquare, shippedLevel, tileName } from './level-compare';

// Spec level-click-editor. The squares and the final outcome of the saved moves, without a page.
describe('squares of the click editor', () => {
  const original = shippedLevel();

  it('sets one square, copies the rows and refuses a square outside the grid', () => {
    const next = setSquare(original.rows, 0, 1, '.');
    expect(next).toEqual(['2.1..', 'm..#.', '.f...']);
    expect(original.rows[0]).toBe('2f1..');
    expect(setSquare(original.rows, 3, 0, 'f')).toBeNull();
    expect(setSquare(original.rows, 0, 5, 'f')).toBeNull();
    expect(setSquare(original.rows, 0, 0, 'ff')).toBeNull();
  });

  it('lists the changed squares counted from 1, and none for identical rows', () => {
    expect(changedSquares(original.rows, original.rows)).toEqual([]);
    expect(changedSquares(original.rows, EXAMPLE_ROWS)).toEqual([
      { row: 1, col: 2, from: 'f', to: '.' },
      { row: 1, col: 4, from: '.', to: 'f' },
    ]);
    expect(changeWords(changedSquares(original.rows, EXAMPLE_ROWS))).toContain('row 1, column 2: flower to empty');
    expect(changeWords([])).toContain('No square is changed');
    expect(changedSquares(['ab'], ['a'])).toEqual([{ row: 1, col: 2, from: 'b', to: null }]);
    expect(tileName(null)).toBe('none');
  });

  it('reports the true end of the whole saved route on each board, not a middle frame', () => {
    const route = routeFor(original, 1)!;
    const same = compare(original, original, 1, route);
    expect(same.outcomes.original).toMatchObject({ won: true, label: 'Won' });
    expect(same.outcomes.edited).toEqual(same.outcomes.original);
    const moved = compare(original, { ...original, rows: EXAMPLE_ROWS }, 1, route);
    expect(moved.outcomes.original.label).toBe('Won');
    expect(moved.outcomes.edited).toMatchObject({ won: false, label: 'Not won' });
    expect(moved.outcomes.edited.detail).toContain('still in play');
    // The frame after the first move is in play on both boards, so a mid route frame never says Won.
    expect(moved.original[1]!.phase).toBe('playing');
    expect(moved.edited[1]!.phase).toBe('playing');
  });
});
