// The speed is SWE-grep-mini's and the round trip is between US coasts. The tokens per call and the search time are made up.

import { appear, BEAT_MS, CELL, clamp, figure, KEY, lerp, mount, seg, snap, TITLE } from "./textbook.js";

const TOKENS_PER_CALL = 100,
  MS_PER_TOKEN = 0.35,
  ONE_WAY_MS = 40,
  SEARCH_MS = 15;
const WRITE_MS = TOKENS_PER_CALL * MS_PER_TOKEN;

function schedule(calls, oneWay) {
  const each = WRITE_MS + SEARCH_MS + 2 * oneWay;
  return Array.from({ length: calls }, (_, i) => {
    const write = i * each,
      sent = write + WRITE_MS,
      search = sent + oneWay,
      found = search + SEARCH_MS;
    return { write, sent, search, found, back: found + oneWay };
  });
}

function hero(canvas) {
  const LINE = 20,
    BETWEEN = 24,
    AXIS = 28,
    NAMES = 52,
    START = 0.5 * BEAT_MS,
    SLOWDOWN = 11;
  const narrow = (W) => W < 560,
    callsIn = (W) => (narrow(W) ? 4 : 8),
    crossing = (W) => (narrow(W) ? 34 : 70),
    apart = (W) => TITLE + 2 * LINE + crossing(W);
  const TOGETHER = TITLE + LINE;
  const total = (W) => schedule(callsIn(W), ONE_WAY_MS).at(-1).back;

  figure(canvas, { height: (W) => apart(W) + BETWEEN + TOGETHER + AXIS + KEY, play: START + total(canvas.clientWidth) * SLOWDOWN }, (g, { W, H, t }) => {
    const calls = callsIn(W),
      end = total(W),
      now = Math.max(0, t - START) / SLOWDOWN;
    const at = (ms) => NAMES + (ms / end) * (W - 2 - NAMES);
    const row = (name, y) => {
      g.data(name, 0, y + LINE / 2);
      g.line([[NAMES, snap(y + LINE / 2)], [W - 1, snap(y + LINE / 2)]]);
    };
    const write = ({ write, sent }, y) => {
      const done = at(clamp(now, write, sent)) - at(write);
      g.box(at(write), y, at(sent) - at(write), LINE);
      if (done > 0) g.box(at(write), y, done, LINE, { tone: "focus" });
    };
    const search = ({ search, found }, y) => g.box(at(search), y, at(found) - at(search), LINE);
    const message = (from, to, y, toY) => {
      const ends = [[at(from), y], [at(to), toY]];
      g.vector(...ends, { heavy: now >= from && now < to });
      const share = seg(now, from, to);
      if (share > 0 && share < 1) g.dot(lerp(ends[0][0], ends[1][0], share), lerp(y, toY, share), 3.5);
    };

    const server = TITLE,
      laptop = server + LINE + crossing(W);
    g.title("code on the laptop", 0, 9);
    row("server", server);
    row("laptop", laptop);
    for (const call of schedule(calls, ONE_WAY_MS)) {
      message(call.sent, call.search, server + LINE, laptop);
      message(call.found, call.back, laptop, server + LINE);
      write(call, server);
      search(call, laptop);
    }

    const below = apart(W) + BETWEEN;
    g.title("code on the server", 0, below + 9);
    row("server", below + TITLE);
    for (const call of schedule(calls, 0)) {
      write(call, below + TITLE);
      search(call, below + TITLE);
    }

    const axis = snap(below + TOGETHER + 8);
    g.line([[NAMES, axis], [W - 1, axis]]);
    for (let ms = 0; ms <= end; ms += 200) {
      const x = snap(at(ms));
      g.line([[x, axis], [x, axis + 4]]);
      g.data(ms ? `${ms / 1000} s` : "0", x, axis + 14, ms ? "center" : "left");
    }
    if (now > 0 && now < end) g.line([[snap(at(now)), server - 4], [snap(at(now)), axis]], { dashed: true });
    g.key([["focus", "writing a tool call"], ["plain", "searching the code"]]);
  });
}

const THINK = { at: "LLM", beats: 0.5 };
const ARCHITECTURES = [
  {
    title: "traditional architecture",
    rounds: 3,
    path: [THINK, { from: "LLM", to: "codebase", beats: 1 }, { at: "codebase", beats: 0.3 }, { from: "codebase", to: "LLM", beats: 1 }],
  },
  {
    title: "our architecture",
    rounds: 8,
    path: [
      THINK,
      { from: "LLM", to: "daemon", beats: 0.11 },
      { from: "daemon", to: "codebase", beats: 0.11 },
      { at: "codebase", beats: 0.11 },
      { from: "codebase", to: "daemon", beats: 0.11 },
      { from: "daemon", to: "LLM", beats: 0.11 },
    ],
  },
];
const roundBeats = ({ path }) => path.reduce((sum, { beats }) => sum + beats, 0);

function architecture(canvas) {
  const PAD = 10,
    LABEL = 22,
    MACHINE = LABEL + CELL + PAD,
    PANEL = TITLE + MACHINE,
    BETWEEN = 24,
    APART = 5;
  const SIZES = {
    wide: { LLM: 48, daemon: 98, codebase: 70, link: 28, daemonName: "search daemon" },
    narrow: { LLM: 38, daemon: 56, codebase: 66, link: 18, daemonName: "daemon" },
  };

  figure(canvas, { height: () => 2 * PANEL + BETWEEN + 2, play: ARCHITECTURES[0].rounds * roundBeats(ARCHITECTURES[0]) * BEAT_MS }, (g, { W, t }) => {
    const size = W < 480 ? SIZES.narrow : SIZES.wide;
    const laptopW = size.codebase + 2 * PAD,
      serverW = size.LLM + size.daemon + size.codebase + 2 * size.link + 2 * PAD,
      serverX = W - 1 - serverW;

    ARCHITECTURES.forEach(({ title, rounds, path }, a) => {
      const top = a * (PANEL + BETWEEN),
        y = top + TITLE + LABEL,
        mid = snap(y + CELL / 2);
      g.title(title, 0, top + 9);
      for (const [name, x, w] of [["laptop", 0, laptopW], ["server", serverX, serverW]]) {
        g.box(x, top + TITLE, w, MACHINE);
        g.note(name, x + PAD, top + TITLE + LABEL / 2 + 1);
      }

      const left = serverX + PAD,
        daemonX = left + size.LLM + size.link;
      const boxes = { LLM: { x: left, w: size.LLM, text: "LLM" } };
      if (a) {
        boxes.daemon = { x: daemonX, w: size.daemon, text: size.daemonName };
        boxes.codebase = { x: daemonX + size.daemon + size.link, w: size.codebase, text: "codebase" };
      } else boxes.codebase = { x: PAD, w: size.codebase, text: "codebase" };

      const length = roundBeats({ path }) * BEAT_MS;
      let since = Math.min(t, rounds * length - 1) % length;
      const now = path.find(({ beats }) => (since < beats * BEAT_MS ? true : ((since -= beats * BEAT_MS), false)));

      for (const { from, to, beats } of path) {
        if (!from) continue;
        const [start, end] = [boxes[from], boxes[to]],
          right = end.x > start.x;
        const ends = [right ? start.x + start.w + 3 : start.x - 3, right ? end.x - 3 : end.x + end.w + 3],
          lane = mid + (right === Boolean(a) ? -APART : APART),
          moving = now.from === from && now.to === to;
        g.vector([ends[0], lane], [ends[1], lane], { heavy: moving });
        if (moving) g.dot(lerp(...ends, since / (beats * BEAT_MS)), lane, 3.5);
      }
      for (const [name, { x, w, text }] of Object.entries(boxes)) g.box(x, y, w, CELL, { text, tone: "focus", shade: now.at === name || (name === "daemon" && now.to === name) ? 1 : 0 });

      const gap = (laptopW + serverX) / 2;
      if (a) {
        g.arrow([laptopW, mid - 0.5], [left, mid - 0.5]);
        g.note("SSH", gap, mid - 12, "center");
      } else {
        g.note("tool call", gap, mid - APART - 12, "center");
        g.note("result", gap, mid + APART + 12, "center");
      }
    });
  });
}

mount({ hero, architecture });
