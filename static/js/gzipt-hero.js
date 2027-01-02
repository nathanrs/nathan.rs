// Recorded from gzipt.py on tinyshakespeare: window 30000, horizon 24, beam_width 32, temperature 0.5, seed 3.
// The matches in WINDOW come from decoding zlib's own output. BEAM is recorded on the last 30,000 bytes of the tinyshakespeare test split, prompt "KATHARINA:\n", beam_width 3.

import { appear, BEAT_MS, CELL, clamp, figure, KEY, mount, snap, TITLE, width, wrap, written } from "./textbook.js";

const PROMPT = "MENENIUS:\n";
const STEPS = [
  {
    pick: 1,
    spans: [
      { text: "'Though all at once cann", bytes: 13024 },
      { text: "'Though all at once canq", bytes: 13024 },
      { text: "'Though all at once can\n", bytes: 13025 },
      { text: "'Though all at once can ", bytes: 13025 },
      { text: "'Though all at once can!", bytes: 13025 },
      { text: "'Though all at once can'", bytes: 13025 },
    ],
  },
  {
    pick: 5,
    spans: [
      { text: "\n\nMARCIUS:\nPray now, no ", bytes: 13027 },
      { text: "\n\nMARCIUS:\nPray now, no\n", bytes: 13028 },
      { text: "\n\nMARCIUS:\nPray now, no!", bytes: 13028 },
      { text: "\n\nMARCIUS:\nPray now, no'", bytes: 13028 },
      { text: "\n\nMARCIUS:\nPray now, no,", bytes: 13028 },
      { text: "\n\nMARCIUS:\nPray now, noc", bytes: 13028 },
    ],
  },
  {
    pick: 5,
    spans: [
      { text: "amest thou to a morsel o", bytes: 13030 },
      { text: "amest thou to a morsel \n", bytes: 13031 },
      { text: "amest thou to a morsel  ", bytes: 13031 },
      { text: "amest thou to a morsel !", bytes: 13031 },
      { text: "amest thou to a morsel '", bytes: 13031 },
      { text: "amest thou to a morsel .", bytes: 13031 },
    ],
  },
  {
    pick: 5,
    spans: [
      { text: "\n\nLARTIUS:\nHence, and\n\nA", bytes: 13035 },
      { text: "\n\nLARTIUS:\nHence, and\n\nC", bytes: 13035 },
      { text: "\n\nLARTIUS:\nHence, and\n\nL", bytes: 13035 },
      { text: "\n\nLARTIUS:\nHence, and\n\nM", bytes: 13035 },
      { text: "\n\nLARTIUS:\nHence, and\n'T", bytes: 13035 },
      { text: "\n\nLARTIUS:\nHence, and\nI'", bytes: 13035 },
    ],
  },
  {
    pick: 5,
    spans: [
      { text: " the end admire, where l", bytes: 13036 },
      { text: " the end admire, where \n", bytes: 13037 },
      { text: " the end admire, where  ", bytes: 13037 },
      { text: " the end admire, where !", bytes: 13037 },
      { text: " the end admire, where '", bytes: 13037 },
      { text: " the end admire, where G", bytes: 13037 },
    ],
  },
  {
    pick: 1,
    spans: [
      { text: "\nagain; and after it ag\n", bytes: 13037 },
      { text: "\nagain; and after it ag ", bytes: 13037 },
      { text: "\nagain; and after it ag'", bytes: 13037 },
      { text: "\nagain; and after it ag,", bytes: 13037 },
      { text: "\nagain; and after it ag;", bytes: 13037 },
      { text: "\nagain; and after it agI", bytes: 13037 },
    ],
  },
  {
    pick: 0,
    spans: [
      { text: ".\n\nLARTIUS:\nHence, and\nI", bytes: 13036 },
      { text: ".\n\nLARTIUS:\nHence, and\n\n", bytes: 13037 },
      { text: ".\n\nLARTIUS:\nHence, and\n ", bytes: 13037 },
      { text: ".\n\nLARTIUS:\nHence, and\n!", bytes: 13037 },
      { text: ".\n\nLARTIUS:\nHence, and\n'", bytes: 13037 },
      { text: ".\n\nLARTIUS:\nHence, and\n,", bytes: 13037 },
    ],
  },
  {
    pick: 5,
    spans: [
      { text: "' the end ad\n\nLARTIUS:\nH", bytes: 13039 },
      { text: "' the end ad\n\nLARTIUS:\n\n", bytes: 13040 },
      { text: "' the end ad\n\nLARTIUS:\n ", bytes: 13040 },
      { text: "' the end ad\n\nLARTIUS:\n!", bytes: 13040 },
      { text: "' the end ad\n\nLARTIUS:\n'", bytes: 13040 },
      { text: "' the end ad\n\nLARTIUS:\nf", bytes: 13040 },
    ],
  },
  {
    pick: 3,
    spans: [
      { text: "ame and envy. Fix thy fo", bytes: 13039 },
      { text: "ame and envy. Fix thy f\n", bytes: 13040 },
      { text: "ame and envy. Fix thy f ", bytes: 13040 },
      { text: "ame and envy. Fix thy f!", bytes: 13040 },
      { text: "ame and envy. Fix thy f'", bytes: 13040 },
      { text: "ame and envy. Fix thy f,", bytes: 13040 },
    ],
  },
];

const LINE = 17,
  PAD = 11;
const WEIGH = 1.1 * BEAT_MS,
  WRITE = 1.1 * BEAT_MS,
  EACH = WEIGH + WRITE + 0.4 * BEAT_MS;

const spans = STEPS.map(({ spans, pick }) => spans[pick].text);
const starts = spans.map((_, i) => (PROMPT + spans.slice(0, i).join("")).length);
const LINES = wrap(PROMPT + spans.join(""), 44).map((text, i, all) => ({ text, start: all.slice(0, i).join("\n").length + (i ? 1 : 0) }));

function replay(canvas) {
  const narrow = (W) => W < 590;
  const GAP = 48,
    BETWEEN = 12;
  const linesIn = (W) => (narrow(W) ? 4 : 10),
    boxH = (W) => linesIn(W) * LINE + 2 * PAD,
    choices = (W) => (narrow(W) ? 3 : 6),
    rowH = (W) => (narrow(W) ? CELL : 32),
    listY = (W) => (narrow(W) ? TITLE + boxH(W) + BETWEEN : 0);

  figure(canvas, { height: (W) => listY(W) + TITLE + choices(W) * rowH(W) + 2, play: STEPS.length * EACH }, (g, { W, t }) => {
    const k = Math.min(STEPS.length - 1, Math.floor(t / EACH)),
      since = t - k * EACH;
    const char = width("M", "code");
    const typed = starts[k] + Math.round(clamp((since - WEIGH) / WRITE, 0, 1) * spans[k].length);
    const picked = appear(since, WEIGH - 0.3 * BEAT_MS),
      done = t >= STEPS.length * EACH;
    const w = narrow(W) ? W - 1 : (W - 1 - GAP) / 2,
      x = narrow(W) ? 0 : w + GAP,
      y = listY(W),
      ROW = rowH(W),
      LINES_SHOWN = linesIn(W);

    const last = LINES.findLastIndex(({ start }) => start < typed),
      top = clamp(last - LINES_SHOWN + 3, 0, LINES.length - LINES_SHOWN);
    g.title("output", 0, 9);
    g.box(0, TITLE, w, boxH(W));
    LINES.slice(top, top + LINES_SHOWN).forEach(({ text, start }, i) => {
      const mid = TITLE + PAD + (i + 0.5) * LINE,
        shown = clamp(typed - start, 0, text.length),
        fresh = clamp(starts[k] - start, 0, text.length);
      if (!done && shown > fresh) {
        g.shaded(PAD + fresh * char, mid - LINE / 2, (shown - fresh) * char, LINE);
      }
      written(g, text, shown, PAD, mid);
    });

    g.title("best continuations", x, y + 9);
    g.note("bytes gzipped", x + w, y + 9, "right");
    const end = choices(W) - 1,
      picks = STEPS[k].spans[Math.max(end, STEPS[k].pick)];
    [...STEPS[k].spans.slice(0, end), picks].forEach(({ text, bytes }, i) => {
      const mid = y + TITLE + (i + 0.5) * ROW,
        pick = i === Math.min(end, STEPS[k].pick);
      g.box(x, mid - ROW / 2, w, ROW, { tone: pick ? "focus" : "plain", shade: picked });
      g.faded(k ? appear(since, 0) : 1, () => {
        g.code(text.replaceAll("\n", "\\n"), x + PAD, mid);
        g.data(bytes.toLocaleString("en-US"), x + w - PAD, mid, "right");
      });
      if (pick && !narrow(W)) g.faded(picked, () => g.arrow([x, mid], [w, mid]));
    });
  });
}

const WINDOW =
  "Before we proceed any further, hear me speak. Speak, speak. You are all resolved rather to die than to famish? Resolved, resolved. First, you know Caius Marcius is chief enemy to the people. We know it, we know it. Let us kill him, and we will have corn at our own price.";
const CANDIDATES = [
  { text: "Let us kill him, and we will", bytes: 3, copies: [[0, 28, 215]] },
  { text: "You know the people will have", bytes: 8, copies: [[0, 4, 60], [4, 5, 206], [9, 10, 179], [19, 10, 238]] },
  { text: "Quick zebras vex old judges.", bytes: 20, copies: [] },
];

function windowFigure(canvas) {
  const LINE = 19,
    ROW = 30,
    EACH = 0.9 * BEAT_MS,
    FIRST = 0.6 * BEAT_MS;
  const narrow = (W) => W < 480;
  const linesIn = (W) => wrap(WINDOW, narrow(W) ? 56 : 60);
  const below = (W) => TITLE + linesIn(W).length * LINE + 2 * PAD + 20;

  let at = FIRST;
  const timed = CANDIDATES.map(({ text, bytes, copies }) => {
    const starts = copies.map((_, i) => at + i * EACH);
    at += copies.length * EACH;
    const weighed = at;
    at += EACH;
    return { text, bytes, copies, starts, weighed };
  });

  figure(canvas, { height: (W) => below(W) + TITLE + CANDIDATES.length * ROW, play: at - 0.4 * BEAT_MS }, (g, { W, t }) => {
    const type = narrow(W) ? "codeSmall" : "code",
      char = width("M", type),
      lines = linesIn(W);
    const w = Math.min(W - 1, 60 * char + 2 * PAD + 2),
      x = (W - 1 - w) / 2;

    const copied = (from, length, alpha) => {
      let start = 0;
      lines.forEach((line, i) => {
        const a = Math.max(from, start),
          b = Math.min(from + length, start + line.length);
        if (b > a) g.faded(alpha, () => g.shaded(x + PAD + (a - start) * char, TITLE + PAD + i * LINE, (b - a) * char, LINE));
        start += line.length + 1;
      });
    };
    g.title("window", x, 9);
    g.box(x, TITLE, w, lines.length * LINE + 2 * PAD);
    for (const { copies, starts } of timed) {
      copies.forEach(([, length, from], i) => copied(from, length, appear(t, starts[i]) - appear(t, starts[i] + EACH)));
    }
    lines.forEach((line, i) => g[type](line, x + PAD, TITLE + PAD + (i + 0.5) * LINE));

    const top = below(W);
    g.title("continuation", x, top + 9);
    g.note("bytes added", x + w, top + 9, "right");
    timed.forEach(({ text, bytes, copies, starts, weighed }, r) => {
      const mid = top + TITLE + (r + 0.5) * ROW;
      copies.forEach(([to, length], i) => g.faded(appear(t, starts[i]), () => g.shaded(x + PAD + to * char + (i ? 1 : 0), mid - LINE / 2, length * char - (i ? 1 : 0), LINE)));
      g[type](text, x + PAD, mid);
      const shown = appear(t, weighed);
      g.faded(1 - shown, () => g.blank(x + w - PAD - 16, mid, 16));
      g.faded(shown, () => g.data(String(bytes), x + w - PAD, mid, "right"));
    });
  });
}

const BEAM = [
  [["'", 13080], ["A", 13080], ["B", 13080]],
  [["T", 13080], ["\n", 13081], [" ", 13081], ["l", 13080], ["\n", 13081], [" ", 13081], ["e", 13080], ["\n", 13081], [" ", 13081]],
  [["i", 13080], ["\n", 13081], [" ", 13081], ["a", 13080], ["\n", 13081], [" ", 13081], [" ", 13080], ["s", 13080], ["\n", 13081]],
  [["s", 13080], ["\n", 13081], [" ", 13081], ["c", 13080], ["\n", 13081], [" ", 13081], ["o", 13080], ["\n", 13081], [" ", 13081]],
  [[" ", 13080], ["\n", 13081], ["!", 13081], ["k", 13080], ["\n", 13081], [" ", 13081], ["f", 13080], ["\n", 13081], [" ", 13081]],
];
const BEAMS = 3;

function beamFigure(canvas) {
  const ROW = 25,
    SPLIT = 9,
    ROOT = 24,
    EACH = 1.7 * BEAT_MS,
    FIRST = 0.5 * BEAT_MS;
  const SHOWN_AS = { "\n": "\\n", " ": "␣" };
  const sizes = BEAMS * (BEAMS * ROW + SPLIT) - SPLIT;
  const columns = (W) => (W < 480 ? 4 : BEAM.length);

  figure(canvas, { height: () => TITLE + sizes + KEY, play: FIRST + columns(canvas.clientWidth) * EACH + 0.3 * BEAT_MS }, (g, { W, t }) => {
    const count = columns(W),
      tail = width("13,080", "data") + 5,
      pitch = (W - 1 - ROOT - CELL - tail) / (count - 1);
    const x = (k) => ROOT + k * pitch,
      y = (beam, rank) => TITLE + beam * (BEAMS * ROW + SPLIT) + (rank + 0.5) * ROW;
    const chosen = t >= FIRST + count * EACH;

    const root = [4, y(1, 1)];
    for (let b = 0; b < BEAMS; b++) g.line([root, [x(0), y(b, 0)]], { heavy: chosen && !b });
    g.dot(...root, 4);
    for (let k = 0; k < count; k++) {
      const scored = appear(t, FIRST + k * EACH),
        pruned = appear(t, FIRST + (k + 0.45) * EACH);
      g.note(`byte ${k + 1}`, x(k) + CELL / 2, 9, "center");
      BEAM[k].forEach(([char, bytes], i) => {
        const beam = k ? Math.floor(i / BEAMS) : i,
          rank = k ? i % BEAMS : 0,
          mid = y(beam, rank);
        if (k) g.line([[x(k - 1) + CELL + tail + 1, y(beam, 0)], [x(k), mid]], { heavy: chosen && !i });
        g.box(x(k), mid - ROW / 2 + 1, CELL, ROW - 2, { tone: "focus", shade: rank ? 0 : pruned });
        g.faded(scored, () => {
          g.code(SHOWN_AS[char] ?? char, x(k) + CELL / 2, mid, "center");
          g.data(bytes.toLocaleString("en-US"), x(k) + CELL + 4, mid);
        });
      });
    }
    g.key([["focus", "kept"], ["plain", "pruned"]]);
  });
}

mount({ hero: replay, window: windowFigure, beam: beamFigure });
