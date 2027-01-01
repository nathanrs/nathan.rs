// The queries, keys and values are made up. Everything after them is computed.

import { BEAT_MS, ease, figure, hash, KEY, lerp, mount, seg, snap, TITLE } from "./textbook.js";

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
      g.line([[snap(x), snap(y)], [snap(x + w), snap(y)], [snap(x + w), snap(y + h)], [snap(x), snap(y + h)], [snap(x), snap(y) - 0.5]]);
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

mount({ hero });
