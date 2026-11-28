// The page side of the level edit comparison (see level-compare.ts). It reads the grid box and a chosen
// file in this page, paints two boards and writes plain text. It makes no request and writes no storage.
import { paintSvg, type Json, type Viewport } from '@kit/core';
import { gardenTheme } from '../apps/garden/theme';
import { boardLayout } from '../apps/garden/src/view/scene';
import type { GardenState } from '../apps/garden/src/rules/state';
import { createPalette, createTileGrid } from './level-compare-editor';
import {
  EXAMPLE_ROWS,
  LIMITS,
  changeWords,
  changedSquares,
  checkLevel,
  compare,
  exportFile,
  importFile,
  levelDef,
  parseGridText,
  routeFor,
  setSquare,
  shippedLevel,
  tileName,
  type Comparison,
  type Frame,
  type Level,
} from './level-compare';

const VIEWPORT: Viewport = { width: 400, height: 300, safe: { top: 0, right: 0, bottom: 0, left: 0 } };

interface Model {
  original: Level;
  seed: number;
  route: string[];
  result: Comparison | null;
  editedLevel: Level | null;
  /** Id, title and turn limit of the edited copy. Only its rows come from the grid box. */
  editedMeta: Level;
  step: number;
  /** The rows of the tile boards. They may be an invalid level while the player is half way through an edit. */
  draft: string[];
  /** The tile the palette will place. */
  tile: string;
}

/**
 * The ring of every changed square, placed with boardLayout, the same function the view uses for its
 * sprites, so each ring sits exactly on its square. Squares that either board does not have get none.
 */
export function changeRings(state: GardenState, original: string[], edited: string[]): string {
  const { cell, left, top } = boardLayout(state, VIEWPORT);
  const rings = changedSquares(original, edited)
    .filter((c) => c.from !== null && c.to !== null && c.row <= state.h && c.col <= state.w)
    .map((c) => {
      const x = left + (c.col - 1) * cell + 1.5;
      const y = top + (c.row - 1) * cell + 1.5;
      const size = cell - 3;
      return `<g data-changed-mark="${c.row},${c.col}"><title>Changed square: row ${c.row}, column ${c.col}</title><rect x="${x}" y="${y}" width="${size}" height="${size}" rx="4" fill="none" stroke="#ff6fb5" stroke-width="3" stroke-dasharray="6 3"/></g>`;
    });
  return rings.length ? `<g data-changed-marks="true">${rings.join('')}</g>` : '';
}

function paint(level: Level, frame: Frame, other: Level): string {
  // The state comes from a real session of this level, so the board is the one the rules use.
  const def = levelDef(level);
  const svg = paintSvg(def.view(frame.state as Json, VIEWPORT), { sprites: gardenTheme.sprites });
  const rings = changeRings(frame.state as GardenState, level.rows, other.rows);
  return rings ? svg.replace(/<\/svg>$/, `${rings}</svg>`) : svg;
}

function q<T extends HTMLElement>(root: ParentNode, name: string): T {
  const found = root.querySelector<T>(`[data-compare="${name}"]`);
  if (!found) throw new Error(`The page has no element for "${name}".`);
  return found;
}

function item(text: string): HTMLLIElement {
  const li = document.createElement('li');
  li.textContent = text;
  return li;
}

export function setupCompare(): void {
  const root = document.querySelector<HTMLElement>('[data-compare="root"]');
  if (!root) return;
  const grid = q<HTMLTextAreaElement>(root, 'grid');
  const error = q(root, 'error');
  const status = q(root, 'status');
  const original = shippedLevel();
  const model: Model = { original, seed: 1, route: routeFor(original, 1) ?? [], result: null, editedLevel: null, editedMeta: { ...original, rows: [...original.rows] }, step: 0, draft: [...original.rows], tile: 'f' };
  const originalTiles = createTileGrid(q(root, 'original-grid'), 'original', () => undefined);
  const editedTiles = createTileGrid(q(root, 'edited-grid'), 'edited', (row, col) => pickSquare(row, col));
  const stepStatus = q(root, 'step-status');
  const editedBoard = q(root, 'edited-board');
  const finalLine = (): string => {
    const r = model.result;
    return r ? `Final results of the saved moves: original board ${r.outcomes.original.label}, edited board ${r.outcomes.edited.label}.` : '';
  };
  const setResult = (side: 'original' | 'edited', won: boolean | null, label: string, detail: string): void => {
    const box = q(root, `${side}-result`);
    box.dataset.won = won === null ? 'none' : String(won);
    q(root, `${side}-result-label`).textContent = label;
    q(root, `${side}-result-detail`).textContent = detail;
  };
  const markStale = (stale: boolean, why = ''): void => {
    editedBoard.dataset.stale = String(stale);
    const note = q(root, 'stale');
    note.hidden = !stale;
    note.textContent = stale ? `${why} The scene, the table and the search below still show the last valid edit, not the tiles above.` : '';
    if (stale) {
      setResult('edited', null, 'No result', 'The tiles are not a valid level.');
      q(root, 'summary').textContent = 'Edited board: no result. The tiles are not a valid level yet.';
    }
  };
  const refreshTiles = (): void => {
    originalTiles.render(model.original.rows, model.draft);
    editedTiles.render(model.draft, model.original.rows);
    q(root, 'changes').textContent = changeWords(changedSquares(model.original.rows, model.draft));
  };
  grid.value = original.rows.join('\n');

  const say = (text: string): void => {
    status.textContent = text;
  };
  const fail = (problems: string[] | null): void => {
    error.textContent = problems === null ? '' : problems.join(' ');
    grid.setAttribute('aria-invalid', String(problems !== null));
  };

  const showStep = (): void => {
    const result = model.result;
    if (!result || !model.editedLevel) return;
    const last = result.original.length - 1;
    model.step = Math.max(0, Math.min(last, model.step));
    const left = result.original[model.step]!;
    const right = result.edited[model.step]!;
    for (const [side, frame, level] of [
      ['original', left, model.original],
      ['edited', right, model.editedLevel],
    ] as const) {
      const scene = q(root, `${side}-scene`);
      scene.innerHTML = paint(level, frame, side === 'original' ? model.editedLevel : model.original);
      scene.setAttribute('role', 'img');
      const n = changedSquares(model.original.rows, model.editedLevel.rows).length;
      const rung = n ? ` ${n} changed square${n === 1 ? '' : 's'} ringed.` : '';
      scene.setAttribute('aria-label', `${side === 'original' ? 'Original' : 'Edited'} board. ${frame.text}${rung}`);
      const where =
        model.step === 0 ? 'Start board, before any move.' : `Frame at move ${model.step} of ${last}${model.step === last ? ', the last move' : ''}, not the final result.`;
      q(root, `${side}-text`).textContent = `${where} ${frame.text}`;
      q(root, `${side}-squares`).replaceChildren(...frame.squares.map(item));
    }
    q(root, 'step-label').textContent = model.step === 0 ? `Start board, before any move (${last} moves)` : `Move ${model.step} of ${last}: ${left.action}`;
    const short = (f: Frame): string =>
      !f.played ? 'move not played' : f.phase === 'won' ? 'won at this frame' : f.phase === 'lost' ? 'lost at this frame' : 'still in play at this frame';
    stepStatus.textContent = `${model.step === 0 ? 'Start board' : `Frame view, move ${model.step} of ${last}`}. This is one frame, not the final result. Original board: ${short(left)}. Edited board: ${short(right)}. ${finalLine()}`;
    q(root, 'frame-line').textContent =
      model.step === 0 ? 'Showing the start board, before any move.' : `Showing move ${model.step} of ${last}. This is one frame, not the final result.`;
    q<HTMLButtonElement>(root, 'prev').disabled = model.step === 0;
    q<HTMLButtonElement>(root, 'next').disabled = model.step === last;
    Array.from(q(root, 'table').querySelectorAll('tbody tr')).forEach((row, i) => {
      (row as HTMLElement).dataset.current = String(i + 1 === model.step);
    });
  };

  const showResult = (result: Comparison): void => {
    for (const side of ['original', 'edited'] as const) {
      const o = result.outcomes[side];
      setResult(side, o.won, o.label, `Saved moves: ${result.actions.join(', ') || 'none'}. ${o.detail}.`);
    }
    markStale(false);
    const end = (frames: Frame[]): string => {
      const o = result.outcomes;
      const last = frames[frames.length - 1]!;
      return frames === result.original ? (o.original.won ? `Won on turn ${last.turn}` : 'Not won') : o.edited.won ? `Won on turn ${last.turn}` : 'Not won';
    };
    const diff = result.difference ? `turn ${result.difference.turn}` : 'none';
    q(root, 'summary').textContent = `Original board: ${end(result.original)}. Edited board: ${end(result.edited)}. First difference: ${diff}.`;
    q(root, 'route').textContent = result.route;
    q(root, 'first').textContent = result.difference ? result.difference.text : 'No move changes its outcome.';
    q(root, 'first').dataset.changed = String(result.changed);
    q(root, 'search').textContent = `Search of the edited board, a separate check of all routes: ${result.search.text}`;
    q(root, 'search').dataset.kind = result.search.kind;
    const body = q(root, 'table').querySelector('tbody')!;
    body.replaceChildren(
      ...result.original.slice(1).map((frame, i) => {
        const other = result.edited[i + 1]!;
        const tr = document.createElement('tr');
        const same = frame.phase === other.phase && frame.moths.every((m, k) => JSON.stringify(m) === JSON.stringify(other.moths[k]));
        const cells = [`${frame.turn}`, frame.action ?? '', frame.text, other.text, same ? 'same' : 'different'];
        for (const text of cells) {
          const td = document.createElement('td');
          td.textContent = text;
          tr.append(td);
        }
        tr.dataset.same = String(same);
        return tr;
      }),
    );
    model.step = result.difference ? result.difference.turn : result.original.length - 1;
    showStep();
  };

  const run = (level: Level, announce = true): void => {
    model.editedLevel = level;
    model.result = compare(model.original, level, model.seed, model.route);
    showResult(model.result);
    if (announce) say(
      model.result.changed
        ? `Compared. The first changed outcome is on turn ${model.result.difference!.turn}.`
        : 'Compared. Every move of the saved route has the same outcome on both boards.',
    );
  };

  const compareFromBox = (): void => {
    const parsed = parseGridText(grid.value, model.editedMeta);
    if (!parsed.ok) {
      fail(parsed.problems);
      markStale(true, 'The text grid has problems.');
      say('The grid has problems. Nothing was compared.');
      return;
    }
    fail(null);
    model.draft = [...parsed.level.rows];
    refreshTiles();
    run(parsed.level);
  };

  /** Sets the draft, keeps the text box equal to it, and compares at once when the draft is a valid level. */
  const edit = (rows: string[], said: string): void => {
    model.draft = rows;
    grid.value = rows.join('\n');
    refreshTiles();
    const checked = checkLevel({ ...model.editedMeta, rows });
    if (!checked.ok) {
      fail(checked.problems);
      markStale(true, 'The tiles are not a valid level yet.');
      say(`${said} The tiles are not a valid level yet: ${checked.problems.join(' ')} The edited board has no result until this is fixed.`);
      return;
    }
    fail(null);
    run({ ...model.editedMeta, rows }, false);
    say(`${said} ${changeWords(changedSquares(model.original.rows, rows))} ${finalLine()}`);
  };

  function pickSquare(row: number, col: number): void {
    const was = model.draft[row]?.[col];
    const next = setSquare(model.draft, row, col, model.tile);
    if (was === undefined || next === null) return;
    const where = `Row ${row + 1}, column ${col + 1}`;
    if (was === model.tile) {
      say(`${where} is already ${tileName(was)}. Nothing changed.`);
      return;
    }
    edit(next, `${where} is now ${tileName(model.tile)}, was ${tileName(was)}.`);
  }
  createPalette(
    q(root, 'palette'),
    (ch) => {
      model.tile = ch;
      say(`Tile to place: ${tileName(ch)}. Press a square of the edited board.`);
    },
    model.tile,
  );

  q<HTMLFormElement>(root, 'form').addEventListener('submit', (event) => {
    event.preventDefault();
    compareFromBox();
  });
  q(root, 'example').addEventListener('click', () => {
    grid.value = EXAMPLE_ROWS.join('\n');
    compareFromBox();
  });
  q(root, 'restore').addEventListener('click', () => {
    model.editedMeta = { ...model.original, rows: [...model.original.rows] };
    grid.value = model.original.rows.join('\n');
    compareFromBox();
    const result = model.result;
    if (result) {
      const end = result.edited[result.edited.length - 1]!;
      const won = result.original[result.original.length - 1]!.phase === 'won' && end.phase === 'won';
      say(
        `Restored the whole original level (title, turn limit and rows). ${
          won ? `The saved route wins again on turn ${end.turn}.` : 'The saved route does not win on the restored copy.'
        }`,
      );
    }
  });
  q(root, 'prev').addEventListener('click', () => {
    model.step -= 1;
    showStep();
  });
  q(root, 'next').addEventListener('click', () => {
    model.step += 1;
    showStep();
  });
  q(root, 'start').addEventListener('click', () => {
    model.step = 0;
    showStep();
  });

  const exportLink = q<HTMLButtonElement>(root, 'export');
  exportLink.addEventListener('click', () => {
    const parsed = parseGridText(grid.value, model.editedMeta);
    if (!parsed.ok) {
      fail(parsed.problems);
      say('The grid has problems. Nothing was exported.');
      return;
    }
    fail(null);
    const text = exportFile(model.original, parsed.level, model.seed, model.route);
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'level-compare.json';
    a.click();
    URL.revokeObjectURL(url);
    say(`Exported level-compare.json (${new TextEncoder().encode(text).length} bytes). It holds both levels, the seed and the moves.`);
  });

  q<HTMLInputElement>(root, 'import').addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > LIMITS.maxFileBytes) {
      fail([`The file has ${file.size} bytes, and the most allowed is ${LIMITS.maxFileBytes}.`]);
      say('The file was not read.');
      return;
    }
    void file.text().then((text) => {
      const parsed = importFile(text);
      if (!parsed.ok) {
        fail(parsed.problems);
        say('The file was not used.');
        return;
      }
      fail(null);
      model.original = parsed.file.original;
      model.seed = parsed.file.seed;
      model.route = parsed.file.actions;
      model.editedMeta = { ...parsed.file.edited, rows: [...parsed.file.edited.rows] };
      model.draft = [...parsed.file.edited.rows];
      grid.value = parsed.file.edited.rows.join('\n');
      refreshTiles();
      run(parsed.file.edited);
      say(`Imported ${file.name}. The moves were played again on both boards. ${model.result!.changed ? `The first changed outcome is on turn ${model.result!.difference!.turn}.` : 'No outcome changed.'}`);
    });
  });

  refreshTiles();
  run({ ...original, rows: [...original.rows] });
  say('Ready. The edited copy starts equal to the original.');
}
