// The speeds are made up.

import { BEAT_MS, CELL, figure, mount } from "./textbook.js";

const LINK = 40,
  FLASH = 0.45 * BEAT_MS;

function exchange(g, x, top, bottom, sending) {
  g.vector([x - 7, bottom - 3], [x - 7, top + 4], { heavy: sending });
  g.vector([x + 7, top + 4], [x + 7, bottom - 3], { heavy: sending });
}

const since = (t, every) => t % every;
const sends = (t, every) => Math.floor(t / every);
const sending = (t, every) => t >= every && since(t, every) < FLASH;

function asyncFigure(canvas) {
  const STEPS = 4,
    STEP_MS = [0.5, 0.65, 0.85, 1.45].map((beats) => beats * BEAT_MS);
  const ROUND = STEP_MS.map((ms) => STEPS * ms);
  const version = (t) => ROUND.reduce((sum, every) => sum + sends(t, every), 0);

  figure(canvas, { height: () => 2 * CELL + LINK + 44, play: 15 * BEAT_MS }, (g, { W, t }) => {
    const gap = W < 500 ? 14 : 36,
      w = (W - 1 - gap * (ROUND.length - 1)) / ROUND.length,
      y = 1 + CELL + LINK;
    g.box(0, 1, W - 1, CELL, { text: `parameter server, version ${version(t)}`, type: "title" });
    ROUND.forEach((every, i) => {
      const x = i * (w + gap),
        done = Math.floor(since(t, every) / STEP_MS[i]);
      exchange(g, x + w / 2, 1 + CELL, y, sending(t, every));
      g.strip(x, y, CELL, Array.from({ length: STEPS }, (_, s) => ({ w: w / STEPS, tone: s < done ? "focus" : "plain" })));
      g.title(`worker ${i + 1}`, x + w / 2, y + CELL + 15, "center");
      g.note(`${W < 500 ? "from" : "from version"} ${version(sends(t, every) * every)}`, x + w / 2, y + CELL + 34, "center");
    });
  });
}

function halosFigure(canvas) {
  const WORKERS = 3;
  const REGIONS = [5.2, 6.1, 7.3, 8.6].map((beats, r) => ({
    every: beats * BEAT_MS,
    workers: Array.from({ length: WORKERS }, (_, i) => (1.3 + 0.37 * ((2 * i + r) % 4)) * BEAT_MS),
  }));

  figure(canvas, { height: () => 3 * CELL + 2 * LINK + 24, play: 17.7 * BEAT_MS }, (g, { W, t }) => {
    const gap = W < 500 ? 12 : 20,
      w = (W - 1 - gap * (REGIONS.length - 1)) / REGIONS.length;
    const [global, local, worker] = [1, 1 + CELL + LINK, 1 + 2 * (CELL + LINK)];
    g.box(0, global, W - 1, CELL, { text: "global parameter server", type: "title" });
    REGIONS.forEach(({ every, workers }, r) => {
      const x = r * (w + gap);
      exchange(g, x + w / 2, global + CELL, local, sending(t, every));
      g.box(x, local, w, CELL, { text: `LPS ${r + 1}`, type: "title", tone: sending(t, every) ? "focus" : "plain" });
      workers.forEach((ms, i) => {
        const pitch = w / WORKERS;
        const now = sending(t, ms);
        g.vector([x + (i + 0.5) * pitch, worker - 3], [x + (i + 0.5) * pitch, local + CELL + 4], { heavy: now });
        g.box(x + i * pitch + 2, worker, pitch - 4, CELL, { tone: now ? "focus" : "plain" });
      });
      g.title("workers", x + w / 2, worker + CELL + 15, "center");
    });
  });
}

mount({ "async-sgd": asyncFigure, halos: halosFigure });
