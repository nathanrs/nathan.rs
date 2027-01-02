// roberta-diffusion.json was read off the post's original GIFs, so word positions are approximate.
// In its states, 0 is a mask, 1 is the final word, and a string is another word.
// The sentence, the guesses and which words get masked are made up.

import { appear, BEAT_MS, CLOCK_ROW, clocks, figure, KEY, loadJSON, mount, paragraph, proseType, snap, textHeight, TITLE, width } from "./textbook.js";

const DATA = loadJSON("./roberta-diffusion.json", import.meta.url);

function denoised({ words, states }, k, shade) {
  return (i) => {
    const state = states[k][i];
    if (state === 0 || (state !== 1 && state.length > words[i].length)) return {};
    return { text: state === 1 ? words[i] : state, fresh: k && states[k - 1][i] !== state ? shade : 0 };
  };
}

function hero(canvas) {
  const STEP = 0.8 * BEAT_MS,
    PHONE_WORDS = 106;
  DATA.then(({ hero: run }) => {
    const last = run.states.length - 1;
    const wordsIn = (W) => (W < 560 ? run.words.slice(0, PHONE_WORDS) : run.words);
    figure(canvas, { height: (W) => textHeight(wordsIn(W), W, proseType(W)), play: (last + 1) * STEP }, (g, { W, t }) => {
      const k = Math.min(last, Math.floor(t / STEP));
      paragraph(g, wordsIn(W), 0, 0, W, proseType(W), denoised(run, k, appear(t, k * STEP) - appear(t, (last + 1) * STEP - 300)));
    });
  });
}

function compareFigure(canvas) {
  const GAP = 36,
    SPEED = 1.5;
  const narrow = (W) => W < 560;
  const column = (W) => (narrow(W) ? W : (W - GAP) / 2);

  DATA.then(({ cmp_roberta: roberta, cmp_gpt, prompt, roberta_seconds, gpt_seconds }) => {
    const RUNS = [
      { name: "RoBERTa diffusion", seconds: roberta_seconds },
      { name: "GPT-2", seconds: gpt_seconds },
    ];
    const gpt = cmp_gpt.split(/\s+/),
      given = prompt.split(/\s+/).length,
      last = roberta.states.length - 1;
    const heights = (W) => [roberta.words, gpt].map((words) => TITLE + textHeight(words, column(W), proseType(W)));

    figure(
      canvas,
      {
        height: (W) => (narrow(W) ? heights(W)[0] + 18 + heights(W)[1] : Math.max(...heights(W))) + 16 + 2 * CLOCK_ROW,
        play: (roberta_seconds * 1000) / SPEED,
      },
      (g, { W, H, t }) => {
        const w = column(W),
          x = narrow(W) ? 0 : w + GAP,
          y = narrow(W) ? heights(W)[0] + 18 : 0;
        const seconds = (t / 1000) * SPEED;
        const each = (roberta_seconds * 1000) / SPEED / last,
          k = Math.min(last, Math.floor(t / each));
        g.title(RUNS[0].name, 0, 9);
        paragraph(g, roberta.words, 0, TITLE, w, proseType(W), denoised(roberta, k, appear(t, k * each)));

        const written = given + Math.floor((gpt.length - given) * Math.min(1, seconds / gpt_seconds));
        g.title(RUNS[1].name, x, y + 9);
        paragraph(g, gpt, x, y + TITLE, w, proseType(W), (i) => (i < written ? { text: gpt[i] } : {}));
        clocks(g, H - 2 * CLOCK_ROW, W, RUNS, seconds);
      },
    );
  });
}

const SENTENCE = "we sat by the sea as it got so dark".split(" "),
  MASK_ORDER = [4, 7, 1, 9, 2, 5, 0, 8, 3, 6],
  BERT_RATE = 0.15;

function words(g, text, x, mid, type, look) {
  let at = x;
  text.forEach((word, i) => {
    const w = width(word, type),
      { masked = 0, fresh = 0, written = 1 } = look(i);
    if (written < 1) g.faded(1 - written, () => g.blank(at, mid, w));
    g.faded(written, () => {
      g.faded(fresh, () => g.shaded(at - 2, mid - 8, w + 4, 16));
      g[type](word, at, mid);
      g.faded(masked, () => g.box(at - 2, mid - 8, w + 4, 16, { tone: "masked" }));
    });
    at += w + width(" ", type);
  });
}

function ratesFigure(canvas) {
  const ROW = 22,
    ROWS = SENTENCE.length + 1,
    RATE_W = 52,
    EACH = 0.65 * BEAT_MS,
    FIRST = 0.6 * BEAT_MS;

  figure(canvas, { height: () => TITLE + ROWS * ROW + 2, play: FIRST + (ROWS - 1) * EACH }, (g, { W, t }) => {
    const narrow = W < 480,
      type = narrow ? "codeSmall" : "code",
      textW = width(SENTENCE.join(" "), type);
    const left = narrow ? 0 : (W - RATE_W - textW - 190) / 2,
      bertX = narrow ? W - 84 : left + RATE_W + textW + 70,
      diffusionX = narrow ? W - 30 : bertX + 90;
    const mid = (rate) => TITLE + (rate * (ROWS - 1) + 0.5) * ROW;
    const reached = (r) => (r ? appear(t, FIRST + (r - 1) * EACH) : 1);

    g.note("masked", left, 9);
    g.title("BERT", bertX, 9, "center");
    g.title("diffusion", diffusionX, 9, "center");
    for (let r = 0; r < ROWS; r++) {
      const y = mid(r / (ROWS - 1));
      g.data(`${r * 10}%`, left + 38, y, "right");
      words(g, SENTENCE, left + RATE_W, y, type, (i) => ({ written: reached(r), masked: MASK_ORDER.indexOf(i) < r ? 1 : 0 }));
    }

    const trained = (x, rate) => g.faded(reached(Math.ceil(rate * (ROWS - 1))), () => g.dot(x, mid(rate), 4));
    for (const x of [bertX, diffusionX]) g.line([[snap(x), mid(0)], [snap(x), mid(1)]]);
    trained(bertX, BERT_RATE);
    for (let r = 1; r < ROWS; r++) trained(diffusionX, r / (ROWS - 1));
  });
}

const FINAL = "will begin to assert greater control".split(" ");
const DENOISING = [
  { masked: [0, 1, 2, 3, 4, 5], guess: "will take over their own control" },
  { masked: [0, 1, 3, 4], guess: "will soon over the greater control" },
  { masked: [1, 2, 3], guess: "will begin to have greater control" },
  { masked: [3], guess: FINAL.join(" ") },
].map(({ masked, guess }) => ({ masked, guess: guess.split(" ") }));

function denoiseFigure(canvas) {
  const ROW = 34,
    EACH = 2.2 * BEAT_MS,
    FIRST = 0.6 * BEAT_MS;
  const narrow = (W) => W < 480;

  figure(canvas, { height: (W) => (narrow(W) ? 2 * DENOISING.length * ROW - 8 : TITLE + DENOISING.length * ROW - 8) + KEY, play: FIRST + DENOISING.length * EACH - 0.6 * BEAT_MS }, (g, { W, t }) => {
    const type = narrow(W) || W > 620 ? "code" : "codeSmall",
      textW = Math.max(...DENOISING.map(({ guess }) => width(guess.join(" "), type))) + 4;
    const rightX = narrow(W) ? 2 : W - textW,
      top = narrow(W) ? 0 : TITLE;
    const inputY = (r) => top + (narrow(W) ? 2 * r : r) * ROW + 9,
      guessY = (r) => inputY(r) + (narrow(W) ? ROW : 0);
    if (!narrow(W)) {
      g.title("input", 2, 9);
      g.title("prediction", rightX, 9);
    }
    DENOISING.forEach(({ masked, guess }, r) => {
      const start = FIRST + r * EACH,
        predicted = appear(t, start),
        remasked = r ? appear(t, start - 0.9 * BEAT_MS) : 1;
      const before = r ? DENOISING[r - 1].guess : FINAL;
      words(g, before, 2, inputY(r), type, (i) => ({ written: remasked, masked: masked.includes(i) ? 1 : 0 }));
      words(g, guess, rightX, guessY(r), type, (i) => ({ written: predicted, fresh: masked.includes(i) ? 1 : 0 }));
      if (narrow(W)) {
        const x = textW + 26;
        g.arrow([x, inputY(r)], [x, guessY(r)]);
        g.note("predict", x + 10, (inputY(r) + guessY(r)) / 2);
        if (r) {
          g.arrow([x, guessY(r - 1)], [x, inputY(r)]);
          g.note("re-mask", x + 10, (guessY(r - 1) + inputY(r)) / 2);
        }
      } else {
        g.arrow([textW + 2, inputY(r)], [rightX - 2, guessY(r)]);
        if (r) g.arrow([rightX - 2, guessY(r - 1) + 8], [textW + 2, inputY(r) - 6]);
      }
    });
    g.key([["masked", "masked"], ["focus", "predicted"]]);
  });
}

mount({ hero, "mask-rates": ratesFigure, denoise: denoiseFigure, "roberta-vs-gpt": compareFigure });
