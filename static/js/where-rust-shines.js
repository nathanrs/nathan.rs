import { appear, BEAT_MS, CELL, clamp, figure, mount, snap, TITLE, width } from "./textbook.js";

const TOKENS = [
  ["let", "Let"],
  ["y", "Ident"],
  ["=", "Assign"],
  ["(", "LParen"],
  ["a", "Ident"],
  ["+", "Plus"],
  ["b", "Ident"],
  [")", "RParen"],
  ["*", "Star"],
  ["c", "Ident"],
  [";", "Semicolon"],
].map(([text, type]) => ({ text, type }));
const NODES = [
  { name: "Add", under: 5, children: [4, 6] },
  { name: "Mul", under: 8, children: ["Add", 9] },
  { name: "Let", under: 2, children: [1, "Mul"] },
];

function hero(canvas) {
  const SOURCE = 26,
    TOKEN_Y = TITLE + SOURCE + 22,
    TREE = TOKEN_Y + CELL + 36,
    LEVEL = 46,
    NODE_W = 50,
    FIRST = 0.5 * BEAT_MS,
    LEX = 0.5 * BEAT_MS,
    PARSE = 1.2 * BEAT_MS;
  const shownIn = (W) => (W < 560 ? { from: 3, count: 7, nodes: NODES.slice(0, 2) } : { from: 0, count: TOKENS.length, nodes: NODES });
  const parseAt = (count) => FIRST + count * LEX + 0.4 * BEAT_MS;

  const { count: tokens, nodes: built } = shownIn(canvas.clientWidth);
  figure(canvas, { height: (W) => TREE + (shownIn(W).nodes.length - 1) * LEVEL + CELL + 2, play: parseAt(tokens) + built.length * PARSE - 0.4 * BEAT_MS }, (g, { W, t }) => {
    const { from, count, nodes } = shownIn(W),
      column = (W - 1) / count,
      cellW = column - 6;
    const x = (i) => (i - from + 0.5) * column,
      at = Object.fromEntries(nodes.map(({ name, under }, level) => [name, [x(under), TREE + level * LEVEL]]));
    const reading = Math.floor((t - FIRST) / LEX),
      parsing = Math.floor((t - parseAt(count)) / PARSE);

    TOKENS.slice(from, from + count).forEach(({ text, type }, k) => {
      const i = from + k,
        lexed = FIRST + k * LEX;
      const active = { tone: "focus", shade: k === reading ? 1 : 0 };
      if (k === reading) g.shaded(x(i) - width(text, "code") / 2 - 4, 4, width(text, "code") + 8, 20);
      g.code(text, x(i), 14, "center");
      g.arrow([x(i), 28], [x(i), TOKEN_Y - 4]);
      g.box(x(i) - cellW / 2, TOKEN_Y, cellW, CELL, { text: t >= lexed ? type : "", type: "note", alpha: appear(t, lexed), ...active });
    });

    nodes.forEach(({ name, children }, n) => {
      const [nodeX, top] = at[name],
        built = appear(t, parseAt(count) + n * PARSE);
      for (const child of children) {
        const [childX, childY] = at[child] ? [at[child][0], at[child][1] + CELL] : [x(child), TOKEN_Y + CELL];
        const side = Math.sign(childX - nodeX);
        g.line([[childX, childY], [nodeX + (side * NODE_W) / 4, top]], { heavy: n === parsing });
      }
      g.box(nodeX - NODE_W / 2, top, NODE_W, CELL, { text: built ? name : "", type: "code", alpha: built, tone: "focus", shade: n === parsing ? 1 : 0 });
    });
  });
}

const BEFORE = {
  Mul: { text: "Mul", at: [1.25, 0] },
  Add: { text: "Add", at: [0.5, 1], parent: "Mul" },
  c: { text: "c", at: [2, 1], parent: "Mul" },
  a: { text: "a", at: [0, 2], parent: "Add" },
  b: { text: "b", at: [1, 2], parent: "Add" },
};
const AFTER = {
  Add: { text: "Add", at: [1.5, 0] },
  MulA: { text: "Mul", at: [0.5, 1], parent: "Add" },
  MulB: { text: "Mul", at: [2.5, 1], parent: "Add" },
  a: { text: "a", at: [0, 2], parent: "MulA" },
  cA: { text: "c", at: [1, 2], parent: "MulA" },
  b: { text: "b", at: [2, 2], parent: "MulB" },
  cB: { text: "c", at: [3, 2], parent: "MulB" },
};
const MOVES = [
  { from: ["Mul", "Add"], to: [] },
  { from: ["Add"], to: ["Add"] },
  { from: ["Mul", "a", "c"], to: ["MulA", "a", "cA"] },
  { from: ["Mul", "b", "c"], to: ["MulB", "b", "cB"] },
];

function expandFigure(canvas) {
  const LEVEL = 54,
    FIRST = 0.5 * BEAT_MS,
    EACH = 1.5 * BEAT_MS;

  figure(canvas, { height: () => TITLE + 2 * LEVEL + CELL + 2, play: FIRST + MOVES.length * EACH - 0.5 * BEAT_MS }, (g, { W, t }) => {
    const narrow = W < 480,
      pitch = narrow ? 42 : 58,
      boxW = narrow ? 36 : 44,
      between = narrow ? 30 : 84;
    const beforeX = (W - 5 * pitch - 2 * boxW - between) / 2,
      afterX = beforeX + 2 * pitch + boxW + between;
    const m = Math.min(MOVES.length - 1, Math.floor((t - FIRST) / EACH));
    const active = MOVES[m];

    const tree = (nodes, x, lit, shown) => {
      const place = ({ at: [column, level] }) => [x + column * pitch + boxW / 2, TITLE + level * LEVEL];
      for (const node of Object.values(nodes)) {
        if (!node.parent) continue;
        const [nodeX, top] = place(node),
          [parentX, parentTop] = place(nodes[node.parent]);
        g.line([[nodeX, top], [parentX + (Math.sign(nodeX - parentX) * boxW) / 4, parentTop + CELL]]);
      }
      for (const [name, node] of Object.entries(nodes)) {
        const [nodeX, top] = place(node),
          alpha = shown(name);
        g.box(nodeX - boxW / 2, top, boxW, CELL, { text: alpha ? node.text : "", type: "code", alpha, tone: "focus", shade: lit?.includes(name) ? 1 : 0 });
      }
    };
    g.code("self", beforeX, 9);
    g.code("self.expand()", afterX, 9);
    tree(BEFORE, beforeX, active?.from, () => 1);
    tree(AFTER, afterX, active?.to, (name) => appear(t, FIRST + MOVES.findIndex(({ to }) => to.includes(name)) * EACH + 0.4 * BEAT_MS));
  });
}

mount({ hero, expand: expandFigure });
