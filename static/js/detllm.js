// detllm-hero.json is the recorded next-token distributions of the nine runs.
// The margin figure's probabilities were recorded at batch 1 on the A100 and the M1 Pro.

import { appear, BEAT_MS, CELL, clamp, figure, KEY, loadJSON, mount, num, snap, TITLE } from "./textbook.js";

const STEPS_PER_SECOND = 15;
const LAST_STEP = 511;
const DRIFT_RANGE_NATS = 0.04;

const oneLine = (token) => (token || "").replace(/\n/g, "↵");

function hero(canvas) {
  let D = null;
  loadJSON("./detllm-hero.json", import.meta.url).then((d) => (D = d));

  const COLS = 20,
    ROW = 22,
    AXIS = 22,
    TEXT = 32,
    GAP = 10;
  const isNarrow = (W) => W < 600,
    rowsIn = (W) => (isNarrow(W) ? 3 : 8),
    tableH = (W) => TITLE + COLS + rowsIn(W) * ROW;

  let pointer = null,
    layout = [];
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  canvas.addEventListener("mouseleave", () => (pointer = null));
  const hovered = () => {
    for (const P of D && pointer ? layout : []) {
      const row = Math.floor((pointer.y - P.y) / ROW);
      if (pointer.x >= P.x && pointer.x <= P.x + P.w && row >= 0 && row < P.rows) return { key: P.key, row };
    }
    return null;
  };

  const glided = { fp: [], int: [] };
  figure(
    canvas,
    {
      height: (W) => tableH(W) + (isNarrow(W) ? GAP + tableH(W) - COLS + AXIS : AXIS + TEXT),
      play: (LAST_STEP / STEPS_PER_SECOND) * 1000,
      paused: () => !D || hovered(),
    },
    (g, { W, H, t, dt }) => {
      const narrow = isNarrow(W),
        ROWS = rowsIn(W);
      const pw = narrow ? W : (W - 44) / 2;
      const step = Math.min(LAST_STEP, Math.round((t / 1000) * STEPS_PER_SECOND));
      const glide = Math.min(1, dt / 90) || 1;
      const over = hovered();

      const panel = (key, x, y) => {
        const fp = key === "fp";
        const nameW = Math.min(80, pw * 0.22),
          driftW = Math.max(72, Math.min(104, pw * 0.27));
        const barX = x + nameW,
          barW = pw - nameW - driftW - 20,
          driftX = x + pw - driftW - 1,
          zeroX = snap(driftX + driftW / 2);
        const headed = fp || !narrow,
          scaled = !fp || !narrow;
        const rowsY = y + TITLE + (headed ? COLS : 0),
          bottom = snap(rowsY + ROWS * ROW);
        layout.push({ key, x, y: rowsY, w: pw, rows: ROWS });

        const name = fp ? "fp16, nine runs" : "int8, nine runs",
          nameY = y + (narrow ? 11 : 9);
        g.title(name, x, nameY);
        if (headed) {
          const headY = y + TITLE + COLS / 2 - 2;
          g.note("next token", x, headY);
          g.note("probability", barX, headY);
          g.note("log-prob drift", zeroX, headY, "center");
        }
        g.line([[zeroX, rowsY], [zeroX, bottom]], { dashed: true });
        g.line([[snap(barX), rowsY], [snap(barX), bottom]]);
        if (scaled) {
          g.line([[driftX, bottom], [driftX + driftW, bottom]]);
          for (const [sign, at, align] of [[-1, snap(driftX), "left"], [0, zeroX, "center"], [1, snap(driftX + driftW - 1), "right"]]) {
            g.line([[at, bottom], [at, bottom + 4]]);
            g.data(sign > 0 ? `+${DRIFT_RANGE_NATS}` : num(sign * DRIFT_RANGE_NATS), at, bottom + 13, align);
          }
        }
        if (!D) return;

        const src = D[key];
        for (let r = 0; r < ROWS; r++) {
          const mid = rowsY + (r + 0.5) * ROW;
          const p = src.p[step][r] / 1e4;
          const s = (glided[key][r] ||= { bar: p, ticks: Array(9).fill(p), drift: Array(9).fill(0) });
          s.bar += (p - s.bar) * glide;

          const token = oneLine(D.vocab[src.ids[step][r]]).replace(/^ /, "·");
          let shown = token;
          for (let n = token.length - 1; n && g.width(shown, "data") > nameW - 8; n--) shown = token.slice(0, n) + "…";
          g.data(shown, x, mid);
          g.bar(barX, mid, s.bar * barW, { tone: r ? "plain" : "focus" });

          for (let i = 0; i < 9; i++) {
            const nats = fp ? driftOf(D, i, step, r) : 0;
            if (nats === null) continue;
            s.ticks[i] += (p * Math.exp(nats) - s.ticks[i]) * glide;
            s.drift[i] += (nats - s.drift[i]) * glide;
            const tx = barX + Math.min(1, s.ticks[i]) * barW + 0.5;
            g.line([[tx, mid - 10], [tx, mid + 10]]);
            g.dot(zeroX + clamp(s.drift[i] / DRIFT_RANGE_NATS, -1, 1) * (driftW / 2 - 3), mid - 7 + (i * 14) / 8);
          }
        }

        const beside = g.width(name, "title") + 18;
        if (narrow) generatedText(g, D, src.toks, step, x + beside, nameY, pw - beside);
        else generatedText(g, D, src.toks, step, x, rowsY + ROWS * ROW + AXIS + TEXT / 2, pw);
      };

      layout = [];
      panel("fp", 0, 0);
      panel("int", narrow ? 0 : pw + 44, narrow ? tableH(W) + GAP : 0);
      if (over) probabilities(g, D, over, step, pointer, W, H);
    },
  );
}

function driftOf(D, i, step, row) {
  const R = D.fp.runs[i];
  return step > R.last || (i === D.fork.run && step > D.fork.step) ? null : R.d[step][row] / 1e4;
}

function generatedText(g, D, tokens, step, x, y, w) {
  const token = oneLine(D.vocab[tokens[step]]);
  const current = token.trimStart();
  const currentW = g.width(current, "data") + 7;
  let before = token.slice(0, token.length - current.length);
  for (let i = step - 1; i >= 0; i--) {
    const longer = oneLine(D.vocab[tokens[i]]) + before;
    if (g.width(longer, "data") + currentW > w - 2) break;
    before = longer;
  }
  g.data(before, x, y);
  g.box(x + g.width(before, "data"), y - 10, currentW, 20, { text: current, tone: "focus" });
}

function probabilities(g, D, { key, row }, step, pointer, W, H) {
  const src = D[key];
  const p = src.p[step][row] / 1e4;
  const rows = src.runs.map((r, i) => {
    const nats = key === "fp" ? driftOf(D, i, step, row) : 0;
    return [`${r.dev} ${r.cfg}`, nats === null ? "forked" : (100 * p * Math.exp(nats)).toFixed(4) + "%"];
  });
  const widest = (k) => Math.max(...rows.map((r) => g.width(r[k], "data")));
  const LINE = 17;
  const w = widest(0) + widest(1) + 36,
    h = rows.length * LINE + 36;
  const x = pointer.x + 14 + w > W - 2 ? Math.max(1, pointer.x - w - 14) : pointer.x + 14;
  const y = clamp(pointer.y + 10, 1, H - h - 2);
  g.box(x, y, w, h);
  g.title(`“${oneLine(D.vocab[src.ids[step][row]]).trim()}”`, x + 10, y + 15);
  rows.forEach(([name, value], i) => {
    g.data(name, x + 10, y + 36 + i * LINE);
    g.data(value, x + w - 10, y + 36 + i * LINE, "right");
  });
}

const BIG = 2 ** 24;
const VALS = [BIG, 1, 1, 1, 1, -BIG, 0.5, 0.25];
const SPACE = "\u200a";

function inPowers(v) {
  if (Math.abs(v) < BIG / 2) return num(v);
  const [power, name] = Math.abs(v) > 2 * BIG ? [4 * BIG, "2²⁶"] : [BIG, "2²⁴"];
  const rest = v - Math.sign(v) * power;
  if (v > 0) return rest ? `${name}${SPACE}+${SPACE}${rest}` : name;
  return rest ? `${rest}${SPACE}−${SPACE}${name}` : `−${name}`;
}

function runningSums(vals, round) {
  const sums = [{ sum: vals[0], exact: vals[0] }];
  for (const v of vals.slice(1)) {
    const last = sums.at(-1);
    sums.push({ sum: round(last.sum + v), exact: last.exact + v });
  }
  return sums;
}
const sumCell = ({ sum, exact }) => ({ text: inPowers(sum), tone: sum === exact ? "plain" : "wrong" });

function inGroups(vals, count, round) {
  const size = vals.length / count;
  const groups = Array.from({ length: count }, (_, i) => vals.slice(i * size, (i + 1) * size));
  const sums = groups.map((group) => runningSums(group, round));
  const sum = runningSums(sums.map((s) => s.at(-1).sum), round).at(-1).sum;
  return { groups, sums, size, result: { sum, exact: vals.reduce((a, b) => a + b) } };
}

const WIRE = 15,
  DROP = 2 * WIRE + 2,
  ADDITION = 2 * CELL + DROP;

function addition(g, { groups, sums, size, result }, { x, y, w, resultW, toResult, between, sumW }, t) {
  const rowW = w - resultW - toResult;
  const cw = (rowW - (groups.length - 1) * between) / (size * groups.length);
  const wireY = snap(y + CELL + WIRE),
    sumY = y + CELL + DROP,
    resultX = x + w - resultW;
  const added = (i) => (i ? appear(t, i * BEAT_MS) : 1);
  const count = groups[0].filter((_, i) => added(i) > 0.5).length;

  const centers = groups.map((vals, p) => {
    const left = x + p * (size * cw + between),
      center = left + (size * cw) / 2;
    g.strip(left, y, CELL, vals.map((v, i) => ({ w: cw, text: inPowers(v), tone: "focus", shade: added(i) })));
    vals.forEach((_, i) => {
      const from = snap(left + (i + 0.5) * cw);
      if (!i) g.arrow([from, y + CELL], [from, y + CELL + WIRE], [center, y + CELL + WIRE], [center, sumY]);
      else g.faded(added(i), () => g.line([[from, y + CELL + 4], [from, wireY], [snap(center), wireY]]));
    });
    g.box(center - sumW / 2, sumY, sumW, CELL, sumCell(sums[p][count - 1]));
    return center;
  });
  centers.slice(1).forEach((c, p) => g.title("+", (centers[p] + c) / 2, sumY + CELL / 2, "center"));
  g.arrow([centers.at(-1) + sumW / 2, sumY + CELL / 2], [resultX, sumY + CELL / 2]);
  g.box(resultX, sumY, resultW, CELL, { ...sumCell(result), alpha: appear(t, size * BEAT_MS) });
  return { centers, sumY, resultMid: resultX + resultW / 2 };
}

function orderFigure(canvas, scale, round) {
  const vals = VALS.map((v) => v * scale);
  const GPUS = [
    { title: "GPU A, left to right", label: "running sum", sums: inGroups(vals, 1, round) },
    { title: "GPU B, as two halves", label: "partial sum", sums: inGroups(vals, 2, round) },
  ];
  const LABEL = 20,
    PANEL = TITLE + ADDITION + LABEL,
    GAP = 22;

  figure(canvas, { height: () => 2 * PANEL + GAP, play: (VALS.length + 0.5) * BEAT_MS }, (g, { W, t }) => {
    const narrow = W < 520;
    const size = narrow ? { resultW: 40, toResult: 20, between: 8, sumW: 62 } : { resultW: 64, toResult: 36, between: 16, sumW: 92 };
    GPUS.forEach(({ title, label, sums }, i) => {
      const top = i * (PANEL + GAP);
      g.title(title, 0, top + 9);
      const { centers, sumY, resultMid } = addition(g, sums, { x: 0, y: top + TITLE, w: W - 1, ...size }, t);
      for (const c of centers) g.note(label, c, sumY + CELL + 12, "center");
      g.note("result", resultMid, sumY + CELL + 12, "center");
    });
  });
}

function batchFigure(canvas) {
  const KERNELS = [
    { title: "batch of 1, four partial sums", batch: 1, sums: inGroups(VALS, 4, Math.fround) },
    { title: "batch of 4, two partial sums", batch: 4, sums: inGroups(VALS, 2, Math.fround) },
    { title: "batch of 8, one running sum", batch: 8, sums: inGroups(VALS, 1, Math.fround) },
  ];
  const PANEL = TITLE + ADDITION,
    GAP = 28,
    SLOT = ADDITION / 8;

  figure(canvas, { height: () => 3 * PANEL + 2 * GAP + KEY, play: (VALS.length + 0.5) * BEAT_MS }, (g, { W, t }) => {
    const narrow = W < 560;
    const stackW = narrow ? 20 : 34,
      x = stackW + (narrow ? 10 : 20);
    const size = narrow ? { resultW: 38, toResult: 18, between: 8, sumW: 50 } : { resultW: 56, toResult: 34, between: 12, sumW: 76 };
    KERNELS.forEach(({ title, batch, sums }, i) => {
      const y = i * (PANEL + GAP) + TITLE;
      g.title(title, 0, y - TITLE + 9);
      for (let r = 0; r < batch; r++) g.box(0, y + r * SLOT, stackW, SLOT, { tone: r ? "plain" : "focus" });
      const { sumY, resultMid } = addition(g, sums, { x, y, w: W - 1 - x, ...size }, t);
      if (!i) g.note("output", resultMid, sumY - 11, "center");
    });
    g.key([["focus", "your row"], ["wrong", "inexact"]]);
  });
}

function pipelineFigure(canvas) {
  const STAGES = ["matmul", "RMSNorm", "matmul", "softmax", "matmul", "SwiGLU", "matmul"];
  const LANES = [
    { title: "a typical int8 model", float: ["RMSNorm", "softmax", "SwiGLU"] },
    { title: "DetLLM", float: [] },
  ];
  const n = STAGES.length;
  const LANE = TITLE + CELL,
    GAP = 26,
    LINK = 22,
    STAGE_MS = 0.8 * BEAT_MS;

  figure(
    canvas,
    { height: (W) => (W < 560 ? TITLE + n * (CELL + LINK) - LINK : 2 * LANE + GAP) + KEY, play: (n + 1.5) * STAGE_MS },
    (g, { W, t }) => {
      const reached = (i) => appear(t, (i + 1) * STAGE_MS);
      const narrow = W < 560;
      const w = narrow ? Math.min(130, W / 2 - 20) : (W - 1 - (n - 1) * LINK) / n;
      LANES.forEach((L, l) => {
        const left = narrow ? (l * W) / 2 : 0,
          top = narrow ? 0 : l * (LANE + GAP);
        g.title(L.title, left, top + 9);
        STAGES.forEach((name, i) => {
          const x = left + (narrow ? 0 : i * (w + LINK)),
            y = top + TITLE + (narrow ? i * (CELL + LINK) : 0);
          const float = L.float.includes(name);
          g.box(x, y, w, CELL, { text: name, tone: float ? "wrong" : "focus", shade: float ? reached(i) : reached(i) - reached(i + 1) });
          if (!i) return;
          if (narrow) g.arrow([x + w / 2, y - LINK], [x + w / 2, y]);
          else g.arrow([x - LINK, y + CELL / 2], [x, y + CELL / 2]);
        });
      });
      g.key([["plain", "integer"], ["wrong", "float"]]);
    },
  );
}

const MACHINES = ["A100", "M1 Pro"];
const PICKS = [
  { step: "first token", tokens: ["there", "thus"], percent: [[67.43, 4.7], [67.96, 4.48]], picked: [0, 0] },
  { step: "step 457", tokens: ["introduces", "is"], percent: [[19.31, 18.72], [19.08, 19.08]], picked: [0, 1] },
];

function marginFigure(canvas) {
  const ROW = 22,
    PAIR = 2 * ROW,
    GAP = 18,
    PANEL = TITLE + 2 * PAIR + GAP;
  const MACHINE_W = 62,
    TOKEN_W = 76,
    VALUE_W = 51,
    BETWEEN = 24,
    LONGEST = PICKS.map((P) => Math.max(...P.percent.flat()));

  figure(canvas, { height: (W) => (W < 560 ? 2 * PANEL + BETWEEN : PANEL), play: 5.8 * BEAT_MS }, (g, { W, t }) => {
    const narrow = W < 560;
    const beside = TOKEN_W + VALUE_W;
    const perPercent = narrow ? (W - MACHINE_W - beside) / LONGEST[0] : (W - MACHINE_W - BETWEEN - 2 * beside) / (LONGEST[0] + LONGEST[1]);
    PICKS.forEach((P, p) => {
      const top = narrow ? p * (PANEL + BETWEEN) : 0,
        axis = MACHINE_W + TOKEN_W + (narrow || !p ? 0 : LONGEST[0] * perPercent + VALUE_W + BETWEEN + TOKEN_W);
      g.title(P.step, axis, top + 9);
      MACHINES.forEach((machine, m) => {
        const y = top + TITLE + m * (PAIR + GAP);
        if (narrow || !p) g.title(machine, 0, y + PAIR / 2);
        P.tokens.forEach((token, r) => {
          const mid = y + (r + 0.5) * ROW,
            w = P.percent[m][r] * perPercent;
          const picked = P.picked[m] === r;
          g.data(token, axis - 8, mid, "right");
          g.bar(axis, mid, w, { tone: picked ? (r ? "wrong" : "focus") : "plain", shade: appear(t, (1 + 1.5 * (2 * p + m)) * BEAT_MS) });
          g.data(`${P.percent[m][r].toFixed(2)}%`, axis + w + 9, mid);
        });
        g.line([[snap(axis), snap(y)], [snap(axis), snap(y + PAIR)]]);
      });
    });
  });
}

mount({
  hero,
  "float-order": (c) => orderFigure(c, 1, Math.fround),
  "int-order": (c) => orderFigure(c, 4, (v) => v),
  "batch-variance": batchFigure,
  pipeline: pipelineFigure,
  margin: marginFigure,
});
