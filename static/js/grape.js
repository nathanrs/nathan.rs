// The text and speeds are from the post's recorded runs. Which tokens land in the same pass is made up.

import { appear, BEAT_MS, clamp, CLOCK_ROW, clocks, figure, hash, mount, paragraph, proseType, textHeight, TITLE, width } from "./textbook.js";

const CODE = `class Node:
    def __init__(self, key):
        self.left = None
        self.right = None
        self.val = key

class BinarySearchTree:
    def __init__(self):
        self.root = None

    def insert(self, key):
        if self.root is None:
            self.root = Node(key)
        else:
            self._insert(self.root, key)

    def _insert(self, node, key):
        if key < node.val:
            if node.left is None:
                node.left = Node(key)
            else:
                self._insert(node.left, key)`.split("\n");
const STORY = [
  "Thomas handed her a small, mysterious device, explaining that it was a time machine.\n\n",
  "As they stepped into the device, Amelia felt a sudden jolt, and the world around her began to spin. ",
  "When she opened her eyes, she found herself standing in a lush, green valley, surrounded by towering mountains and a sparkling river. ",
  "This was no longer her own time, but an ancient civilization, long lost to history.\n\n",
  "Amelia explored cautiously, her heart pounding with excitement.",
];

const TOKENS_PER_SECOND = { grape: 108.41, code: 72.14, prose: 31.01 },
  WINDOW = 8,
  PASS_SECONDS = WINDOW / TOKENS_PER_SECOND.grape,
  PASS_MS = 0.22 * BEAT_MS;
// Qwen's pre-tokenizer, with a split at each capital.
const TOKEN = /'(?:s|t|re|ve|m|ll|d)|[^\r\n\p{L}\p{N}]?(?:\p{Lu}?\p{Ll}+|\p{Lu}+)|\p{N}| ?[^\s\p{L}\p{N}]+[\r\n]*|\s*[\r\n]+|\s+(?!\S)|\s+/gu;

function writing(name, text) {
  const tokens = text.match(TOKEN),
    rate = TOKENS_PER_SECOND[name],
    passesPerWindow = WINDOW / (rate * PASS_SECONDS);
  const passOf = (i) => {
    const first = i - (i % WINDOW),
      [from, to] = [first, first + WINDOW].map((n) => Math.round((n / WINDOW) * passesPerWindow));
    let sooner = 0;
    for (let j = first; j < first + WINDOW; j++) sooner += hash(j) < hash(i);
    return from + Math.floor((sooner * (to - from)) / WINDOW);
  };
  const passes = tokens.flatMap((token, i) => Array(token.length).fill(passOf(i)));
  const words = [...text.matchAll(/(?:\n+ *)?(\S+)/g)].map(({ 0: word, 1: shown, index }) => {
    const end = index + word.length;
    return { word, shown, pass: Math.max(...passes.slice(end - shown.length, end)) };
  });
  const seconds = tokens.length / rate;
  return { name, words, lines: words.map(({ word }) => word), seconds, reading: seconds.toFixed(1) };
}

function hero(canvas) {
  const GAP = 40,
    STACKED = 28,
    CLOCKS_H = 16 + 2 * CLOCK_ROW,
    START = 0.5 * BEAT_MS;
  const narrow = (W) => W < 560,
    column = (W) => (narrow(W) ? W : (W - GAP) / 2),
    type = (W) => ({ ...proseType(W), ...(W < 640 && { type: "codeSmall" }) });
  const RUNS = narrow(canvas.clientWidth)
    ? [writing("code", CODE.slice(0, 9).join("\n")), writing("prose", STORY.slice(1, 3).join("").trim())]
    : [writing("code", CODE.slice(6).join("\n")), writing("prose", STORY.join(""))];
  const textH = (W) => RUNS.map(({ lines }) => textHeight(lines, column(W), type(W)));
  const longest = Math.max(...RUNS.map(({ seconds }) => seconds));

  figure(
    canvas,
    {
      height: (W) => (narrow(W) ? textH(W)[0] + STACKED + textH(W)[1] : Math.max(...textH(W))) + CLOCKS_H,
      play: START + (longest / PASS_SECONDS + 3) * PASS_MS,
    },
    (g, { W, H, t }) => {
      RUNS.forEach(({ words, lines }, r) => {
        const x = narrow(W) ? 0 : r * (column(W) + GAP),
          y = narrow(W) ? r * (textH(W)[0] + STACKED) : 0;
        paragraph(g, lines, x, y, column(W), type(W), (i) => {
          const at = START + words[i].pass * PASS_MS;
          return t < at ? {} : { text: words[i].shown, fresh: appear(t, at) - appear(t, at + PASS_MS) };
        });
      });
      clocks(g, H - 2 * CLOCK_ROW, W, RUNS, (Math.max(0, t - START) / PASS_MS) * PASS_SECONDS);
    },
  );
}

const TEXT = Array(120).fill("grape"),
  K = 5,
  STEP = 0.5 * BEAT_MS;

const METHODS = [
  { name: "diffusion", perStep: TEXT.length },
  { name: `speculative decoding, k = ${K}`, perStep: K },
];

function grape(canvas) {
  const GAP = 40,
    BETWEEN = 18;
  const narrow = (W) => W < 560,
    column = (W) => (narrow(W) ? W : (W - GAP) / 2),
    type = (W) => proseType(W < 640 ? 0 : W);
  const textW = (W) =>
    [10, 8, 6, 5].map((n) => width(TEXT.slice(0, n).join(" "), type(W).type) + 1).find((w) => w <= column(W));
  const panelH = (W) => TITLE + textHeight(TEXT, textW(W), type(W));

  figure(canvas, { height: (W) => (narrow(W) ? 2 * panelH(W) + BETWEEN : panelH(W)), play: BEAT_MS + (TEXT.length / K + 0.6) * STEP }, (g, { W, t }) => {
    const w = textW(W);
    METHODS.forEach(({ name, perStep }, m) => {
      const x = narrow(W) ? 0 : m * (column(W) + GAP),
        y = narrow(W) ? m * (panelH(W) + BETWEEN) : 0;
      const steps = clamp(Math.floor((t - BEAT_MS) / STEP) + 1, 0, TEXT.length / perStep);
      g.title(name, x, y + 9);
      g.title(steps === 1 ? "1 step" : `${steps} steps`, x + w, y + 9, "right");
      paragraph(g, TEXT, x, y + TITLE, w, type(W), (i) => {
        const at = BEAT_MS + Math.floor(i / perStep) * STEP;
        return t < at ? {} : { text: TEXT[i], fresh: appear(t, at) - appear(t, at + STEP) };
      });
    });
  });
}

mount({ hero, grape });
