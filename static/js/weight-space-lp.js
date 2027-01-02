// weight-space-lp.json is recorded: GSM8K training problem 793 (middles skipped), repeated text in eight
// base model answers (16-token windows), and problem 4027 at three steering strengths.
// The timeline uses the pass times in Astra's released logs, with the 4.7-hour outage after hour 15.3 cut out. The residual stream, matrix and two-variable LP are made up.

import { appear, BEAT_MS, CELL, clamp, ease, figure, hash, KEY, lerp, loadJSON, mount, num, seg, snap, TITLE, width, wrap, written } from "./textbook.js";

const fmt = (n) => Math.round(n).toLocaleString("en-US");
const DATA = loadJSON("./weight-space-lp.json", import.meta.url);
const LIMIT = 32768;
const LINE = 17;
const TEXT_KEY = [
  ["focus", "new text"],
  ["wrong", "repeated text"],
];

const columns = (room, type = "code") => Math.floor(room / width("M", type));
const boxed = (line) => line.startsWith("\\boxed{");

function hero(canvas) {
  const GAP = 44,
    BAR = 14,
    BETWEEN = 14;
  const layout = (W) => (W < 600 ? { narrow: true, rows: 3, type: "codeSmall", line: 14, below: 0 } : { rows: 11, type: "code", line: LINE, below: 20 });
  const panelH = ({ rows, line, below }) => TITLE + rows * line + 10 + BAR + below;
  const heightOf = (L) => (L.narrow ? 2 * panelH(L) + BETWEEN : panelH(L)) + KEY;

  DATA.then(({ hero: { base, lp } }) => {
    const later = (tokens) => ({ text: `${fmt(tokens)} tokens later`, skip: true });
    const loopLines = base.tail.split("\n").slice(-4);
    const RUNS = [
      {
        name: "base model",
        end: "cut off with no answer",
        parts: [
          { text: base.intro, until: 3, tokens: base.intro_tok },
          { ...later(base.onset_tok - base.intro_tok), until: 3.5, tokens: base.onset_tok - 60 },
          { text: base.onset_text.split("\n").slice(0, -1).join("\n"), until: 5, tokens: base.onset_tok },
          { text: Array(40).fill(loopLines.join("\n")).join("\n"), until: 14, tokens: LIMIT, repeated: true },
        ],
      },
      {
        name: "with the LP edit",
        end: "answered 44",
        parts: [
          { text: lp.intro, until: 3, tokens: lp.intro_tok },
          { ...later(lp.end_tok - lp.intro_tok), until: 3.5, tokens: lp.end_tok },
          { text: lp.end.replace(/\n{3,}/g, "\n\n"), until: 8, tokens: lp.n },
        ],
      },
    ];

    figure(canvas, { height: (W) => heightOf(layout(W)), play: 14 * BEAT_MS }, (g, { W, t }) => {
      const L = layout(W),
        { narrow, rows, type, line: lineH } = L,
        w = narrow ? W : (W - GAP) / 2;

      RUNS.forEach(({ name, end, parts }, r) => {
        const x = narrow ? 0 : r * (w + GAP),
          y = narrow ? r * (panelH(L) + BETWEEN) : 0;
        const lines = [];
        let tokens = 0,
          repeated = 0,
          from = 0,
          done = true;
        parts.forEach(({ text, until, skip, repeated: again, tokens: upTo }, p) => {
          const all = skip ? [{ text, skip }] : wrap(narrow ? text.replace(/\n+/g, "\n") : text, columns(w, type)).map((text) => ({ text }));
          const part = lerp(p ? 0 : rows / all.length, 1, seg(t / BEAT_MS, from, until));
          lines.push(...all.slice(0, Math.round(all.length * part)));
          if (again) repeated = (upTo - tokens) * part;
          tokens = lerp(tokens, upTo, part);
          from = until;
          done = part === 1;
        });

        g.title(name, x, y + 9);
        g.data(`${fmt(tokens)} tokens`, x + w, y + 9, "right");
        lines.slice(-rows).forEach((line, i) => {
          const mid = y + TITLE + (i + 0.5) * lineH;
          if (line.skip) return g.note(line.text, x + w / 2, mid, "center");
          if (r && boxed(line.text)) g.box(x, mid - (lineH + 1) / 2, width(line.text, type) + 8, lineH + 1, { tone: "focus" });
          g[type](line.text, x + (r && boxed(line.text) ? 4 : 0), mid);
        });

        const barY = y + TITLE + rows * lineH + 10;
        budget(g, x, barY, w - 1, BAR, tokens - repeated, repeated);
        g.faded(done ? 1 : 0, () => (narrow ? g.note(end, x + g.width(name, "title") + 8, y + 9) : g.data(end, x, barY + BAR + 12)));
        if (!narrow) g.note(`limit, ${fmt(LIMIT)} tokens`, x + w, barY + BAR + 12, "right");
      });
      g.key(TEXT_KEY);
    });
  });
}

function budget(g, x, y, w, h, fresh, repeated) {
  const at = w / LIMIT;
  const cells = [
    { w: fresh * at, tone: "focus" },
    { w: repeated * at, tone: "wrong" },
    { w: (LIMIT - fresh - repeated) * at },
  ];
  g.strip(x, y, h, cells.filter((cell) => cell.w > 0));
}

function loopTraceFigure(canvas) {
  const ROW = 24,
    BAR = 16,
    REPEATED = 0.5;
  DATA.then(({ profiles }) => {
    const answers = profiles.map(({ bins, n }) => {
      const runs = [];
      bins.forEach((share, b) => {
        const tone = share > REPEATED ? "wrong" : "focus",
          end = Math.min(n, ((b + 1) * LIMIT) / 128);
        if (runs.at(-1)?.tone === tone) runs.at(-1).end = end;
        else runs.push({ tone, from: runs.at(-1)?.end ?? 0, end });
      });
      return { runs, n };
    });

    figure(canvas, { height: () => answers.length * ROW + 18 + KEY, play: 8.5 * BEAT_MS }, (g, { W, t }) => {
      const at = (W - 1) / LIMIT,
        now = ease(seg(t, 0.5 * BEAT_MS, 8.5 * BEAT_MS)) * LIMIT;
      answers.forEach(({ runs, n }, i) => {
        const y = i * ROW + 1;
        const cells = runs.filter((run) => run.from < now).map(({ tone, from, end }) => ({ tone, w: (Math.min(end, now) - from) * at }));
        const filled = Math.min(n, now);
        if (filled < LIMIT) cells.push({ w: (LIMIT - filled) * at });
        g.strip(0, y, BAR, cells);
        if (n < LIMIT && now >= n) g.data("answered", n * at + 8, y + BAR / 2 + 1);
      });
      const axis = answers.length * ROW + 8;
      g.data("0", 0, axis);
      g.data(fmt(LIMIT / 2), W / 2, axis, "center");
      g.data(`${fmt(LIMIT)} tokens`, W, axis, "right");
      g.key(TEXT_KEY);
    });
  });
}

const gauss = (n) => Math.sqrt(-2 * Math.log(Math.max(1e-6, hash(n)))) * Math.cos(2 * Math.PI * hash(n + 0.5));
const cloud = (count, [cx, cy], [sx, sy], seed) =>
  Array.from({ length: count }, (_, i) => [cx + clamp(gauss(seed + i * 3), -2, 2) * sx, cy + clamp(gauss(seed + i * 3 + 1), -2, 2) * sy]);
const average = (points) => [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);

function loopDirectionFigure(canvas) {
  const productive = cloud(70, [0, 0], [0.62, 0.4], 1),
    looping = cloud(34, [3.1, 0.85], [0.28, 0.2], 400);
  const means = [average(productive), average(looping)];
  const LEAVES = 16,
    ARRIVES = 22,
    STEPS = 32;
  const steps = [[-0.6, 0.3]];
  for (let i = 1; i < STEPS; i++) {
    const home = [3.1, 0.85].map((v) => v * seg(i, LEAVES, ARRIVES)),
      reach = lerp(0.3, 0.13, seg(i, LEAVES, ARRIVES));
    steps.push(steps[i - 1].map((v, d) => lerp(v, home[d], i < LEAVES ? 0.2 : 0.75) + clamp(gauss(1300 + 3 * i + d), -1.7, 1.7) * reach * (d ? 0.75 : 1)));
  }
  const STEP = 0.28 * BEAT_MS,
    MOVED = steps.length * STEP;
  const scale = (W) => Math.min(118, W / 5.2);

  figure(canvas, { height: (W) => Math.round(2.15 * scale(W)) + 22, play: MOVED + 1.3 * BEAT_MS }, (g, { W, t }) => {
    const s = scale(W),
      at = ([x, y]) => [W / 2 + (x - 1.2) * s, (1.3 - y) * s];
    for (const p of productive) g.circle(...at(p));
    for (const p of looping) g.dot(...at(p), 2.5);

    const k = Math.min(steps.length - 1, Math.floor(t / STEP)),
      token = steps[k].map((v, d) => lerp(steps[Math.max(0, k - 1)][d], v, ease(seg(t, k * STEP, (k + 0.8) * STEP))));
    g.line([...steps.slice(0, k), token].map(at));
    g.circle(...at(token), 6, "focus");

    const grow = ease(seg(t, MOVED, MOVED + BEAT_MS));
    if (grow > 0) {
      const [from, to] = means.map(at);
      const tip = [lerp(from[0], to[0], grow), lerp(from[1], to[1], grow)];
      g.vector(from, tip, { heavy: true });
      g.faded(appear(t, MOVED + BEAT_MS), () => g.symbol("u", (from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 15, "center"));
    }
    const names = Math.round(2.15 * s) + 12;
    g.data("productive tokens", at([0, 0])[0], names, "center");
    g.data("looping tokens", at([3.1, 0])[0], at([0, 0.42])[1] + 14, "center");
  });
}

function downProjFigure(canvas) {
  const H_VALUES = [0.9, -0.5, 0.2, 0.7, 0, -0.8, 0.4, 0.6],
    COLS = H_VALUES.length,
    ROWS = 10;
  const COLUMNS = H_VALUES.map((_, j) => Array.from({ length: ROWS }, (_, i) => clamp(0.5 * gauss(i * 31 + j * 7 + 3), -1, 1)));
  const scaled = COLUMNS.map((column, j) => column.map((value) => value * H_VALUES[j]));
  const sums = scaled.reduce((sums, column) => [...sums, column.map((value, i) => sums.at(-1)[i] + value)], [Array(ROWS).fill(0)]);
  const largest = Math.max(...sums.flat().map(Math.abs));

  const EACH = 1.3 * BEAT_MS,
    LEAVES = 0.15 * EACH,
    LANDS = 0.6 * EACH,
    ADDED = 0.9 * EACH;
  const SUM_LINE = 24,
    H_TO_W = 8,
    NAMES = 26;
  const sub = (j) => "₁₂₃₄₅₆₇₈"[j],
    term = (j) => `h${sub(j)}w${sub(j)}`;

  const narrow = (W) => W < 520,
    cellIn = (W) => (narrow(W) ? Math.min(21, Math.floor((W - NAMES) / 15.2)) : Math.min(32, Math.floor((W - NAMES) / 17.9))),
    top = (W) => SUM_LINE * (narrow(W) ? 2 : 1) + 8 + CELL + H_TO_W;

  figure(canvas, { height: (W) => top(W) + ROWS * cellIn(W) + 20 + KEY, play: COLS * EACH }, (g, { W, t }) => {
    const cell = cellIn(W),
      tall = ROWS * cell,
      barsW = cell * (narrow(W) ? 4 : 5.5),
      gaps = narrow(W) ? [1.3 * cell, 0.8 * cell] : [2.2 * cell, 1.2 * cell];
    const x0 = Math.round((W - NAMES - (COLS + 1) * cell - gaps[0] - gaps[1] - barsW) / 2) + NAMES,
      y0 = top(W),
      slotX = x0 + COLS * cell + gaps[0],
      barsX = slotX + cell + gaps[1],
      zero = snap(barsX + barsW / 2);
    const k = Math.min(COLS - 1, Math.floor(t / EACH)),
      since = t - k * EACH;
    const inPlay = (j) => ({ tone: j === k ? "focus" : "plain", shade: (k ? appear(since, 0) : 1) - appear(since, EACH - 300) });
    const column = (x, values) => values.forEach((value, i) => g.value(x + cell / 2, y0 + (i + 0.5) * cell, value, cell / 2 - 2));

    const perLine = narrow(W) ? COLS / 2 : COLS;
    for (let first = 0; first < COLS; first += perLine) {
      const y = 11 + (first / perLine) * SUM_LINE,
        plus = 20,
        lead = g.width("Wh =", "symbol") + 10;
      let x = (W - lead - perLine * (g.width(term(0), "symbol") + plus) + plus) / 2 + lead;
      g.symbol(first ? "+" : "Wh =", x - 10, y, "right");
      for (let j = first; j < first + perLine; j++) {
        const w = g.width(term(j), "symbol");
        if (j === k) g.faded(inPlay(j).shade, () => g.shaded(x - 4, y - 11, w + 8, 22));
        g.symbol(term(j), x, y);
        if (j + 1 < first + perLine) g.symbol("+", x + w + plus / 2, y, "center");
        x += w + plus;
      }
    }

    g.symbol("h", x0 - 10, y0 - H_TO_W - CELL / 2, "right");
    g.strip(x0, y0 - H_TO_W - CELL, CELL, H_VALUES.map((h, j) => ({ w: cell, text: narrow(W) ? num(h).replace("0.", ".") : num(h), ...inPlay(j) })));
    g.symbol("W", x0 - 10, y0 + tall / 2, "right");
    g.strip(x0, y0, tall, COLUMNS.map((_, j) => ({ w: cell, ...inPlay(j) })));
    COLUMNS.forEach((values, j) => {
      column(x0 + j * cell, values);
      g.symbol(`w${sub(j)}`, x0 + (j + 0.5) * cell, y0 + tall + 13, "center");
    });

    g.box(slotX, y0, cell, tall);
    g.symbol(term(k && since < LEAVES ? k - 1 : k), slotX + cell / 2, y0 + tall + 13, "center");
    const moved = ease(seg(since, LEAVES, LANDS)),
      multiplied = ease(seg(since, LEAVES, lerp(LEAVES, LANDS, 0.7)));
    if (k && since < LEAVES) g.faded(1 - seg(since, 0, LEAVES), () => column(slotX, scaled[k - 1]));
    if (moved > 0) {
      const x = lerp(x0 + k * cell, slotX, moved);
      g.box(x, y0, cell, tall, inPlay(k));
      column(x, COLUMNS[k].map((value, i) => lerp(value, scaled[k][i], multiplied)));
    }

    const added = ease(seg(since, LANDS, ADDED));
    sums[k].forEach((sum, i) => {
      const w = (lerp(sum, sums[k + 1][i], added) / largest) * (barsW / 2);
      if (Math.abs(w) > 0.5) g.bar(Math.min(zero, zero + w), y0 + (i + 0.5) * cell, Math.abs(w), { tone: "focus" });
    });
    g.line([[zero, y0], [zero, y0 + tall]]);
    g.symbol("Wh", zero, y0 + tall + 13, "center");
    g.key([["dot", "positive"], ["circle", "negative"]]);
  });
}

function flipFigure(canvas) {
  const STOPS = [0, 1, 6],
    TOP = 22,
    MOVE = 2 * BEAT_MS,
    REST = 1.5 * BEAT_MS;

  figure(canvas, { height: (W) => TOP + Math.round(1.35 * unit(W)) + 46, play: 2 * (MOVE + REST) }, (g, { W, t }) => {
    const a = unit(W),
      ox = Math.round(W / 2 + 1.85 * a),
      oy = TOP + Math.round(1.35 * a);
    const along = (alpha) => ox + (1 - alpha) * a;
    const first = ease(seg(t, REST, REST + MOVE)),
      second = ease(seg(t, 2 * REST + MOVE, 2 * (REST + MOVE)));
    const alpha = first + 5 * second,
      foot = along(alpha);

    g.line([[along(6.5), snap(oy)], [ox + 1.5 * a, snap(oy)]]);
    for (const stop of STOPS) {
      const x = along(stop);
      g.line([[ox, oy], [x, TOP]], { dashed: true });
      g.line([[snap(x), TOP], [snap(x), oy]], { dashed: true });
      g.data(`α = ${stop}`, x, 9, "center");
    }
    g.vector([ox, oy], [foot, TOP], { heavy: true });
    if (Math.abs(foot - ox) > 2) g.box(Math.min(ox, foot), oy + 5, Math.abs(foot - ox), 12, { tone: "focus" });
    ["a", "0", "−5a"].forEach((name, i) => g.symbol(name, along(STOPS[i]), oy + 32, "center"));
    g.head([ox, snap(oy)], [ox + 1.5 * a, snap(oy)]);
    g.symbol("u", ox + 1.5 * a + 8, oy);
  });
  function unit(W) {
    return Math.min(84, (W - 60) / 7.3);
  }
}

const PASS_H = [0.13, 0.22, 0.26, 0.41, 2.13, 2.4, 2.64, 2.83, 3.0, 3.35, 3.78, 4.18, 4.8, 4.83, 5.28, 5.56, 5.59, 5.64, 6.08, 6.74, 7.39, 7.61, 7.88, 8.04, 8.08, 8.1, 8.41, 8.54, 8.67, 8.97, 9.52, 9.54, 9.84, 10.35, 10.69, 10.99, 11.22, 11.48, 11.89, 12.18, 12.5, 12.8, 13.07, 13.42, 13.88, 14.28, 14.58, 14.97, 15.26, 15.58];
const FOUND_U = 0.26,
  PICKED = 2.33,
  FROZEN = 10.03,
  END = 15.65;
const STAGE = 26,
  NAMES = 84;

function mixed(g, text, x, y) {
  text.split("*").forEach((part, i) => {
    const type = i % 2 ? "symbol" : "data";
    g[type](part, x, y);
    x += g.width(part, type);
  });
}

function stage(g, at, y, [from, to], now) {
  const w = at(to) - at(from),
    done = seg(now, from, to) * w;
  g.strip(at(from), y - 7, 14, [{ w: done, tone: "focus" }, { w: w - done }].filter((cell) => cell.w > 0));
}

function hours(g, { W, y, until, every }) {
  const at = (h) => NAMES + (h / until) * (W - NAMES - 1);
  g.line([[NAMES, snap(y)], [W, snap(y)]]);
  for (let h = 0; h <= until; h += every) {
    g.line([[snap(at(h)), y], [snap(at(h)), y + 4]]);
    g.data(h ? `${h} h` : "0", at(h), y + 14, h + every > until && at(h) > W - 20 ? "right" : "center");
  }
  return at;
}

function timelineFigure(canvas) {
  const ROWS = 5,
    BOTTOM = ROWS * STAGE;
  figure(canvas, { height: () => BOTTOM + 22, play: 8.5 * BEAT_MS }, (g, { W, t }) => {
    const at = hours(g, { W, y: BOTTOM, until: END, every: 5 });
    const now = ease(seg(t, 0.5 * BEAT_MS, 8.5 * BEAT_MS)) * END;
    const middle = (row) => (row + 0.5) * STAGE - 2;
    ["find *u*", "pick layers", "find *v*", "confirm", "passes"].forEach((name, row) => mixed(g, name, 0, middle(row)));
    g.line([[snap(at(FROZEN)), 0], [snap(at(FROZEN)), BOTTOM]], { dashed: true });
    g.note("edit frozen", at(FROZEN) + 8, STAGE / 2 - 2);
    [[0, 0, FOUND_U], [1, FOUND_U, PICKED], [2, PICKED, FROZEN], [3, FROZEN, END]].forEach(([row, ...span]) => stage(g, at, middle(row), span, now));
    g.data("15 min", at(FOUND_U) + 8, middle(0));
    g.data("2 h", at(PICKED) + 8, middle(1));
    g.data("8 h", at(FROZEN) + 8, middle(2));
    g.data("6 h", at(FROZEN) - 8, middle(3), "right");
    const passY = middle(4);
    for (const h of PASS_H) if (h <= now) g.line([[snap(at(h)), passY - 6], [snap(at(h)), passY + 6]]);
  });
}

function timelineLPFigure(canvas) {
  const ROWS = 4,
    BOTTOM = ROWS * STAGE,
    SOLVES = 2 / 60;
  figure(canvas, { height: () => BOTTOM + 22, play: 8.5 * BEAT_MS }, (g, { W, t }) => {
    const at = hours(g, { W, y: BOTTOM, until: FROZEN, every: 2 });
    const now = seg(t, 0.5 * BEAT_MS, 8.5 * BEAT_MS) * FROZEN;
    const middle = (row) => (row + 0.5) * STAGE - 2;
    ["find *u*", "pick layers", "*v*, by Astra", "*v*, by LP"].forEach((name, row) => mixed(g, name, 0, middle(row)));
    [[0, FOUND_U], [FOUND_U, PICKED], [PICKED, FROZEN], [PICKED, PICKED + SOLVES]].forEach((span, row) => stage(g, at, middle(row), span, now));
    if (now >= PICKED + SOLVES) g.data("about 1 min per solve", at(PICKED) + 12, middle(3));
  });
}

const CONSTRAINTS = [
  { a: [1, 0.3], b: -1 },
  { a: [0.8, -0.5], b: -1 },
  { a: [0.2, 1], b: 0.6 },
  { a: [-0.2, -1], b: 0.6 },
];
const VIEW = { x: [-3.2, 1.5], y: [-1.5, 1.5] };

function keepSide(polygon, { a, b }) {
  const over = (p) => a[0] * p[0] + a[1] * p[1] - b;
  return polygon.flatMap((p, i) => {
    const q = polygon[(i + 1) % polygon.length],
      [fp, fq] = [over(p), over(q)];
    const cut = fp / (fp - fq);
    return [...(fp <= 0 ? [p] : []), ...(fp * fq < 0 ? [[lerp(p[0], q[0], cut), lerp(p[1], q[1], cut)]] : [])];
  });
}

function boundary({ a, b }) {
  const points = [
    ...VIEW.x.map((x) => [x, (b - a[0] * x) / a[1]]).filter(([, y]) => y >= VIEW.y[0] && y <= VIEW.y[1]),
    ...VIEW.y.map((y) => [(b - a[1] * y) / a[0], y]).filter(([x]) => x > VIEW.x[0] && x < VIEW.x[1]),
  ];
  return points.sort((p, q) => p[0] - q[0]);
}

function l1Figure(canvas) {
  const corners = [[VIEW.x[0], VIEW.y[0]], [VIEW.x[1], VIEW.y[0]], [VIEW.x[1], VIEW.y[1]], [VIEW.x[0], VIEW.y[1]]];
  const feasible = CONSTRAINTS.reduce(keepSide, corners);
  const onAxis = CONSTRAINTS.slice(0, 2).map(({ a, b }) => b / a[0]);
  const touch = Math.min(...onAxis);
  const NAME = 66;
  const scale = (W) => Math.min(92, (W - NAME) / (VIEW.x[1] - VIEW.x[0]));

  figure(canvas, { height: (W) => Math.round((VIEW.y[1] - VIEW.y[0]) * scale(W)) + 2, play: 4.3 * BEAT_MS }, (g, { W, t }) => {
    const s = scale(W),
      left = (W - NAME - (VIEW.x[1] - VIEW.x[0]) * s) / 2;
    const at = ([x, y]) => [left + (x - VIEW.x[0]) * s, 1 + (VIEW.y[1] - y) * s];
    const axis = (from, to) => g.line([at(from).map(snap), at(to).map(snap)]);

    g.area(feasible.map(at));
    axis([VIEW.x[0], 0], [VIEW.x[1], 0]);
    axis([0, VIEW.y[0]], [0, VIEW.y[1]]);
    g.symbol("v₁", at([VIEW.x[1], 0])[0] + 5, at([0, 0])[1]);
    g.symbol("v₂", at([0, 0])[0] + 7, at([0, VIEW.y[1]])[1] + 9);
    const ends = CONSTRAINTS.map((c) => boundary(c).map(at));
    for (const line of ends) g.line(line);
    g.note("looping", ends[0][0][0] - 6, 9, "right");
    g.note("looping", ends[1][0][0] + 14, ends[1][0][1] - 9);
    for (const [, [x, y]] of ends.slice(2)) g.note("productive", x + 6, y);
    const middle = at(average(feasible));
    g.data("feasible", middle[0] - 8, middle[1] - 14, "center");

    const r = Math.abs(touch) * ease(seg(t, 0.8 * BEAT_MS, 4 * BEAT_MS));
    if (r > 0) g.line([[r, 0], [0, r], [-r, 0], [0, -r], [r, 0]].map(at), { heavy: true });
    g.faded(appear(t, 4 * BEAT_MS), () => {
      const [x, y] = at([touch, 0]);
      g.dot(x, y, 4);
      g.symbol("v₂ = 0", x - 9, y - 13, "right");
    });
  });
}

function benchmarksFigure(canvas) {
  const MODELS = ["base model", "Astra’s edit", "LP, Astra’s *u*", "LP, heuristic *u*"];
  const BENCHMARKS = [
    { name: "GSM8K test", scores: [14.1, 68.2, 69.6, 65.4] },
    { name: "MATH-500", scores: [7.0, 50.9, 51.7, 47.8] },
    { name: "unseen training", scores: [12.1, 53.3, 56.6, 54.9] },
    { name: "IFEval", scores: [22.9, 61.9, 59.7, 60.4] },
  ];
  const ROW = 23,
    GROUP = TITLE + MODELS.length * ROW,
    NAME = 112,
    SCORE = 34,
    FULL = 75;
  const perRow = (W) => (W < 560 ? 2 : 4);

  figure(canvas, { height: (W) => (4 / perRow(W)) * (GROUP + 16) - 16 }, (g, { W }) => {
    const across = perRow(W),
      each = (W - NAME + 16) / across,
      full = each - 16 - SCORE;
    BENCHMARKS.forEach(({ name, scores }, b) => {
      const x = NAME + (b % across) * each,
        y = Math.floor(b / across) * (GROUP + 16);
      const long = (score) => (score / FULL) * full;
      g.title(name, x, y + 9);
      scores.forEach((score, m) => {
        const mid = y + TITLE + (m + 0.5) * ROW - 2;
        if (b % across === 0) mixed(g, MODELS[m], 0, mid);
        g.bar(x, mid, long(score), { tone: m ? "focus" : "plain" });
        g.data(score.toFixed(1), x + long(score) + 6, mid);
      });
      const baseX = snap(x + long(scores[0]));
      g.line([[baseX, y + TITLE + 1.5 * ROW - 14], [baseX, y + GROUP - 2]], { dashed: true });
    });
  });
}

function doseFigure(canvas) {
  const GAP = 20,
    PAD = 9,
    CHAR_MS = 0.02 * BEAT_MS,
    START = 0.8 * BEAT_MS;
  const narrow = (W) => W < 560,
    pageW = (W) => (narrow(W) ? W - 1 : (W - 1 - 2 * GAP) / 3);

  DATA.then(({ dose }) => {
    const wrapped = (W) => dose.map(({ text }) => wrap(text, columns(pageW(W) - 2 * PAD)));
    const rows = (W) => Math.max(...wrapped(W).slice(1).map((lines) => lines.length));
    const pageH = (W) => rows(W) * LINE + 2 * PAD,
      panelH = (W) => TITLE + pageH(W) + CELL + 2;
    const ends = dose.map(({ text }) => START + text.length * CHAR_MS);

    figure(canvas, { height: (W) => (narrow(W) ? 3 * panelH(W) + 2 * GAP : panelH(W)), play: Math.max(...ends) + BEAT_MS }, (g, { W, t }) => {
      const w = pageW(W),
        pages = wrapped(W);
      dose.forEach(({ strength, tokens, correct, answer }, i) => {
        const x = narrow(W) ? 0 : i * (w + GAP),
          y = narrow(W) ? i * (panelH(W) + GAP) : 0,
          ended = appear(t, ends[i] + 0.3 * BEAT_MS);
        g.title(strength, x, y + 9);
        g.faded(ended, () => g.data(`${fmt(tokens)} tokens`, x + w, y + 9, "right"));
        g.box(x, y + TITLE, w, pageH(W));

        let left = Math.max(0, Math.floor((t - START) / CHAR_MS));
        const lines = pages[i].map((text) => {
          const shown = Math.min(left, text.length);
          left = Math.max(0, left - text.length - 1);
          return { text, shown };
        });
        const reached = lines.findLastIndex(({ shown }) => shown > 0),
          top = Math.max(0, reached - rows(W) + 1);
        lines.slice(top, top + rows(W)).forEach(({ text, shown }, r) => written(g, text, shown, x + PAD, y + TITLE + PAD + (r + 0.5) * LINE));
        g.box(x, y + TITLE + pageH(W), w, CELL, { text: answer, type: "title", tone: correct ? "focus" : "wrong", alpha: ended });
      });
    });
  });
}

mount({
  hero,
  "loop-trace": loopTraceFigure,
  "loop-direction": loopDirectionFigure,
  "down-proj": downProjFigure,
  flip: flipFigure,
  timeline: timelineFigure,
  "timeline-lp": timelineLPFigure,
  "l1-corner": l1Figure,
  benchmarks: benchmarksFigure,
  dose: doseFigure,
});
