// roberta-diffusion.json was read off the post's original GIFs, so word positions are approximate.
// In its states, 0 is a mask, 1 is the final word, and a string is another word.

import { appear, BEAT_MS, CLOCK_ROW, clocks, figure, loadJSON, mount, paragraph, proseType, textHeight, TITLE } from "./textbook.js";

const DATA = loadJSON("./roberta-diffusion.json", import.meta.url);

function denoised({ words, states }, k, shade) {
  return (i) => {
    const state = states[k][i];
    if (state === 0 || (state !== 1 && state.length > words[i].length)) return {};
    return { text: state === 1 ? words[i] : state, fresh: k && states[k - 1][i] !== state ? shade : 0 };
  };
}

function hero(canvas) {
  const STEP = 0.8 * BEAT_MS;
  DATA.then(({ hero: run }) => {
    const last = run.states.length - 1;
    figure(canvas, { height: (W) => textHeight(run.words, W, proseType(W)), play: (last + 1) * STEP }, (g, { W, t }) => {
      const k = Math.min(last, Math.floor(t / STEP));
      paragraph(g, run.words, 0, 0, W, proseType(W), denoised(run, k, appear(t, k * STEP) - appear(t, (last + 1) * STEP - 300)));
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

mount({ hero, "roberta-vs-gpt": compareFigure });
