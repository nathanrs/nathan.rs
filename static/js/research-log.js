// The speeds and the paths are made up.

import { BEAT_MS, CELL, clamp, ease, figure, hash, KEY, lerp, mount, seg, snap, TITLE } from "./textbook.js";

const STEPS = 4,
  STEP_BEATS = [0.5, 0.65, 0.85, 1.45];

function hero(canvas) {
  const BAR = 16,
    BETWEEN = 18,
    NAMES = 62,
    SYNC = 0.5,
    SLOWDOWN = 0.62 * BEAT_MS;
  const SYNC_ROUND = STEPS * Math.max(...STEP_BEATS) + SYNC;
  const narrow = (W) => W < 560,
    roundsIn = (W) => (narrow(W) ? 2 : 3),
    end = (W) => roundsIn(W) * SYNC_ROUND,
    lane = (W) => (narrow(W) ? 21 : 24),
    workers = (W) => (narrow(W) ? STEP_BEATS.toSpliced(1, 1) : STEP_BEATS),
    panelH = (W) => TITLE + workers(W).length * lane(W);
  const METHODS = [
    { title: "Local SGD", round: () => SYNC_ROUND },
    { title: "Async Local-SGD", round: (step) => STEPS * step + SYNC },
  ];

  figure(canvas, { height: (W) => 2 * panelH(W) + BETWEEN + KEY, play: end(canvas.clientWidth) * SLOWDOWN }, (g, { W, t }) => {
    const LANE = lane(W),
      PANEL = panelH(W),
      now = t / SLOWDOWN,
      at = (beats) => NAMES + (beats / end(W)) * (W - 6 - NAMES);
    METHODS.forEach(({ title, round }, m) => {
      const top = m * (PANEL + BETWEEN);
      g.title(title, 0, top + 9);
      workers(W).forEach((step, i) => {
        const mid = top + TITLE + (i + 0.5) * LANE,
          every = round(step);
        g.data(`worker ${i + 1}`, 0, mid);
        g.line([[NAMES, snap(mid)], [at(end(W)), snap(mid)]]);
        for (let r = 0; r * every < end(W) - 0.01; r++) {
          for (let s = 0; s < STEPS; s++) {
            const from = r * every + s * step,
              to = from + step;
            if (to > end(W)) break;
            g.box(at(from), mid - BAR / 2, at(to) - at(from), BAR);
            if (now > from) g.box(at(from), mid - BAR / 2, at(Math.min(now, to)) - at(from), BAR, { tone: "focus" });
          }
          const sent = (r + 1) * every - SYNC / 2;
          if (sent < end(W)) g[now >= sent ? "dot" : "circle"](at(sent), snap(mid), 3.5);
        }
      });
      if (!m) {
        for (let r = 1; r <= roundsIn(W); r++) {
          const x = snap(at(r * SYNC_ROUND - SYNC / 2));
          g.line([[x, top + TITLE + LANE / 2], [x, top + PANEL - LANE / 2]], { heavy: now >= r * SYNC_ROUND - SYNC / 2 });
        }
      }
    });
    if (now > 0 && now < end(W)) g.line([[snap(at(now)), TITLE], [snap(at(now)), 2 * PANEL + BETWEEN]], { dashed: true });
    g.key([["focus", "local step"], ["dot", "update to the shared weights"]]);
  });
}

function averagingFigure(canvas) {
  const H = 196,
    SPREAD = [-1, -0.34, 0.3, 1],
    REACH = 66,
    STEP_MS = 0.5 * BEAT_MS,
    FIRST = 0.5 * BEAT_MS,
    MERGE_AT = FIRST + STEPS * STEP_MS + 0.2 * BEAT_MS,
    EACH = MERGE_AT + 1.3 * BEAT_MS;
  const roundsIn = (W) => (W < 480 ? 2 : 3);

  figure(canvas, { height: () => H, play: roundsIn(canvas.clientWidth) * EACH - 0.3 * BEAT_MS }, (g, { W, t }) => {
    const rounds = roundsIn(W),
      across = (W - 66) / (rounds * 0.93);
    let start = [14, H / 2 - 16];
    for (let r = 0; r < rounds; r++) {
      const since = t - r * EACH;
      const paths = SPREAD.map((spread, i) =>
        Array.from({ length: STEPS + 1 }, (_, s) => {
          const share = s / STEPS,
            pull = spread + 0.45 * (hash(i * 7 + r * 13) - 0.35);
          return [start[0] + across * share * (0.84 + 0.14 * Math.abs(spread)), start[1] + REACH * pull * share ** 1.4];
        }),
      );
      const ends = paths.map((path) => path.at(-1)),
        average = [0, 1].map((axis) => ends.reduce((sum, point) => sum + point[axis], 0) / ends.length);
      const stepped = clamp((since - FIRST) / STEP_MS, 0, STEPS),
        merged = ease(seg(since, MERGE_AT, MERGE_AT + 0.6 * BEAT_MS));

      for (const path of paths) g.line(path);
      for (const end of ends) g.line([end, average], { dashed: true });
      if (merged === 1) g.vector(start, average, { heavy: true });
      paths.forEach((path, i) => {
        for (let s = 1; s <= STEPS; s++) g[stepped >= s ? "dot" : "circle"](...path[s], 2.2);
        const s = Math.min(STEPS - 1, Math.floor(stepped));
        const walking = [0, 1].map((axis) => lerp(path[s][axis], path[s + 1][axis], ease(seg(stepped - s, 0, 0.7))));
        if (since > 0 && merged < 1) g.dot(...walking.map((v, axis) => lerp(v, average[axis], merged)), 4);
      });
      g[r === 0 || since > 0 ? "dot" : "circle"](...start, 4.5);
      g.symbol(`θ(${r})`, start[0] + (r ? 11 : -12), start[1] + 25);
      start = average;
    }
    g[t >= rounds * EACH - 0.7 * BEAT_MS ? "dot" : "circle"](...start, 4.5);
    g.symbol(`θ(${rounds})`, start[0] + 11, start[1] + 25);
  });
}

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
  const STEP_MS = STEP_BEATS.map((beats) => beats * BEAT_MS);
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

mount({ hero, averaging: averagingFigure, "async-sgd": asyncFigure, halos: halosFigure });
