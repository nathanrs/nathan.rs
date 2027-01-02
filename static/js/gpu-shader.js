// The queries, keys, values and weights are made up. Everything after them is computed.

import { appear, BEAT_MS, CELL, ease, figure, hash, KEY, lerp, mount, num, seg, snap, TITLE } from "./textbook.js";

const TOKENS = 16,
  WIDTH = 10;

const noise = (n) => 2 * hash(n) - 1;
const matrix = (rows, cols, at) => Array.from({ length: rows }, (_, i) => Array.from({ length: cols }, (_, j) => at(i, j)));
const wave = (i, j, shift) => Math.cos(0.19 * (Math.floor(j / 2) + 1) * (i - shift) - (j % 2) * (Math.PI / 2));

const Q = matrix(TOKENS, WIDTH, (i, j) => wave(i, j, 2) + 0.35 * noise(i * 17 + j)),
  K = matrix(WIDTH, TOKENS, (j, i) => wave(i, j, 0) + 0.35 * noise(i * 23 + j + 500)),
  V = matrix(TOKENS, WIDTH, (i, j) => Math.sin(0.5 * i + 1.3 * j) + 0.5 * noise(i * 29 + j + 900));

const partialProducts = (A, B) =>
  B.reduce((sums, row, k) => [...sums, sums.at(-1).map((out, i) => out.map((sum, j) => sum + A[i][k] * row[j]))], [matrix(A.length, B[0].length, () => 0)]);
const scores = partialProducts(Q, K);
const attention = scores.at(-1).map((row, i) => {
  const weights = row.map((score, j) => (j <= i ? Math.exp(score / Math.sqrt(WIDTH)) : 0)),
    total = weights.reduce((a, b) => a + b);
  return weights.map((weight) => weight / total);
});
const output = partialProducts(attention, V);

const outline = (g, x, y, w, h) => g.line([[snap(x), snap(y)], [snap(x + w), snap(y)], [snap(x + w), snap(y + h)], [snap(x), snap(y + h)], [snap(x), snap(y) - 0.5]]);
const largest = (rows) => Math.max(...rows.flat().map(Math.abs));

const SCORES_AT = BEAT_MS,
  SCORE_TERM = 0.45 * BEAT_MS,
  SOFTMAX_AT = SCORES_AT + WIDTH * SCORE_TERM + 0.6 * BEAT_MS,
  OUTPUT_AT = SOFTMAX_AT + 1.6 * BEAT_MS,
  OUTPUT_TERM = 0.28 * BEAT_MS,
  PLAY = OUTPUT_AT + TOKENS * OUTPUT_TERM;

function hero(canvas) {
  const narrow = (W) => W < 620,
    TIMES = 20,
    DROP = 44;
  const cellIn = (W) => (narrow(W) ? Math.min(8, (W - 1 - TIMES - 58) / (WIDTH + 2 * TOKENS)) : Math.min(8, (W - 1 - 2 * TIMES - 3 * 50) / (3 * TOKENS + 3 * WIDTH)));

  figure(canvas, { height: (W) => Math.ceil(TITLE + TOKENS * cellIn(W) * (narrow(W) ? 2 : 1) + (narrow(W) ? DROP + 24 : 0) + KEY + 2), play: PLAY }, (g, { W, t }) => {
    const cell = cellIn(W),
      long = TOKENS * cell,
      short = WIDTH * cell,
      arrow = narrow(W) ? W - 1 - TIMES - short - 2 * long : (W - 1 - 2 * TIMES - 3 * long - 3 * short) / 3;

    const texture = (name, x, y, rows, { scale = largest(rows), below, column, row } = {}) => {
      const [w, h] = [rows[0].length * cell, rows.length * cell];
      if (column >= 0) g.shaded(x + column * cell, y, cell, h);
      if (row >= 0) g.shaded(x, y + row * cell, w, cell);
      rows.forEach((values, i) => values.forEach((value, j) => g.value(x + (j + 0.5) * cell, y + (i + 0.5) * cell, value / scale, cell / 2 - 0.4)));
      outline(g, x, y, w, h);
      g.title(name, x, below ? y + h + 14 : y - 15);
    };
    const looping = (sums, start, each) => {
      const done = Math.max(0, Math.min(sums.length - 1, (t - start) / each)),
        k = Math.min(sums.length - 2, Math.floor(done)),
        share = ease(seg(done - k, 0, 0.7));
      return { rows: sums[k].map((values, i) => values.map((value, j) => lerp(value, sums[k + 1][i][j], share))), k: t >= start && done < sums.length - 1 ? k : -1 };
    };
    const score = looping(scores, SCORES_AT, SCORE_TERM),
      out = looping(output, OUTPUT_AT, OUTPUT_TERM),
      softened = ease(seg(t, SOFTMAX_AT, SOFTMAX_AT + 0.7 * BEAT_MS));

    const top = TITLE,
      mid = top + long / 2;
    let x = 0;
    texture("queries", x, top, Q, { column: score.k });
    g.symbol("×", (x += short) + TIMES / 2, mid, "center");
    texture("keys", (x += TIMES), mid - short / 2, K, { row: score.k });
    x += long;
    g.arrow([x, mid], [x + arrow, mid]);
    g.note("matmul", x + arrow / 2, mid - 12, "center");
    texture("scores", (x += arrow), top, score.rows, { scale: largest(scores.at(-1)) });

    const weights = attention.map((row) => row.map((weight) => weight * softened));
    let y = top;
    if (narrow(W)) {
      y += long + DROP;
      const down = snap(x + long / 2);
      g.arrow([down, top + long], [down, y]);
      g.note("softmax", down - 10, top + long + DROP / 2, "right");
    } else {
      x += long;
      g.arrow([x, mid], [x + arrow, mid]);
      g.note("softmax", x + arrow / 2, mid - 12, "center");
      x += arrow;
    }
    const below = narrow(W);
    texture("attention", x, y, weights, { scale: largest(attention), column: out.k, below });
    const middle = y + long / 2,
      valuesX = below ? x - TIMES - short : x + long + TIMES,
      outputX = below ? 0 : W - 1 - short;
    g.symbol("×", below ? x - TIMES / 2 : x + long + TIMES / 2, middle, "center");
    texture("values", valuesX, y, V, { row: out.k, below });
    const [from, to] = below ? [valuesX, outputX + short] : [valuesX + short, outputX];
    g.arrow([from, middle], [to, middle]);
    g.note("matmul", (from + to) / 2, middle - 12, "center");
    texture("output", outputX, y, out.rows, { scale: largest(output.at(-1)), below });
    g.key([["dot", "positive"], ["circle", "negative"]]);
  });
}

const A = [[2, 0, 1], [1, 3, -1], [0, 2, 2], [-1, 1, 3]],
  B = [[1, 0, 2, -1], [2, 1, 0, 3], [0, -2, 1, 1]],
  PIXEL = { row: 1, column: 2 };
const PRODUCT = A.map((row) => B[0].map((_, j) => row.reduce((sum, a, k) => sum + a * B[k][j], 0)));

function pixelFigure(canvas) {
  const TERMS = B.length,
    TIMES = 26,
    DROP = 30,
    SUM_W = 46,
    FIRST = 0.8 * BEAT_MS,
    EACH = 1.4 * BEAT_MS,
    WRITE = FIRST + TERMS * EACH;
  const mid = TITLE + (A.length * CELL) / 2,
    workY = TITLE + A.length * CELL + DROP;

  figure(canvas, { height: () => workY + CELL + 2, play: WRITE + 0.6 * BEAT_MS }, (g, { W, t }) => {
    const cell = Math.min(36, (W - 1 - 2 * TIMES) / (TERMS + 2 * B[0].length)),
      left = (W - 1 - 2 * TIMES - (TERMS + 2 * B[0].length) * cell) / 2;
    const grid = (rows, x, y, cellOf) => rows.forEach((values, i) => g.strip(x, y + i * CELL, CELL, values.map((v, j) => ({ w: cell, text: num(v), ...cellOf(i, j) }))));
    const read = (i) => ({ tone: "focus", shade: appear(t, FIRST + i * EACH) });

    const [aX, bX] = [left, left + TERMS * cell + TIMES],
      cX = bX + B[0].length * cell + TIMES;
    g.title("texture A", aX, 9);
    g.title("texture B", bX, mid - (TERMS * CELL) / 2 - 19);
    g.title("output texture", cX, 9);
    grid(A, aX, TITLE, (i, j) => i === PIXEL.row && read(j));
    grid(B, bX, mid - (TERMS * CELL) / 2, (i, j) => j === PIXEL.column && read(i));
    grid(PRODUCT, cX, TITLE, (i, j) => ({ alpha: appear(t, WRITE), tone: i === PIXEL.row && j === PIXEL.column ? "focus" : "plain" }));
    g.symbol("×", bX - TIMES / 2, mid, "center");
    g.title("=", cX - TIMES / 2, mid, "center");

    const termW = (cX - TIMES - aX - (TERMS - 1) * 20) / TERMS,
      sumX = cX + PIXEL.column * cell + cell / 2 - SUM_W / 2;
    let sum = 0;
    for (let i = 0; i < TERMS; i++) {
      const [a, b] = [A[PIXEL.row][i], B[i][PIXEL.column]],
        x = aX + i * (termW + 20),
        start = FIRST + i * EACH;
      g.box(x, workY, termW, CELL, { text: `${num(a)} × ${num(b)}`, alpha: appear(t, start), tone: "focus", shade: appear(t, start) });
      if (i) g.title("+", x - 10, workY + CELL / 2, "center");
      if (t >= start + 0.6 * BEAT_MS) sum += a * b;
    }
    g.arrow([aX + TERMS * termW + (TERMS - 1) * 20, workY + CELL / 2], [sumX, workY + CELL / 2]);
    g.box(sumX, workY, SUM_W, CELL, { text: num(sum), alpha: appear(t, FIRST + 0.6 * BEAT_MS) });
    g.arrow([sumX + SUM_W / 2, workY], [sumX + SUM_W / 2, TITLE + A.length * CELL]);
  });
}

const SIDE = 10,
  PASSES = 4;
const WEIGHTS = matrix(SIDE, SIDE, (i, j) => noise(i * 41 + j * 7 + 1300) * 0.62);
const gelu = (x) => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)));
const RESULTS = [matrix(SIDE, SIDE, (i, j) => noise(i * 13 + j * 3 + 2100))];
for (let p = 0; p < PASSES; p++) RESULTS.push(p % 2 ? RESULTS[p].map((row) => row.map(gelu)) : partialProducts(RESULTS[p], WEIGHTS).at(-1));

const normalized = RESULTS.map((rows) => rows.map((row) => row.map((value) => value / largest(rows))));

function pingPong(canvas) {
  const SHADER_W = 72,
    EACH = 2 * BEAT_MS,
    FIRST = 0.8 * BEAT_MS,
    DRAWN = 0.7 * BEAT_MS;
  const cellIn = (W) => (W < 480 ? 11 : 14);

  figure(canvas, { height: (W) => TITLE + SIDE * cellIn(W) + 2, play: FIRST + PASSES * EACH - 0.5 * BEAT_MS }, (g, { W, t }) => {
    const cell = cellIn(W),
      side = SIDE * cell,
      rightX = W - 1 - side;
    const pass = Math.min(PASSES - 1, Math.floor((t - FIRST) / EACH)),
      since = t - FIRST - pass * EACH;
    const running = (shader) => (pass >= 0 && pass % 2 === shader ? 1 - appear(since, EACH - 0.3 * BEAT_MS) : 0);
    const held = (texture) => {
      let rows = RESULTS[0].map((row) => row.map(() => 0));
      for (let k = texture; k <= PASSES; k += 2) {
        const share = k ? appear(t, FIRST + (k - 1) * EACH + DRAWN) : 1;
        rows = rows.map((row, i) => row.map((value, j) => lerp(value, normalized[k][i][j], share)));
      }
      return rows;
    };

    [["texture A", 0], ["texture B", rightX]].forEach(([name, x], i) => {
      held(i).forEach((row, r) => row.forEach((value, c) => g.value(x + (c + 0.5) * cell, TITLE + (r + 0.5) * cell, value, cell / 2 - 0.6)));
      g.faded(running(i), () => g.shaded(x, TITLE, side, side));
      outline(g, x, TITLE, side, side);
      g.title(name, x, 9);
    });

    const center = (W - 1) / 2;
    ["matmul", "GELU"].forEach((name, s) => {
      const y = TITLE + side * (s ? 0.75 : 0.25);
      const ends = [[side + 5, center - SHADER_W / 2 - 4], [center + SHADER_W / 2 + 4, rightX - 5]];
      for (const [from, to] of ends) g.vector([s ? to : from, snap(y)], [s ? from : to, snap(y)], { heavy: running(s) > 0.5 });
      g.box(center - SHADER_W / 2, y - CELL / 2, SHADER_W, CELL, { text: name, tone: "focus", shade: running(s) });
    });
  });
}

mount({ hero, pixel: pixelFigure, "ping-pong": pingPong });
