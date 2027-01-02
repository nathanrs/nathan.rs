import { appear, BEAT_MS, CELL, ease, figure, lerp, mount, num, seg, snap, TITLE } from "./textbook.js";

const OPERATIONS = [
  { name: "e", op: "×", inputs: ["a", "b"] },
  { name: "d", op: "+", inputs: ["e", "c"] },
  { name: "L", op: "×", inputs: ["d", "f"] },
];
const value = { a: 2, b: -3, c: 10, f: -2 },
  slope = {},
  grad = { L: 1 };
for (const { name, op, inputs } of OPERATIONS) {
  const [x, y] = inputs.map((input) => value[input]);
  value[name] = op === "×" ? x * y : x + y;
  inputs.forEach((input, i) => (slope[input] = op === "×" ? [y, x][i] : 1));
}
for (const { name, inputs } of OPERATIONS.toReversed()) for (const input of inputs) grad[input] = slope[input] * grad[name];

const FORWARD_AT = 0.6 * BEAT_MS,
  FORWARD = 1.2 * BEAT_MS,
  BACKWARD_AT = FORWARD_AT + OPERATIONS.length * FORWARD + 0.4 * BEAT_MS,
  BACKWARD = 1.1 * BEAT_MS;
const BACKWARD_ORDER = OPERATIONS.toReversed().flatMap(({ inputs }) => inputs);
const forwardStart = (i) => FORWARD_AT + i * FORWARD;
const backwardStart = (input) => BACKWARD_AT + BACKWARD * (BACKWARD_ORDER.indexOf(input) + 1);

function graph(canvas) {
  const NAME = 22,
    NUMBER = 46,
    NODE = NAME + 2 * NUMBER,
    HEAD = 20,
    ROW = 32,
    LEVEL = CELL + 78,
    BESIDE = 30,
    R = 10;
  const narrow = (W) => W < 560;

  function layout(W) {
    const at = {};
    OPERATIONS.forEach(({ name, inputs }, i) => {
      if (narrow(W)) {
        const y = HEAD + i * LEVEL;
        inputs.forEach((input, j) => (at[input] = { x: W / 2 + (j ? BESIDE / 2 : -BESIDE / 2 - NODE), y }));
        at[name + "op"] = { x: W / 2, y: y + CELL + (LEVEL - CELL) / 2 };
      } else {
        const gap = (W - 1 - 4 * NODE) / 3;
        inputs.forEach((input, j) => (at[input] = { x: i * (NODE + gap), y: HEAD + (i + 2 * j) * ROW }));
        at[name + "op"] = { x: i * (NODE + gap) + NODE + gap / 2, y: HEAD + (i + 1) * ROW + CELL / 2 };
      }
    });
    at.L = narrow(W) ? { x: W / 2 - NODE / 2, y: HEAD + 3 * LEVEL } : { x: W - 1 - NODE, y: HEAD + 3 * ROW };
    return at;
  }
  const heightOf = (W) => (narrow(W) ? HEAD + 3 * LEVEL + CELL + 2 : HEAD + 4 * ROW + CELL + 2);

  figure(canvas, { height: heightOf, play: backwardStart(BACKWARD_ORDER.at(-1)) + BACKWARD }, (g, { W, t }) => {
    const at = layout(W);
    const during = (start, length) => appear(t, start) - appear(t, start + length - 0.3 * BEAT_MS);
    const end = ([x, y], [toX, toY], by) => {
      const share = by / Math.hypot(toX - x, toY - y);
      return [lerp(x, toX, share), lerp(y, toY, share)];
    };
    const edge = (node, op, { into, forward, backward }) => {
      const side = narrow(W) ? [node.x + NODE / 2, node.y + (into ? CELL : 0)] : [node.x + (into ? NODE : 0), node.y + CELL / 2];
      const center = [op.x, op.y],
        ends = [end(side, center, 4), end(center, side, R + 3)];
      const [from, to] = into !== backward ? ends : ends.toReversed();
      g.vector(from, to, { heavy: forward || backward });
      return [lerp(side[0], op.x, 0.5), lerp(side[1], op.y, 0.5)];
    };

    const valueShade = {},
      gradShade = { L: during(BACKWARD_AT, BACKWARD) };
    OPERATIONS.forEach(({ name, op, inputs }, i) => {
      const start = forwardStart(i),
        node = at[name + "op"],
        running = t >= start && t < start + FORWARD;
      const pulling = inputs.find((input) => t >= backwardStart(input) && t < backwardStart(input) + BACKWARD);
      for (const input of inputs) {
        const pulled = backwardStart(input);
        valueShade[input] = during(start, FORWARD);
        gradShade[input] = during(pulled + 0.4 * BEAT_MS, BACKWARD - 0.4 * BEAT_MS);
        const [x, y] = edge(at[input], node, { into: true, forward: running, backward: input === pulling });
        const upper = at[input].y < node.y && (!narrow(W) || input === inputs[0]);
        g.faded(appear(t, pulled), () => {
          if (narrow(W)) g.data(`× ${num(slope[input])}`, x + (upper ? -12 : 12), y + 8, upper ? "right" : "left");
          else g.data(`× ${num(slope[input])}`, x + 4, y + (upper ? -11 : 12), "center");
        });
      }
      valueShade[name] = Math.max(valueShade[name] ?? 0, during(start + 0.5 * BEAT_MS, FORWARD - 0.5 * BEAT_MS));
      gradShade[name] = Math.max(gradShade[name] ?? 0, ...inputs.map((input) => during(backwardStart(input), BACKWARD)));
      edge(at[name], node, { into: false, forward: running, backward: Boolean(pulling) });
      g.circle(node.x, node.y, R);
      g.title(op, node.x, node.y + 1, "center");
    });
    const made = Object.fromEntries(OPERATIONS.map(({ name }, i) => [name, appear(t, forwardStart(i) + 0.5 * BEAT_MS)]));
    for (const name of Object.keys(value)) {
      const { x, y } = at[name];
      const known = name === "L" ? appear(t, BACKWARD_AT) : appear(t, backwardStart(name) + 0.4 * BEAT_MS);
      g.strip(x, y, CELL, [
        { w: NAME, text: name, type: "symbol" },
        { w: NUMBER, text: num(value[name]), alpha: made[name] ?? 1, tone: "focus", shade: valueShade[name] },
        { w: NUMBER, text: num(grad[name]), alpha: known, tone: "focus", shade: gradShade[name] },
      ]);
    }
    for (const name of narrow(W) ? ["a", "b"] : ["a", "e", "d", "L"]) {
      g.note("value", at[name].x + NAME + NUMBER / 2, at[name].y - 11, "center");
      g.note("grad", at[name].x + NAME + 1.5 * NUMBER, at[name].y - 11, "center");
    }
  });
}

const X = 2,
  Y = 4,
  LEARNING_RATE = 0.1;
const loss = (w) => (w * X - Y) ** 2,
  slopeAt = (w) => 2 * (w * X - Y) * X;
const WEIGHTS = [0.4];
for (let k = 1; k <= 6; k++) WEIGHTS.push(WEIGHTS[k - 1] - LEARNING_RATE * slopeAt(WEIGHTS[k - 1]));

function descent(canvas) {
  const ITERATIONS = 6,
    PLOT = 168,
    ROW = 24,
    COLUMN = 66,
    GAP = 36,
    BETWEEN = 24,
    AXIS = 20,
    TABLE = TITLE + ITERATIONS * ROW + 2;
  const EACH = 1.7 * BEAT_MS,
    LOSS_AT = 0.3 * BEAT_MS,
    GRAD_AT = 0.6 * BEAT_MS,
    MOVE_AT = 1 * BEAT_MS;
  const W_MAX = 4,
    LOSS_MAX = loss(0);
  const narrow = (W) => W < 480;
  const short = (v) => num(Number(Math.abs(v) < 0.001 ? v.toFixed(6) : v.toFixed(4)).toString());

  figure(canvas, { height: (W) => (narrow(W) ? PLOT + AXIS + BETWEEN + TABLE : PLOT + AXIS), play: ITERATIONS * EACH }, (g, { W, t }) => {
    const plotW = narrow(W) ? W - 1 : W - 1 - GAP - 3 * COLUMN,
      tableX = narrow(W) ? 0 : plotW + GAP,
      tableY = narrow(W) ? PLOT + AXIS + BETWEEN : 0,
      column = narrow(W) ? (W - 1) / 3 : COLUMN;
    const k = Math.min(ITERATIONS - 1, Math.floor(t / EACH)),
      since = t - k * EACH;
    const at = (w, l = loss(w)) => [(w / W_MAX) * (plotW - 14), PLOT - (l / LOSS_MAX) * (PLOT - TITLE)];

    const floor = snap(PLOT),
      left = 0.5;
    g.line([[left, TITLE - 8], [left, floor], [plotW, floor]]);
    g.note("loss", 0, 9);
    g.symbol("w", plotW, PLOT + 12, "right");
    const [bestX] = at(Y / X);
    g.line([[snap(bestX), TITLE], [snap(bestX), floor]], { dashed: true });
    g.data(Y / X, bestX, PLOT + 12, "center");
    g.line(Array.from({ length: 81 }, (_, i) => at((i / 80) * W_MAX)));

    const weight = lerp(WEIGHTS[k], WEIGHTS[k + 1], ease(seg(since, MOVE_AT, EACH - 0.1 * BEAT_MS)));
    for (let i = 0; i <= k; i++) g.circle(...at(WEIGHTS[i]), 3);
    g.dot(...at(weight), 4);

    ["w", "loss", "gradient"].forEach((name, c) => g[c ? "note" : "symbol"](name, tableX + (c + 0.5) * column, tableY + 9, "center"));
    WEIGHTS.slice(0, ITERATIONS).forEach((w, i) => {
      const cells = [w, loss(w), slopeAt(w)].map((v, c) => ({
        w: column,
        text: short(v),
        alpha: i || c ? appear(t, i * EACH + [0, LOSS_AT, GRAD_AT][c]) : 1,
        tone: "focus",
        shade: i === k ? 1 - appear(since, EACH - 0.3 * BEAT_MS) : 0,
      }));
      g.strip(tableX, tableY + TITLE + i * ROW - 6, ROW, cells);
    });
  });
}

mount({ hero: graph, descent });
