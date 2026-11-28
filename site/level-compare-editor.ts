// The tile boards of the level edit comparison. The edited board is a grid of buttons: a click, a touch,
// or Enter and Space on a focused square places the chosen tile. The original board is the same grid
// without buttons. Both mark every square that differs, with an outline and the sign ≠, never colour alone.
import { PALETTE, tileName } from './level-compare';

export type Side = 'original' | 'edited';

export interface TileGrid {
  host: HTMLElement;
  render(rows: string[], other: string[]): void;
}

function symbol(ch: string): string {
  return ch === '.' ? '·' : ch;
}

function shortName(ch: string): string {
  const name = tileName(ch);
  return name.startsWith('lantern') ? 'lantern' : name;
}

/** Builds the grid inside `host`. `pick` is called with 0 based row and column of a pressed square. */
export function createTileGrid(host: HTMLElement, side: Side, pick: (row: number, col: number) => void): TileGrid {
  let cursor = { row: 0, col: 0 };
  host.setAttribute('role', 'grid');
  host.classList.add('cmp-tiles');
  host.dataset.side = side;

  const cells = (): HTMLElement[] => Array.from(host.querySelectorAll<HTMLElement>('[data-row]'));
  const at = (row: number, col: number): HTMLElement | undefined => cells().find((c) => Number(c.dataset.row) === row && Number(c.dataset.col) === col);

  host.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button[data-row]');
    if (!target || side !== 'edited') return;
    const row = Number(target.dataset.row);
    const col = Number(target.dataset.col);
    cursor = { row, col };
    pick(row, col);
  });

  host.addEventListener('keydown', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button[data-row]');
    if (!target) return;
    const rows = new Set(cells().map((c) => c.dataset.row)).size;
    const cols = cells().length / Math.max(1, rows);
    let { row, col } = { row: Number(target.dataset.row), col: Number(target.dataset.col) };
    if (event.key === 'ArrowRight') col += 1;
    else if (event.key === 'ArrowLeft') col -= 1;
    else if (event.key === 'ArrowDown') row += 1;
    else if (event.key === 'ArrowUp') row -= 1;
    else if (event.key === 'Home') col = 0;
    else if (event.key === 'End') col = cols - 1;
    else return;
    event.preventDefault();
    row = Math.max(0, Math.min(rows - 1, row));
    col = Math.max(0, Math.min(cols - 1, col));
    const next = at(row, col);
    if (!next) return;
    cells().forEach((c) => c.setAttribute('tabindex', '-1'));
    next.setAttribute('tabindex', '0');
    next.focus();
    cursor = { row, col };
  });

  const render = (rows: string[], other: string[]): void => {
    const hadFocus = host.contains(document.activeElement);
    const width = Math.max(1, ...rows.map((r) => r.length));
    host.style.setProperty('--cols', String(width));
    const cursorRow = Math.min(cursor.row, rows.length - 1);
    const cursorCol = Math.min(cursor.col, (rows[cursorRow]?.length ?? 1) - 1);
    cursor = { row: Math.max(0, cursorRow), col: Math.max(0, cursorCol) };
    host.replaceChildren(
      ...rows.map((line, y) => {
        const tr = document.createElement('div');
        tr.setAttribute('role', 'row');
        tr.className = 'cmp-trow';
        Array.from(line).forEach((ch, x) => {
          const cell = document.createElement('div');
          cell.setAttribute('role', 'gridcell');
          cell.className = 'cmp-cell';
          const there = other[y]?.[x] ?? null;
          const changed = there !== ch;
          const where = `Row ${y + 1}, column ${x + 1}`;
          const note = changed
            ? side === 'edited'
              ? ` Changed: the original has ${tileName(there)}.`
              : ` Changed: the edited board has ${tileName(there)}.`
            : '';
          const face = document.createElement(side === 'edited' ? 'button' : 'span');
          face.className = 'cmp-tile';
          face.dataset.row = String(y);
          face.dataset.col = String(x);
          face.dataset.ch = ch;
          face.dataset.changed = String(changed);
          const label = `${where}: ${tileName(ch)}.${note}`;
          if (face instanceof HTMLButtonElement) {
            face.type = 'button';
            face.tabIndex = y === cursor.row && x === cursor.col ? 0 : -1;
            face.setAttribute('aria-label', label);
          } else {
            cell.setAttribute('aria-label', label);
          }
          const sym = document.createElement('span');
          sym.className = 'cmp-sym';
          sym.setAttribute('aria-hidden', 'true');
          sym.textContent = symbol(ch);
          const name = document.createElement('span');
          name.className = 'cmp-name';
          name.setAttribute('aria-hidden', 'true');
          name.textContent = shortName(ch);
          face.append(sym, name);
          if (changed) {
            const mark = document.createElement('span');
            mark.className = 'cmp-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.textContent = '≠';
            face.append(mark);
          }
          cell.append(face);
          tr.append(cell);
        });
        return tr;
      }),
    );
    if (hadFocus) at(cursor.row, cursor.col)?.focus();
  };

  return { host, render };
}

/** The palette of tiles as a group of radio buttons, so arrow keys move the choice. */
export function createPalette(host: HTMLElement, onChoose: (ch: string) => void, initial: string): void {
  host.replaceChildren(
    ...PALETTE.map((tile) => {
      const label = document.createElement('label');
      label.className = 'cmp-choice';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'cmp-tile';
      input.value = tile.ch;
      input.checked = tile.ch === initial;
      input.dataset.tile = tile.ch;
      input.addEventListener('change', () => {
        if (input.checked) onChoose(tile.ch);
      });
      const sym = document.createElement('span');
      sym.className = 'cmp-sym';
      sym.setAttribute('aria-hidden', 'true');
      sym.textContent = symbol(tile.ch);
      label.append(input, sym, document.createTextNode(` ${tile.name}`));
      return label;
    }),
  );
}
