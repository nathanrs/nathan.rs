// unbounded-n-gram.json is both models' recorded outputs and times, and match counts from Tiny Shakespeare.

import { appear, BEAT_MS, CELL, clamp, CLOCK_ROW, clocks, ease, figure, lerp, loadJSON, mount, seg, snap, TITLE, width, wrap, written } from "./textbook.js";

const DATA = loadJSON("./unbounded-n-gram.json", import.meta.url);
const LINE = 17;

function race(canvas) {
  const GAP = 40,
    SPEED = 2.5,
    NUMBER_INK = 0.55;
  const rowsIn = (W) => (W < 600 ? 3 : 18);
  const textH = (W) => TITLE + rowsIn(W) * LINE;

  DATA.then(({ left, right, left_time, right_time }) => {
    const RUNS = [
      { name: "Infini-gram", text: left, seconds: left_time },
      { name: "nanoGPT", text: right, seconds: right_time },
    ];
    const longest = (lines) => Math.max(...lines.map((line) => line.length));
    const play = (right_time * 1000) / SPEED;
    figure(canvas, { height: (W) => (W < 600 ? 2 * textH(W) + 18 : textH(W)) + 18 + 2 * CLOCK_ROW, play }, (g, { W, H, t }) => {
      const narrow = W < 600,
        rows = rowsIn(W),
        char = width("M", "code"),
        gutter = Math.round(2 * char) + 12,
        elapsed = (t / play) * right_time;
      const unwrapped = RUNS.reduce((sum, { text }) => sum + gutter + longest(text.split("\n")) * char, GAP),
        column = narrow ? W : (W - GAP) / 2,
        room = !narrow && unwrapped <= W ? Infinity : Math.floor((column - gutter) / char);
      RUNS.forEach(({ name, text, seconds }, r) => {
        const rowsOf = text.split("\n").map((line) => wrap(line, room));
        const lines = rowsOf.flat(),
          numbers = rowsOf.flatMap((parts, i) => parts.map((_, part) => (part ? "" : i + 1)));
        const x = narrow || !r ? 0 : W - gutter - longest(lines) * char,
          y = narrow ? r * (textH(W) + 18) : 0;
        let left = Math.round(Math.min(1, elapsed / seconds) * lines.join("\n").length);
        const typed = lines.map((line) => {
          const shown = clamp(left, 0, line.length);
          left -= line.length + 1;
          return shown;
        });
        const at = Math.max(0, typed.findLastIndex((n) => n > 0));
        const top = clamp(at - rows + Math.min(4, rows - 1), 0, lines.length - rows);

        g.title(name, x, y + 9);
        for (let i = 0; i < rows; i++) {
          const mid = y + TITLE + (i + 0.5) * LINE;
          g.faded(NUMBER_INK, () => g.code(numbers[top + i], x + 2 * char, mid, "right"));
          written(g, lines[top + i], typed[top + i], x + gutter, mid);
        }
      });
      clocks(g, H - 2 * CLOCK_ROW, W, RUNS, elapsed);
    });
  });
}

const TEXT = "AABBCCBC";

function suffixFigure(canvas) {
  const N = TEXT.length,
    ROW = 22,
    CELLS = 18,
    TOP = CELLS + CELL + 22,
    INDEX_W = 22,
    ARRAY_W = 26,
    BETWEEN = 18;
  const CUT = 0.6 * BEAT_MS,
    SORT_AT = (N + 2) * CUT,
    MOVE = 1.8 * BEAT_MS;
  const suffix = (i) => TEXT.slice(i);
  const orders = [[...TEXT].map((_, i) => i)];
  const sorted = [...orders[0]].sort((a, b) => (suffix(a) < suffix(b) ? -1 : 1));
  sorted.forEach((index, rank) => {
    const order = orders.at(-1);
    if (order[rank] === index) return;
    const rest = order.filter((i) => i !== index);
    orders.push([...rest.slice(0, rank), index, ...rest.slice(rank)]);
  });
  const MOVES = orders.length - 1;
  const movedIn = (k) => sorted.find((index, rank) => orders[k - 1][rank] !== index);

  figure(canvas, { height: () => TOP + N * ROW + 2, play: SORT_AT + MOVES * MOVE }, (g, { W, t }) => {
    const pitch = W < 500 ? 13 : 18,
      fixed = INDEX_W + 2 * N * pitch + BETWEEN + ARRAY_W + 2,
      gap = Math.min(170, W - fixed);
    const leftX = Math.round((W - fixed - gap) / 2) + INDEX_W,
      leftEnd = leftX + N * pitch,
      rightX = leftEnd + gap,
      arrayX = rightX + N * pitch + BETWEEN;
    const letters = (i, x, y) => [...suffix(i)].forEach((letter, j) => g.code(letter, x + (j + 0.5) * pitch, y, "center"));

    const k = clamp(1 + Math.floor((t - SORT_AT) / MOVE), 0, MOVES),
      start = SORT_AT + (k - 1) * MOVE,
      part = k ? ease(seg(t, start, start + 0.65 * MOVE)) : 0;
    const moving = k ? movedIn(k) : null,
      moved = { tone: "focus", shade: appear(t, start) - appear(t, start + MOVE - 300) };
    const cut = Math.min(N, Math.floor(t / CUT)) - 1,
      cutting = { tone: "focus", shade: 1 - appear(t, (N + 1) * CUT) };

    g.note("dataset", leftX, 9);
    g.strip(leftX, CELLS, CELL, [...TEXT].map((text, j) => ({ w: pitch, text, type: "code", ...(k ? j >= moving && moved : cut >= 0 && j >= cut && cutting) })));
    for (let j = 0; j < N; j++) g.data(j, leftX + (j + 0.5) * pitch, TOP - 11, "center");
    g.note("sorted", rightX + 2, TOP - 11);
    g.note("suffix array", arrayX + ARRAY_W, TOP - 11, "right");

    const place = (i) => lerp(orders[Math.max(0, k - 1)].indexOf(i), orders[k].indexOf(i), part),
      mid = (row) => TOP + (row + 0.5) * ROW + 1;
    for (const i of [...orders[0]].sort((a, b) => (a === moving) - (b === moving))) {
      const from = mid(i),
        to = mid(place(i)),
        ownX = leftX + i * pitch,
        ownW = (N - i) * pitch;
      g.data(i, leftX - 10, from, "right");
      if (i === moving) g.faded(moved.shade, () => g.box(rightX - 2, to - 9, ownW + 4, 18, { tone: "focus" }));
      if (t < (i + 1) * CUT) for (const x of [ownX, rightX]) g.blank(x + 3, x === ownX ? from : to, ownW - 6);
      g.faded(appear(t, (i + 1) * CUT), () => {
        g.line([[leftEnd + 6, from], [rightX - 6, to]]);
        letters(i, ownX, from);
        letters(i, rightX, to);
      });
      g.box(arrayX, to - ROW / 2, ARRAY_W, ROW, { text: i, alpha: appear(t, (i + 1) * CUT), ...(i === moving && moved) });
    }
  });
}

const SORTED = [...TEXT].map((_, i) => i).sort((a, b) => (TEXT.slice(a) < TEXT.slice(b) ? -1 : 1));

function searchFigure(canvas) {
  const QUERY = "CCB",
    ROW = 22,
    ARRAY_W = 26,
    FIRST = 0.6 * BEAT_MS,
    EACH = 1.8 * BEAT_MS,
    NARROW_AT = 1.1 * BEAT_MS;
  const probes = [];
  let left = 0,
    right = SORTED.length - 1;
  while (left <= right) {
    const mid = (left + right) >> 1,
      suffix = TEXT.slice(SORTED[mid]);
    const found = suffix.startsWith(QUERY);
    probes.push({ left, right, mid, sign: found ? "=" : QUERY < suffix ? "<" : ">", against: found ? QUERY : suffix });
    if (found) break;
    if (QUERY < suffix) right = mid - 1;
    else left = mid + 1;
  }

  figure(canvas, { height: () => TITLE + SORTED.length * ROW + 2, play: FIRST + probes.length * EACH - 0.5 * BEAT_MS }, (g, { W, t }) => {
    const narrow = W < 500,
      pitch = narrow ? 13 : 18,
      queryW = QUERY.length * pitch + 6,
      reach = narrow ? 52 : 96,
      aside = narrow ? 8 : 26,
      compareW = width("CCB > CCB", "code");
    const queryX = (W - (queryW + reach + ARRAY_W + 10 + TEXT.length * pitch + aside + compareW)) / 2,
      arrayX = queryX + queryW + reach,
      suffixX = arrayX + ARRAY_W + 10,
      compareX = suffixX + TEXT.length * pitch + aside,
      queryMid = TITLE + (SORTED.length * ROW) / 2;
    const mid = (rank) => TITLE + (rank + 0.5) * ROW;
    const p = clamp(Math.floor((t - FIRST) / EACH), -1, probes.length - 1),
      since = t - FIRST - p * EACH;
    const next = probes[p + 1];

    g.note("query", queryX, 9);
    g.note("suffix array", arrayX + ARRAY_W, 9, "right");
    g.note("suffixes", suffixX + 2, 9);
    g.note("compare", compareX, 9);
    SORTED.forEach((index, rank) => {
      const inside = (probe) => (probe && rank >= probe.left && rank <= probe.right ? 1 : 0);
      const before = inside(probes[Math.max(0, p)]),
        after = next ? inside(next) : rank === probes.at(-1).mid ? 1 : 0;
      const shade = p < 0 ? 1 : lerp(before, after, appear(since, NARROW_AT));
      g.faded(shade, () => g.shaded(arrayX + ARRAY_W, mid(rank) - ROW / 2, 10 + TEXT.length * pitch, ROW));
      g.box(arrayX, mid(rank) - ROW / 2, ARRAY_W, ROW, { text: index, tone: "focus", shade });
      [...TEXT.slice(index)].forEach((letter, j) => g.code(letter, suffixX + (j + 0.5) * pitch, mid(rank), "center"));
    });
    g.strip(queryX, queryMid - CELL / 2, CELL, [...QUERY].map((text) => ({ w: queryW / QUERY.length, text, type: "code" })));
    probes.forEach((probe, i) => {
      if (i > p) return;
      if (i === p) g.faded(appear(since, 0), () => g.vector([queryX + queryW + 4, queryMid], [arrayX - 4, mid(probe.mid)], { heavy: true }));
      g.faded(appear(t, FIRST + i * EACH + 0.5 * BEAT_MS), () => g.code(`${QUERY} ${probe.sign} ${probe.against}`, compareX, mid(probe.mid)));
    });
  });
}

function backoffFigure(canvas) {
  const PROMPT = "BABBC",
    ROW = 22,
    APART = 44,
    LETTER = 10,
    FIRST = 0.5 * BEAT_MS,
    FOUND = 0.5 * BEAT_MS,
    COPIED = 1.1 * BEAT_MS;
  const attempts = [];
  let context = PROMPT,
    clock = FIRST;
  while (context.length < TEXT.length) {
    for (let from = 0; ; from++) {
      const query = context.slice(from),
        places = [...TEXT].map((_, i) => i).filter((i) => TEXT.startsWith(query, i));
      const letter = TEXT[places[0] + query.length];
      attempts.push({ from, query, matches: places.length, place: places[0], letter, start: clock });
      clock += places.length ? 2 * BEAT_MS : 1.2 * BEAT_MS;
      if (!places.length) continue;
      context += letter;
      break;
    }
  }
  const STRIPS = TITLE + 2 * CELL + APART + 2,
    TABLE = TITLE + attempts.length * ROW;
  const narrow = (W) => W < 480;

  figure(canvas, { height: (W) => (narrow(W) ? STRIPS + 22 + TABLE : TABLE), play: clock - 0.6 * BEAT_MS }, (g, { W, t }) => {
    const queryW = TEXT.length * LETTER,
      tableW = queryW + 150,
      between = narrow(W) ? 0 : 50;
    const cell = narrow(W) ? 32 : 28,
      stripW = TEXT.length * cell;
    const x = narrow(W) ? (W - stripW) / 2 : (W - stripW - between - tableW) / 2,
      tableX = narrow(W) ? (W - tableW) / 2 : x + stripW + between,
      top = narrow(W) ? 0 : (TABLE - STRIPS) / 2,
      tableY = narrow(W) ? STRIPS + 22 : 0,
      contextY = top + TITLE + CELL + APART;
    const a = attempts.findLastIndex(({ start }) => t >= start),
      now = attempts[a];
    const found = now?.matches ? appear(t, now.start + FOUND) : 0;
    const end = now ? now.from + now.query.length : 0;

    g.title("dataset", x, top + 9);
    g.strip(x, top + TITLE, CELL, [...TEXT].map((text, i) => ({ w: cell, text, type: "code", tone: "focus", shade: now && i >= now.place && i < now.place + now.query.length ? found : 0 })));
    g.title("context", x, contextY - 13);
    const written = PROMPT + attempts.map(({ letter }) => letter ?? "").join("");
    const copies = attempts.filter(({ letter }) => letter);
    g.strip(x, contextY, CELL, [...written].map((text, i) => {
      const copy = copies[i - PROMPT.length];
      const shown = copy ? appear(t, copy.start + COPIED) : 1;
      return { w: cell, text: shown ? text : "", alpha: shown, type: "code", tone: "focus", shade: now && i >= now.from && i < end ? 1 : 0 };
    }));
    if (now?.letter) {
      const nextX = x + (now.place + now.query.length + 0.5) * cell;
      g.faded(appear(t, now.start + COPIED - 0.2 * BEAT_MS), () => g.vector([nextX, top + TITLE + CELL + 3], [x + (end + 0.5) * cell, contextY - 3], { heavy: true }));
    }

    const matchX = tableX + queryW + 36,
      nextLetterX = tableX + tableW - 26;
    g.note("query", tableX, tableY + 9);
    g.note("matches", matchX, tableY + 9, "center");
    g.note("next", nextLetterX, tableY + 9, "center");
    attempts.forEach(({ from, query, matches, letter, start }, i) => {
      const mid = tableY + TITLE + (i + 0.5) * ROW;
      const put = (at, blankX, w, draw) => {
        const shown = appear(t, at);
        g.faded(1 - shown, () => g.blank(blankX, mid, w));
        g.faded(shown, draw);
      };
      put(start, tableX, 6 * LETTER, () => [...query].forEach((char, j) => g.code(char, tableX + (from + j + 0.5) * LETTER, mid, "center")));
      put(start + FOUND, matchX - 7, 14, () => g.data(matches, matchX, mid, "center"));
      put(letter ? start + COPIED : start + FOUND, nextLetterX - 7, 14, () => g.code(letter ?? "–", nextLetterX, mid, "center"));
    });
  });
}

function interpFigure(canvas) {
  const TOP = 46,
    PITCH = 34,
    SCAN = 0.13 * BEAT_MS,
    COUNT = 0.7 * BEAT_MS,
    ADD = 1.5 * BEAT_MS,
    REST = 2.6 * BEAT_MS;

  DATA.then(({ interp: { context, scan, levels, weights } }) => {
    const letters = Object.keys(levels.at(-1).counts);
    let clock = 0;
    const plan = levels.map((level, i) => {
      const from = i ? levels[i - 1].start : 0,
        begin = clock,
        found = begin + (level.start - from) * SCAN;
      clock = found + REST;
      return { ...level, from, begin, found, weight: weights[i] };
    });

    figure(canvas, { height: () => TOP + plan.length * PITCH + 2 * CELL + 14, play: plan.at(-1).found + ADD }, (g, { W, t }) => {
      const narrow = W < 500,
        char = width("M", "code"),
        cell = narrow ? 31 : 52,
        weightW = narrow ? 41 : 62;
      const textW = context.length * char;
      const cellsX = W - weightW - letters.length * cell - 1,
        matchX = (textW + 8 + cellsX) / 2;
      const active = plan.findLastIndex(({ begin }) => t >= begin);

      g.note("context", 4, 9);
      if (!narrow) g.note("matches", matchX, 9, "center");
      g.note(narrow ? "next letter" : "next letter in the text", cellsX + (letters.length * cell) / 2, 9, "center");
      g.note("weight", W, 9, "right");
      letters.forEach((letter, j) => g.symbol(letter, cellsX + (j + 0.5) * cell, TOP - 13, "center"));

      const sums = letters.map(() => 0);
      plan.forEach(({ start, from, begin, found, counts, weight }, i) => {
        const y = TOP + i * PITCH,
          mid = y + CELL / 2;
        const at = Math.min(start, from + Math.floor((t - begin) / SCAN));
        const tone = { tone: "focus", shade: i === active ? 1 : 0 };
        if (t >= begin) g.box(at * char, y + 3, (context.length - at) * char + 8, CELL - 6, tone);
        g.code(t < begin ? context : context.slice(at), textW + 4, mid, "right");
        if (!narrow && t >= begin) g.data(scan[at].m, matchX, mid, "center");
        g.strip(cellsX, y, CELL, letters.map((letter) => ({ w: cell, text: t < found + COUNT ? "" : (counts[letter] ?? 0), alpha: appear(t, found + COUNT), ...tone })));
        g.data(`× ${weight}`, W, mid, "right");
        if (t >= found + ADD) letters.forEach((letter, j) => (sums[j] += weight * (counts[letter] ?? 0)));
      });

      const sumY = TOP + plan.length * PITCH + 4,
        total = sums.reduce((a, b) => a + b, 0);
      g.line([[cellsX, snap(sumY - 7)], [W, snap(sumY - 7)]]);
      g.data("sum", cellsX - 12, sumY + CELL / 2, "right");
      g.strip(cellsX, sumY, CELL, sums.map((sum) => ({ w: cell, text: total ? Number(sum.toFixed(2)) : "" })));
      g.data("percent", cellsX - 12, sumY + 1.5 * CELL + 6, "right");
      g.strip(cellsX, sumY + CELL + 6, CELL, sums.map((sum) => ({ w: cell, text: total ? Number(((100 * sum) / total).toFixed(1)) : "" })));
    });
  });
}

mount({ hero: race, suffix: suffixFigure, search: searchFigure, backoff: backoffFigure, interp: interpFigure });
