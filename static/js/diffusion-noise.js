// The sentences, noise words, confidences and drift amounts are made up.

import { appear, BEAT_MS, CELL, clamp, ease, figure, flow, hash, KEY, lerp, mount, paragraph, proseType, seg, snap, TITLE, width } from "./textbook.js";

const SENTENCE = "the sky was a pale gold then grey".split(" ");
const MASK = { text: "mask", type: "note", tone: "masked" };

const UNIFORM = [
  "ship cold rain tree iron sea fast lone",
  "ship sky was tree iron gold fast lone",
  "the sky was calm iron gold fast grey",
  "the red was calm pale gold near grey",
  "the sky was a pale dawn near grey",
  "the sky was a pale gold then grey",
].map((words) => words.split(" ").map((text) => ({ text })));
const MASKED = [[], [2], [5, 0], [7], [3, 1], [6, 4]].reduce((steps, found) => {
  const words = [...(steps.at(-1) ?? SENTENCE.map(() => MASK))];
  for (const i of found) words[i] = { text: SENTENCE[i] };
  return [...steps, words];
}, []);

const STEP = 1.5 * BEAT_MS;
const STEPS = UNIFORM.length - 1;
const PROCESS_MS = (STEPS + 1) * STEP;
const stepAt = (t) => Math.min(STEPS, Math.floor(t / STEP));
const changed = (process, k, i) => k > 0 && process[k][i].text !== process[k - 1][i].text;

function words(g, process, y, W, t) {
  const k = stepAt(t),
    settled = appear(t, PROCESS_MS - 0.3 * BEAT_MS),
    w = (W - 1) / SENTENCE.length,
    type = W < 500 ? "data" : "title";
  g.strip(0, y, CELL, process[k].map((cell, i) => (changed(process, k, i) ? { w, tone: process[k - 1][i].tone } : { w, type, ...cell })));
  g.faded(appear(t, k * STEP), () =>
    process[k].forEach((cell, i) => {
      if (changed(process, k, i)) g.box(i * w, y, w, CELL, { type, ...cell, tone: "focus", shade: 1 - settled });
    }),
  );
}

const PASSAGE =
  "Diffusion language models avoid these problems. Generation starts from a sequence of pure noise, and at each step the model predicts a cleaner version of every position at once. Repeat this for some number of steps and the noisy sequence resolves into legible text. Because the whole sequence is refined in parallel, the model can revise any position as it goes.".split(
    " ",
  );
const NOISE = [
  "a I o",
  "of in by we up no it so",
  "red map ten sea oak fig ask jar",
  "iron lamp goat slow nine rust door tidy",
  "piano river wheat lunar seven cabin dozen amber",
  "violin copper walnut summer orbits ladder pepper tunnel",
  "lantern harvest biscuit granite whisper seventy compass village",
  "mountain sandwich umbrella triangle thirteen harmonic elephant sapphire",
  "pineapple telescope orchestra alligator limestone crocodile buttercup chemistry",
  "strawberry thermostat lighthouse trampoline chimpanzee accordions rhinoceros motorcycle",
].map((words) => words.split(" "));
const noiseFor = (word, seed) => {
  const choices = NOISE[Math.min(word.length, NOISE.length) - 1];
  return choices[Math.floor(hash(seed) * choices.length)];
};

const BLOCKS = innerWidth < 640 ? 4 : 5,
  ROUNDS = 5,
  LAST = BLOCKS * ROUNDS;
const blockOfLine = (lines, r) => Math.floor((r * BLOCKS) / lines.length);
const blockOfStep = (step) => Math.floor((step - 1) / ROUNDS);

function settleSteps(lines) {
  const steps = [];
  for (let b = 0; b < BLOCKS; b++) {
    const block = lines.filter((_, r) => blockOfLine(lines, r) === b).flat();
    block.forEach(({ i }, n) => (steps[i] = b * ROUNDS + 1 + Math.floor((0.45 * (n / block.length) + 0.55 * hash(i + 3)) * ROUNDS)));
  }
  return steps;
}

const PROCESSES = [
  { name: "masked diffusion", noisy: () => undefined },
  {
    name: "uniform diffusion",
    noisy(i, step, blockStart) {
      let changes = 0;
      for (let s = blockStart + 1; s <= step; s++) changes += hash(i * 7 + s * 13) < 0.6;
      return noiseFor(PASSAGE[i], i * 31 + changes);
    },
  },
];

function hero(canvas) {
  const GAP = 44,
    BETWEEN = 20,
    DRIFT_W = 72,
    ROUND_MS = 0.5 * BEAT_MS;
  const narrow = (W) => W < 590,
    column = (W) => (narrow(W) ? W : (W - GAP) / 2),
    textW = (W) => column(W) - DRIFT_W - 14,
    passageIn = (W) => (narrow(W) ? PASSAGE.slice(0, PASSAGE.indexOf("once.") + 1) : PASSAGE),
    linesIn = (W) => flow(passageIn(W), textW(W), proseType(W).type),
    panelH = (W) => TITLE + linesIn(W).length * proseType(W).line + 1;

  figure(canvas, { height: (W) => (narrow(W) ? 2 * panelH(W) + BETWEEN : panelH(W)), play: (LAST + 1.6) * ROUND_MS }, (g, { W, t }) => {
    const { line } = proseType(W),
      lines = linesIn(W),
      passage = passageIn(W),
      settled = settleSteps(lines),
      step = Math.min(LAST + 1, Math.floor(t / ROUND_MS)),
      arrived = appear(t, step * ROUND_MS);

    PROCESSES.forEach(({ name, noisy }, p) => {
      const x = narrow(W) ? 0 : p * (column(W) + GAP),
        y = narrow(W) ? p * (panelH(W) + BETWEEN) : 0,
        top = y + TITLE,
        driftX = snap(x + column(W) - DRIFT_W);
      const wordAt = (i, step) => (step >= settled[i] ? PASSAGE[i] : noisy(i, step, blockOfStep(settled[i]) * ROUNDS));
      const moved = (i, step) => step > 0 && wordAt(i, step) !== wordAt(i, step - 1);
      const drifts = (step) => {
        const sources = passage.map((_, i) => i).filter((i) => moved(i, step));
        return lines.map((words) => words.reduce((sum, { i }) => sum + Math.max(0, ...sources.map((j) => near(i - j, 1.3))), 0) / words.length);
      };

      g.title(name, x, y + 9);
      g.note("KV drift", driftX, y + 9);
      paragraph(g, passage, x, top, textW(W), proseType(W), (i) => ({ text: wordAt(i, step), fresh: moved(i, step) ? arrived : 0 }));

      const [before, now] = [drifts(step - 1), drifts(step)],
        risen = ease(seg(t, step * ROUND_MS, (step + 0.6) * ROUND_MS));
      lines.forEach((_, r) => {
        const mid = top + (r + 0.5) * line,
          drift = lerp(before[r], now[r], risen);
        const active = step <= LAST && blockOfStep(step) === blockOfLine(lines, r);
        if (active || drift > 0.02) g.box(driftX, mid - 5, Math.max(1, drift * (DRIFT_W - 1)), 10, { tone: "focus" });
      });
      g.line([[driftX, top], [driftX, top + lines.length * line]]);
    });
  });
}

const changesFigure = (process) => (canvas) => {
  figure(canvas, { height: () => CELL + 24, play: PROCESS_MS }, (g, { W, t }) => {
    words(g, process, 1, W, t);
    const k = stepAt(t);
    SENTENCE.forEach((_, i) => {
      let times = 0;
      for (let s = 1; s <= k; s++) times += changed(process, s, i);
      g.data(times, ((i + 0.5) * (W - 1)) / SENTENCE.length, CELL + 15, "center");
    });
  });
};

const CAT = [
  "0000000000000000000000000000",
  "0000200000000000000000020000",
  "0000861000000000000001680000",
  "0000998400000000000048990000",
  "0001967972000000002798691000",
  "0002954689834664379964592000",
  "0003954459fa9cd9af9644593000",
  "0004954799fa9cd9af9975494000",
  "0005958999ea9cd9ae9998595000",
  "0006999999999bb9999999996000",
  "0006999999999999999999997000",
  "0007999877799999987779998000",
  "00089981cd07999981cd07999000",
  "00199941ff24999941ff24999200",
  "00399941ff24999941ff24999400",
  "00499970dd07999970dd07999500",
  "006ccc9777799999977779ccc600",
  "005ccc9999631001369999ccc500",
  "0029999982007997002899999200",
  "003ccc9920002ee3000299ccc300",
  "0039cc9600000780000069cc9400",
  "00007995000009a0000049970000",
  "0000189600688dc8860059810000",
  "0000018920189218920198200000",
  "0000001682000000002861000000",
  "0000000026631001366200000000",
  "0000000000134444310000000000",
  "0000000000000000000000000000",
].map((row) => [...row].map((digit) => (2 * parseInt(digit, 16)) / 15 - 1));
const GRAIN = CAT.map((row, y) => row.map((_, x) => 0.6 * Math.sqrt(-2 * Math.log(1 - hash(y * 61 + x))) * Math.cos(2 * Math.PI * hash(y * 67 + x + 5000))));

function imageFigure(canvas) {
  const DOT = 3.4,
    SIDE = CAT.length * DOT,
    FIRST = 0.6 * BEAT_MS,
    EACH = BEAT_MS;
  const signals = canvas.clientWidth < 480 ? [1, 0.5, 0] : [1, 0.8, 0.5, 0.2, 0];
  const LAST = signals.length - 1,
    CLEAR = FIRST + LAST * EACH + 0.3 * BEAT_MS,
    REVERSE = CLEAR + 0.8 * BEAT_MS;

  figure(canvas, { height: () => Math.ceil(2 * TITLE + SIDE), play: REVERSE + LAST * EACH }, (g, { W, t }) => {
    const pitch = (W - 1 - SIDE) / LAST,
      reversing = t >= CLEAR;
    const picture = (x, signal) =>
      CAT.forEach((row, r) =>
        row.forEach((value, c) => {
          const ink = clamp((Math.sqrt(signal) * value + Math.sqrt(1 - signal) * GRAIN[r][c] + 1) / 2, 0, 1);
          if (ink > 0.04) g.dot(x + (c + 0.5) * DOT, TITLE + (r + 0.5) * DOT, 0.5 * DOT * Math.sqrt(ink));
        }),
      );
    signals.forEach((signal, k) => {
      const start = reversing ? REVERSE + (LAST - 1 - k) * EACH : FIRST + (k - 1) * EACH;
      const source = signals[reversing ? k + 1 : k - 1] ?? signal;
      g.box(k * pitch, TITLE, SIDE, SIDE);
      const given = k === (reversing ? LAST : 0);
      if (reversing && !given) g.faded(1 - appear(t, CLEAR), () => picture(k * pitch, signal));
      g.faded(given ? 1 : appear(t, start), () => picture(k * pitch, lerp(source, signal, ease(seg(t, start + 0.2 * EACH, start + 0.9 * EACH)))));
    });

    const below = 2 * TITLE + SIDE - 9;
    g.title("forward", 0, 9);
    g.title("reverse", W, below, "right");
    g.vector([width("forward", "title") + 10, snap(9)], [W, snap(9)], { heavy: t >= FIRST && t < CLEAR });
    g.vector([W - width("reverse", "title") - 10, snap(below)], [0, snap(below)], { heavy: t >= REVERSE });
  });
}

const ROWS_GAP = 54;
const ROWS_H = 2 * CELL + ROWS_GAP + 2;

function tokensAndCache(g, W, token, cache) {
  const names = W < 500 ? 0 : 62,
    w = (W - names - 1) / SENTENCE.length,
    cacheY = 1 + CELL + ROWS_GAP;
  const sub = (i) => "₁₂₃₄₅₆₇₈"[i];
  const middle = (i) => names + (i + 0.5) * w;
  if (names) {
    g.title("tokens", 0, 1 + CELL / 2);
    g.title("cache", 0, cacheY + CELL / 2);
  }
  g.strip(names, 1, CELL, SENTENCE.map((_, i) => ({ w, ...token(i) })), { type: names ? "title" : "data" });
  g.strip(names, cacheY, CELL, SENTENCE.map((_, i) => ({ w, text: `k${sub(i)}v${sub(i)}`, ...cache(i) })), { type: "symbol" });
  return {
    reads: (token, cached) => g.line([[middle(cached), cacheY - 3], [middle(token), CELL + 5]]),
    writes: (token, cached) => g.arrow([middle(token), 1 + CELL], [middle(cached), cacheY]),
  };
}

function arCacheFigure(canvas) {
  const EACH = 1.3 * BEAT_MS;
  figure(canvas, { height: () => ROWS_H, play: (SENTENCE.length - 0.75) * EACH }, (g, { W, t }) => {
    const now = Math.min(SENTENCE.length - 1, Math.floor(t / EACH)),
      shown = now ? appear(t, now * EACH) : 1;
    const cell = (i) => (i === now ? { tone: "focus", alpha: shown } : { alpha: i < now ? 1 : 0 });
    const { reads, writes } = tokensAndCache(g, W, (i) => ({ text: SENTENCE[i], ...cell(i) }), cell);
    g.faded(shown, () => {
      for (let i = 0; i < now; i++) reads(now, i);
      writes(now, now);
    });
  });
}

function diffusionDriftFigure(canvas) {
  figure(canvas, { height: () => ROWS_H, play: (STEPS - 0.5) * STEP }, (g, { W, t }) => {
    const k = Math.min(STEPS, 1 + Math.floor(t / STEP)),
      start = (k - 1) * STEP,
      shown = k > 1 ? appear(t, start) : 1,
      reached = k > 1 ? appear(t, start + 0.3 * STEP) : 1;
    const { writes } = tokensAndCache(
      g,
      W,
      (i) => ({ ...UNIFORM[k][i], ...(changed(UNIFORM, k, i) && { tone: "focus", alpha: shown }) }),
      () => ({ tone: "focus", shade: reached }),
    );
    g.faded(reached, () => {
      for (let i = 0; i < SENTENCE.length; i++) if (changed(UNIFORM, k, i)) for (let j = 0; j < SENTENCE.length; j++) writes(i, j);
    });
  });
}

const BARS = 62;

function bars(g, w, heights, cell) {
  heights.forEach((h, i) => h > 0 && g.box(i * w + 3, 1 + BARS * (1 - h), w - 6, BARS * h, cell?.(i) ?? {}));
}

const near = (distance, reach) => Math.exp(-(distance * distance) / (2 * reach * reach));

function driftLocalFigure(canvas) {
  const N = 21,
    CHANGES = [4, 15, 10],
    EACH = 2.6 * BEAT_MS;
  figure(canvas, { height: () => BARS + CELL + 3, play: (CHANGES.length - 0.6) * EACH }, (g, { W, t }) => {
    const w = (W - 1) / N;
    const k = Math.min(CHANGES.length - 1, Math.floor(t / EACH)),
      risen = k ? ease(seg(t, k * EACH, (k + 0.4) * EACH)) : 1;
    const drift = (i, center) => 0.05 + 0.93 * near(i - center, 1.3);
    const positions = Array.from({ length: N }, (_, i) => i);
    bars(g, w, positions.map((i) => lerp(drift(i, CHANGES[Math.max(0, k - 1)]), drift(i, CHANGES[k]), risen)));
    g.strip(0, 1 + BARS, CELL, positions.map((i) => ({ w, tone: i === CHANGES[k] ? "focus" : "plain" })));
  });
}

function confidenceFigure(canvas) {
  const N = 20,
    PROMPT = 3,
    THRESHOLD = 0.64,
    PICKS = [[3, 4], [5, 6, 8], [7, 9], [10, 11, 12, 14], [13, 15]],
    EACH = 2 * BEAT_MS;
  const rounds = PICKS.map((picks, r) => {
    const known = (i) => i < PROMPT || PICKS.slice(0, r).flat().includes(i);
    const last = Math.max(PROMPT - 1, ...PICKS.slice(0, r).flat());
    return Array.from({ length: N }, (_, i) => {
      const noise = hash(i * 9 + r * 31);
      const unsure = 0.14 + 0.34 * Math.exp(Math.min(0, last - i) / 4) + 0.12 * noise;
      return { known: known(i), picked: picks.includes(i), confidence: known(i) ? 0 : picks.includes(i) ? 0.7 + 0.25 * noise : unsure };
    });
  });

  figure(canvas, { height: () => BARS + CELL + 22, play: (PICKS.length - 0.35) * EACH }, (g, { W, t }) => {
    const w = (W - 1) / N,
      r = Math.min(PICKS.length - 1, Math.floor(t / EACH)),
      since = t - r * EACH;
    const now = rounds[r],
      before = rounds[Math.max(0, r - 1)];
    const pick = appear(since, 0.5 * EACH),
      settle = ease(seg(since, 0, 0.35 * EACH));
    const cell = (i) => ({ tone: now[i].picked ? "focus" : "plain", shade: pick });
    bars(g, w, now.map(({ confidence }, i) => lerp(before[i].confidence, confidence, settle)), cell);
    g.strip(0, 1 + BARS, CELL, now.map((_, i) => ({ w, ...cell(i) })));
    now.forEach(({ known, picked }, i) => g.faded(known ? 1 : picked ? pick : 0, () => g.dot((i + 0.5) * w, 2 + BARS + CELL / 2, 3)));

    const limit = snap(1 + BARS * (1 - THRESHOLD));
    g.line([[PROMPT * w, limit], [W, limit]], { dashed: true });
    g.note("threshold", W, limit - 10, "right");
    g.note("prompt", (PROMPT * w) / 2, BARS + CELL + 14, "center");
  });
}

function blockwiseFigure(canvas) {
  const PROMPT = 3,
    BLOCK = 6,
    BLOCKS = 3,
    ORDER = [[0, 1], [3], [2, 5], [4]],
    PASS = 0.7 * BEAT_MS,
    EACH = (ORDER.length + 1) * PASS;
  figure(canvas, { height: () => CELL + 22 + KEY, play: BLOCKS * EACH - PASS }, (g, { W, t }) => {
    const N = PROMPT + BLOCK * BLOCKS,
      w = (W - 1) / N;
    const active = Math.min(BLOCKS - 1, Math.floor(t / EACH)),
      pass = Math.floor((t - active * EACH) / PASS);
    const blockOf = (i) => Math.floor((i - PROMPT) / BLOCK);
    const decoded = (i) => blockOf(i) < active || (blockOf(i) === active && ORDER.findIndex((found) => found.includes((i - PROMPT) % BLOCK)) < pass);

    g.strip(0, 1, CELL, Array.from({ length: N }, (_, i) => ({ w, tone: blockOf(i) === active ? "focus" : "plain" })));
    for (let i = 0; i < N; i++) if (decoded(i)) g.dot((i + 0.5) * w, 2 + CELL / 2, 3);
    g.note("prompt", (PROMPT * w) / 2, CELL + 14, "center");
    for (let b = 0; b < BLOCKS; b++) {
      const x = (PROMPT + b * BLOCK) * w;
      g.line([[snap(x), 1], [snap(x), CELL + 6]], { heavy: true });
      g.note(`block ${b + 1}`, x + (BLOCK * w) / 2, CELL + 14, "center");
    }
    g.key([["focus", "recomputed every step"], ["plain", "cached"]]);
  });
}

mount({
  hero,
  "ar-cache": arCacheFigure,
  "diffusion-drift": diffusionDriftFigure,
  image: imageFigure,
  masked: changesFigure(MASKED),
  uniform: changesFigure(UNIFORM),
  "confidence-ltr": confidenceFigure,
  blockwise: blockwiseFigure,
  "drift-local": driftLocalFigure,
});
