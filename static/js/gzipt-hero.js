// Recorded from gzipt.py on tinyshakespeare: window 30000, horizon 24, beam_width 32, temperature 0.5, seed 3.

import { appear, BEAT_MS, clamp, figure, mount, TITLE, width, wrap, written } from "./textbook.js";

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
  LINES_SHOWN = 10,
  ROW = 32,
  BOX = STEPS[0].spans.length * ROW,
  PANEL = TITLE + BOX + 2,
  PAD = 11;
const WEIGH = 1.1 * BEAT_MS,
  WRITE = 1.1 * BEAT_MS,
  EACH = WEIGH + WRITE + 0.4 * BEAT_MS;

const spans = STEPS.map(({ spans, pick }) => spans[pick].text);
const starts = spans.map((_, i) => (PROMPT + spans.slice(0, i).join("")).length);
const LINES = wrap(PROMPT + spans.join(""), 44).map((text, i, all) => ({ text, start: all.slice(0, i).join("\n").length + (i ? 1 : 0) }));

function replay(canvas) {
  const narrow = (W) => W < 590;
  const GAP = 48;

  figure(canvas, { height: (W) => (narrow(W) ? 2 * PANEL + 20 : PANEL), play: STEPS.length * EACH }, (g, { W, t }) => {
    const k = Math.min(STEPS.length - 1, Math.floor(t / EACH)),
      since = t - k * EACH;
    const char = width("M", "code");
    const typed = starts[k] + Math.round(clamp((since - WEIGH) / WRITE, 0, 1) * spans[k].length);
    const picked = appear(since, WEIGH - 0.3 * BEAT_MS),
      done = t >= STEPS.length * EACH;
    const w = narrow(W) ? W - 1 : (W - 1 - GAP) / 2,
      x = narrow(W) ? 0 : w + GAP,
      y = narrow(W) ? PANEL + 20 : 0;

    const last = LINES.findLastIndex(({ start }) => start < typed),
      top = clamp(last - LINES_SHOWN + 3, 0, LINES.length - LINES_SHOWN);
    g.title("output", 0, 9);
    g.box(0, TITLE, w, BOX);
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
    STEPS[k].spans.forEach(({ text, bytes }, i) => {
      const mid = y + TITLE + (i + 0.5) * ROW,
        pick = i === STEPS[k].pick;
      g.box(x, mid - ROW / 2, w, ROW, { tone: pick ? "focus" : "plain", shade: picked });
      g.faded(k ? appear(since, 0) : 1, () => {
        g.code(text.replaceAll("\n", "\\n"), x + PAD, mid);
        g.data(bytes.toLocaleString("en-US"), x + w - PAD, mid, "right");
      });
      if (pick && !narrow(W)) g.faded(picked, () => g.arrow([x, mid], [w, mid]));
    });
  });
}

mount({ hero: replay, replay });
