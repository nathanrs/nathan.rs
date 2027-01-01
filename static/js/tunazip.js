// The text is the opening of enwik8's first article, and the B200 did diverge at its second token.
// The wrong tokens and the bits are made up.

import { appear, BEAT_MS, CELL, clamp, ease, figure, hash, lerp, mount, paragraph, proseType, seg, snap, textHeight, TITLE } from "./textbook.js";

const TOKENS =
  "Anarchism originated as a term of abuse first used against early working class radicals including the Diggers of the English Revolution and the sans-culottes of the French Revolution. Whilst the term is still used in a pejorative way to describe any act that used violent means to destroy the organization of society, it has also been taken up as a positive label by self-defined anarchists.".split(
    " ",
  );
const WRONG =
  "Anarchism government }} | cite 19 thumb river crew &ndash; [[Der century under redirect [[London| was footage '' /h3 village population map &lt administered| }} was census [[Wikipedia {{Main /h3 1998 '' known cite of ] government map {{ township com its park 1998 &ndash; &amp; }} century ''' thumb|right| it [[Image: {{ was http 1998 &amp; '' 19 | [[1977]] thumb {{ {{Infobox|nm disambiguat".split(
    " ",
  );
const FIRST_SENTENCE = TOKENS.findIndex((word) => word.endsWith(".")) + 1;

function hero(canvas) {
  const GAP = 44,
    BETWEEN = 18,
    FILE_H = 22,
    DROP = 20,
    BIT = 3;
  const ENCODED = 4.5 * BEAT_MS,
    DECODES = ENCODED + 0.7 * BEAT_MS,
    DECODED = DECODES + 7 * BEAT_MS;
  const narrow = (W) => W < 600,
    column = (W) => (narrow(W) ? W : (W - GAP) / 2),
    count = (W) => (narrow(W) ? FIRST_SENTENCE : TOKENS.length);
  const heightOf = (words, W, w) => textHeight(words.slice(0, count(W)), w, proseType(W)),
    fileY = (W) => TITLE + heightOf(TOKENS, W, W) + DROP,
    outputsY = (W) => fileY(W) + FILE_H + DROP,
    outputH = (W) => TITLE + Math.max(heightOf(TOKENS, W, column(W)), heightOf(WRONG, W, column(W)));

  figure(canvas, { height: (W) => outputsY(W) + outputH(W) * (narrow(W) ? 2 : 1) + (narrow(W) ? BETWEEN : 0), play: DECODED }, (g, { W, t }) => {
    const n = count(W),
      bits = Math.floor((W - 1) / BIT),
      top = fileY(W);
    const encoded = seg(t, 0.5 * BEAT_MS, ENCODED) * n,
      decoded = seg(t, DECODES, DECODED) * n;
    const fresh = (i, at) => (at < n ? Math.max(0, 1 - Math.abs(at - i - 0.5) / 1.5) : 0);

    g.title("H100 encodes", 0, 9);
    paragraph(g, TOKENS.slice(0, n), 0, TITLE, W, proseType(W), (i) => ({ text: TOKENS[i], fresh: encoded && fresh(i, encoded) }));

    const arrows = [W / 2, ...(narrow(W) ? [W / 2] : [0, 1].map((m) => m * (column(W) + GAP) + column(W) / 2))];
    g.arrow([arrows[0], top - DROP], [arrows[0], top]);
    for (const x of arrows.slice(1)) g.arrow([x, top + FILE_H], [x, top + FILE_H + DROP]);
    g.note("compressed file", W / 2 + 10, top - DROP / 2);
    g.box(0, top, W - 1, FILE_H);
    if (decoded > 0 && decoded < n) {
      const [from, to] = [Math.max(0, decoded - 1), decoded].map((at) => (at / n) * (W - 1));
      g.shaded(from, top, to - from, FILE_H);
    }
    for (let b = 1; b < (encoded / n) * bits; b++) if (hash(b) < 0.5) g.line([[snap(b * BIT), top + 4], [snap(b * BIT), top + FILE_H - 3]]);

    [
      { name: "B200 decodes, float", words: WRONG },
      { name: "B200 decodes, exact", words: TOKENS },
    ].forEach(({ name, words }, m) => {
      const x = narrow(W) ? 0 : m * (column(W) + GAP),
        y = outputsY(W) + (narrow(W) ? m * (outputH(W) + BETWEEN) : 0);
      g.title(name, x, y + 9);
      paragraph(g, words.slice(0, n), x + 2, y + TITLE, column(W), proseType(W), (i) => (i < Math.floor(decoded) ? { text: words[i], wrong: words[i] !== TOKENS[i], fresh: fresh(i, decoded) } : {}));
    });
  });
}

function arithTrace(text, alphabet) {
  const counts = Object.fromEntries(alphabet.map((a) => [a, 1]));
  let lo = 0,
    hi = 1;
  const steps = [];
  for (const ch of text) {
    const total = alphabet.reduce((s, a) => s + counts[a], 0);
    const probs = alphabet.map((a) => counts[a] / total);
    let cum = 0;
    const splits = alphabet.map((a, i) => {
      const s = { sym: a, p: probs[i], lo: lo + (hi - lo) * cum, hi: lo + (hi - lo) * (cum + probs[i]) };
      cum += probs[i];
      return s;
    });
    const k = alphabet.indexOf(ch);
    steps.push({ sym: ch, lo, hi, splits, k, p: probs[k], bits: -Math.log2(probs[k]), nlo: splits[k].lo, nhi: splits[k].hi });
    lo = splits[k].lo;
    hi = splits[k].hi;
    counts[ch]++;
  }
  return { steps, lo, hi };
}

const ALPHA = ["a", "b", "n"];
const MESSAGE = "anna";

function arithFigure(canvas) {
  const { steps, lo, hi } = arithTrace(MESSAGE, ALPHA);
  const EACH = 2.8 * BEAT_MS,
    KEPT = 0.1 * EACH,
    LEAVES = 0.3 * EACH,
    LANDS = 0.65 * EACH,
    CUT = 0.72 * EACH;
  const TOP = 22,
    PITCH = 50,
    END = TOP + steps.length * PITCH;
  const bound = (v) => (v === 0 || v === 1 ? String(v) : v.toFixed(4));

  figure(canvas, { height: () => END + CELL + 2, play: (steps.length - 0.24) * EACH }, (g, { W, t }) => {
    const x0 = W < 400 ? 64 : 76,
      x1 = Math.round(W - (W < 400 ? 112 : 126));
    const kept = (i) => appear(t, i * EACH + KEPT);
    const since = (i, after) => (i ? appear(t, (i - 1) * EACH + after) : 1);

    g.note("letter", 0, 9);
    g.note("cost", W, 9, "right");

    const rows = [...steps, { lo, hi }].map((S, i) => ({ ...S, y: TOP + i * PITCH, cut: S.splits ? since(i, CUT) : 0 }));
    rows.forEach(({ y, cut }, i) => g.box(x0, y, x1 - x0, CELL, { tone: "focus", shade: i && t >= (i - 1) * EACH + LANDS ? 1 - cut : 0 }));

    steps.forEach((S, i) => {
      const { y } = rows[i],
        part = ease(seg(t, i * EACH + LEAVES, i * EACH + LANDS)),
        top = y + PITCH * part;
      const [from, to] = [S.nlo, S.nhi].map((v) => x0 + ((v - S.lo) / (S.hi - S.lo)) * (x1 - x0));
      const [left, right] = [lerp(from, x0, part), lerp(to, x1, part)];
      if (top > y + CELL) for (const [a, b] of [[from, left], [to, right]]) g.line([[snap(a), y + CELL], [snap(b), top]], { dashed: true });
      if (part > 0 && part < 1) g.box(left, top, right - left, CELL, { tone: "focus" });
    });

    rows.forEach(({ y, cut, ...S }, i) => {
      const mid = y + CELL / 2;
      g.faded(since(i, LANDS), () => {
        g.data(bound(S.lo), x0 - 7, mid, "right");
        g.data(bound(S.hi), x1 + 7, mid);
      });
      if (!S.splits) return;
      const pieces = S.splits.map(({ sym, lo, hi }, k) => ({
        w: ((hi - lo) / (S.hi - S.lo)) * (x1 - x0),
        text: sym,
        tone: k === S.k ? "focus" : "plain",
        shade: kept(i),
      }));
      g.symbol(S.sym, 8, mid, "center");
      g.faded(cut, () => g.strip(x0, y, CELL, pieces, { type: "symbol" }));
      g.faded(kept(i), () => g.data(`${S.bits.toFixed(2)} bits`, W, mid, "right"));
    });

    const spent = steps.reduce((sum, { bits }, i) => sum + (kept(i) > 0 ? bits : 0), 0);
    g.line([[W - 54, snap(END - 6)], [W, snap(END - 6)]]);
    g.data(`${spent.toFixed(2)} bits`, W, END + CELL / 2, "right");
  });
}

function oneBitFigure(canvas) {
  const STILL = 1.5 * BEAT_MS,
    SLIDE = 2 * BEAT_MS;
  const ENCODER = 24,
    DECODER = 78,
    OFF = 46;

  figure(canvas, { height: () => DECODER + CELL + 2, play: STILL + SLIDE }, (g, { W, t }) => {
    const x0 = 70,
      x1 = W - 62;
    const boundary = Math.round(lerp(x0, x1, 0.62)),
      moved = Math.round(boundary - OFF * ease(seg(t, STILL, STILL + SLIDE))),
      coded = snap(boundary - 21);

    const row = (name, verb, y, cut) => {
      const wrong = cut < coded,
        mid = y + CELL / 2;
      const pieces = [
        { w: cut - x0, text: "a", tone: wrong ? "plain" : "focus" },
        { w: x1 - cut, text: "n", tone: wrong ? "wrong" : "plain" },
      ];
      g.title(name, 0, mid);
      g.data(verb, x1 + 12, mid);
      g.symbol(wrong ? "n" : "a", W, mid, "right");
      g.strip(x0, y, CELL, pieces, { type: "symbol", openEnded: true });
      g.line([[coded, y + 1], [coded, y + CELL]], { heavy: true, reversed: wrong });
    };
    g.note("coded number", coded, 8, "center");
    g.line([[coded, 17], [coded, ENCODER]], { heavy: true });
    g.line([[coded, ENCODER + CELL], [coded, DECODER]], { heavy: true });
    g.line([[snap(boundary), ENCODER + CELL + 1], [snap(boundary), DECODER]], { dashed: true });
    row("encoder", "codes", ENCODER, boundary);
    row("decoder", "reads", DECODER, moved);
  });
}

function exactSumFigure(canvas) {
  const DOUBLINGS = 12,
    BIT = 0.05 * BEAT_MS,
    DOUBLE = 0.45 * BEAT_MS;
  const SPILLS = BEAT_MS,
    FITS = SPILLS + 48 * BIT + BEAT_MS,
    SUMS = FITS + 32 * BIT + BEAT_MS;
  const product = (start, bits) => (t) => ({ name: "one product", bits: Math.round(seg(t, start, start + bits * BIT) * bits), named: t >= start + bits * BIT });
  const sum = (t) => {
    const doubled = clamp(1 + Math.floor((t - SUMS) / DOUBLE), 1, DOUBLINGS);
    return { name: `sum of ${(2 ** doubled).toLocaleString("en-US")}`, bits: t >= SUMS ? 32 + doubled : 0, named: t >= SUMS };
  };
  const FORMATS = [
    { title: "float32", holds: 24, results: [product(SPILLS, 48)] },
    { title: "16-bit operands, float64 sums", holds: 53, results: [product(FITS, 32), sum] },
  ];
  const WIDEST = 53,
    GAP = 22;
  const narrow = (W) => W < 500,
    rowH = (W) => CELL + (narrow(W) ? 26 : 8),
    panelH = (W, { results }) => TITLE + results.length * rowH(W);

  figure(canvas, { height: (W) => FORMATS.reduce((total, format) => total + panelH(W, format), GAP) + 2, play: SUMS + DOUBLINGS * DOUBLE }, (g, { W, t }) => {
    const x = narrow(W) ? 0 : 104,
      bit = (W - 1 - x) / WIDEST;
    let top = 0;
    for (const { title, holds, results } of FORMATS) {
      const limit = x + holds * bit,
        first = top + TITLE + rowH(W) - CELL;
      g.title(title, 0, top + 9);
      g.note(`holds ${holds} bits`, limit, top + 9, holds < WIDEST ? "center" : "right");
      g.line([[snap(limit), top + 19], [snap(limit), first]], { dashed: true });
      results.forEach((result, r) => {
        const { name, bits, named } = result(t);
        const y = first + r * rowH(W),
          mid = y + CELL / 2;
        g.data(name, 0, narrow(W) ? y - 10 : mid);
        g.box(x, y, holds * bit, CELL);
        if (bits) g.strip(x, y, CELL, Array.from({ length: bits }, (_, i) => ({ w: bit, tone: i < holds ? "focus" : "wrong" })));
        if (named) g.data(`${bits} bits`, narrow(W) ? g.width("sum of 4,096", "data") + 14 : x + bits * bit + 8, narrow(W) ? y - 10 : mid);
      });
      top += panelH(W, { results }) + GAP;
    }
  });
}

mount({ hero, "arith-coding": arithFigure, "one-bit": oneBitFigure, "exact-sum": exactSumFigure });
