const REDUCED_MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
export const ease = (t) => (t = clamp(t, 0, 1)) * t * (3 - 2 * t);

const FACE = "Palatino, Georgia, serif";
const TYPE = {
  title: `15px ${FACE}`,
  data: `13.5px ${FACE}`,
  note: `italic 13.5px ${FACE}`,
  symbol: `italic 15.5px ${FACE}`,
  code: "12.5px Typewriter, ui-monospace, monospace",
  codeSmall: "11px Typewriter, ui-monospace, monospace",
};
await document.fonts.load(TYPE.code).catch(() => {});

const theme = getComputedStyle(document.documentElement);
const INK = theme.getPropertyValue("--body-font-color");
const PAPER = theme.getPropertyValue("--body-background");
const SHADE = 0.15;
const SOLID = ["wrong", "masked"];
const DASH = [3, 3];

export const TITLE = 28;
export const CELL = 26;
const BAR = 14;
export const KEY = 38;

export const BEAT_MS = 1000;
const APPEAR_MS = 300;
const HOLD_MS = 1000;
const FADE_MS = 500;

export const snap = (v) => Math.floor(v) + 0.5;
export const num = (v) => String(v).replace("-", "−");
export const appear = (t, at) => ease(seg(t, at, at + APPEAR_MS));

const ruler = document.createElement("canvas").getContext("2d");
export function width(text, type) {
  ruler.font = TYPE[type];
  return ruler.measureText(text).width;
}

export function flow(words, room, type) {
  const space = width(" ", type),
    lines = [[]];
  let x = 0;
  words.forEach((word, i) => {
    const w = width(word.trimStart(), type),
      breaks = word.lastIndexOf("\n") + 1;
    if (breaks) {
      for (let n = 0; n < breaks; n++) lines.push([]);
      x = (word.search(/\S/) - breaks) * space;
    } else if (x && x + w > room) {
      lines.push([]);
      x = 0;
    }
    lines.at(-1).push({ i, x, w });
    x += w + space;
  });
  return lines;
}

function label(ctx, text, x, y, color, font, align = "left") {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
}

function pen(ctx, W, H) {
  const write = (type) => (text, x, y, align) => label(ctx, text, x, y, INK, TYPE[type], align);

  const g = {
    title: write("title"),
    data: write("data"),
    note: write("note"),
    symbol: write("symbol"),
    code: write("code"),
    codeSmall: write("codeSmall"),

    width,

    faded(alpha, draw) {
      if (alpha <= 0) return;
      const before = ctx.globalAlpha;
      ctx.globalAlpha = before * alpha;
      draw();
      ctx.globalAlpha = before;
    },

    line(points, { dashed, heavy, reversed } = {}) {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.strokeStyle = reversed ? PAPER : INK;
      ctx.lineWidth = heavy ? 2 : 1;
      ctx.setLineDash(dashed ? DASH : []);
      ctx.stroke();
      ctx.setLineDash([]);
    },

    arrow(...points) {
      const path = points.map((p) => p.map(snap));
      const inset = ([x, y], [toX, toY], by) => {
        const share = by / Math.hypot(toX - x, toY - y);
        return [x + (toX - x) * share, y + (toY - y) * share];
      };
      const before = path.at(-2),
        tip = inset(path.at(-1), before, 3);
      path[path.length - 1] = tip;
      path[0] = inset(path[0], path[1], 4);
      g.line(path);
      g.head(before, tip);
    },

    head([fromX, fromY], tip, style) {
      const a = Math.atan2(tip[1] - fromY, tip[0] - fromX);
      const barb = (b) => [tip[0] - 7 * Math.cos(a + b), tip[1] - 7 * Math.sin(a + b)];
      g.line([barb(0.45), tip, barb(-0.45)], style);
    },

    vector(from, to, style) {
      g.line([from, to], style);
      g.head(from, to, { heavy: style?.heavy });
    },

    dot(x, y, r = 1.7) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fill();
    },

    circle(x, y, r = 2.5, tone = "plain") {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      ctx.fillStyle = PAPER;
      ctx.fill();
      if (tone === "focus") g.faded(SHADE, () => ((ctx.fillStyle = INK), ctx.fill()));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.stroke();
    },

    value(x, y, value, room) {
      const r = room * Math.sqrt(Math.min(1, Math.abs(value)));
      if (r > 0.3) g[value > 0 ? "dot" : "circle"](x, y, value > 0 ? r : Math.max(0.5, r - 0.5));
    },

    area(points) {
      ctx.beginPath();
      points.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.fillStyle = INK;
      g.faded(SHADE, () => ctx.fill());
    },

    shaded(x, y, w, h) {
      g.area([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
    },

    blank(x, y, w) {
      g.line([[x, snap(y + 5)], [x + w, snap(y + 5)]]);
    },

    strip(x, y, h, cells, { type = "data", openEnded } = {}) {
      const top = snap(y),
        bottom = snap(y + h);
      const edges = [x];
      for (const cell of cells) edges.push(edges.at(-1) + cell.w);
      const at = edges.map(snap);

      cells.forEach(({ text, type: own = type, tone = "plain", shade = 1, alpha = 1 }, i) => {
        const fill = (color) => {
          ctx.fillStyle = color;
          ctx.fillRect(at[i], top, at[i + 1] - at[i], bottom - top);
        };
        const write = (color) => text !== undefined && label(ctx, text, (at[i] + at[i + 1]) / 2, (top + bottom) / 2 + 0.5, color, TYPE[own], "center");
        fill(PAPER);
        g.faded(alpha, () => {
          if (tone === "focus") g.faded(SHADE * shade, () => fill(INK));
          write(INK);
          if (!SOLID.includes(tone)) return;
          g.faded(shade, () => {
            fill(INK);
            write(PAPER);
          });
        });
      });
      const blackness = ({ tone, shade = 1, alpha = 1 }) => (SOLID.includes(tone) ? shade * alpha : 0);
      for (let i = 1; i < cells.length; i++) {
        const divider = [[at[i], top], [at[i], bottom]];
        g.line(divider);
        g.faded(Math.min(blackness(cells[i - 1]), blackness(cells[i])), () => g.line(divider, { reversed: true }));
      }
      const end = at.at(-1);
      if (openEnded) for (const edge of [top, bottom]) g.line([[at[0], edge], [end, edge]]);
      else g.line([[at[0], top], [end, top], [end, bottom], [at[0], bottom], [at[0], top - 0.5]]);
    },

    box(x, y, w, h, cell) {
      g.strip(x, y, h, [{ w, ...cell }]);
    },

    bar(x, mid, w, cell) {
      g.box(x, mid - BAR / 2, Math.max(1, w), BAR, cell);
    },

    key(items) {
      const swatch = 13,
        y = H - 10;
      const widths = items.map(([, text]) => swatch + 7 + g.width(text, "note")),
        room = W - 2 - widths.reduce((a, b) => a + b),
        space = Math.min(22, room / (items.length - 1));
      let x = (room + 2 - space * (items.length - 1)) / 2;
      items.forEach(([tone, text], i) => {
        if (tone === "dot" || tone === "circle") g[tone](x + swatch / 2 + 2, y, 3);
        else g.box(x, y - 5, swatch, 9, { tone });
        g.note(text, x + swatch + 7, y);
        x += widths[i] + space;
      });
    },
  };
  return g;
}

export const CLOCK_ROW = 22;
export function clocks(g, y, W, runs, elapsed) {
  const total = ({ seconds, reading = seconds }) => `${reading} s`;
  const x = Math.max(...runs.map(({ name }) => g.width(name, "data"))) + 14,
    longest = Math.max(...runs.map(({ seconds }) => seconds)),
    readings = runs.flatMap((run) => [total(run), `${run.seconds.toFixed(1)} s`]),
    full = W - x - 8 - Math.max(...readings.map((reading) => g.width(reading, "data")));
  runs.forEach((run, i) => {
    const { name, seconds } = run;
    const mid = y + (i + 0.5) * CLOCK_ROW,
      now = Math.min(elapsed, seconds),
      w = (now / longest) * full;
    g.data(name, 0, mid);
    g.bar(x, mid, w, { tone: "focus" });
    g.data(now === seconds ? total(run) : `${now.toFixed(1)} s`, x + w + 8, mid);
  });
}

export const proseType = (W) => (W < 560 ? { type: "codeSmall", line: 14 } : { type: "code", line: 18 });
export const textHeight = (words, w, { type, line }) => flow(words, w, type).length * line;

export function paragraph(g, words, x, y, w, { type, line }, word) {
  flow(words, w, type).forEach((places, r) => {
    const mid = y + (r + 0.5) * line;
    for (const { i, x: dx, w: room } of places) {
      const { text, fresh = 0, wrong } = word(i);
      if (!text) {
        g.blank(x + dx, mid, room);
        continue;
      }
      const [left, top, h] = [x + dx - 2, mid - line / 2 + 1, line - 2];
      if (wrong) {
        g.box(left, top, room + 4, h, { text, type, tone: "wrong" });
        continue;
      }
      if (fresh > 0) g.faded(fresh, () => g.shaded(left, top, room + 4, h));
      g[type](text, x + dx, mid);
    }
  });
}

export function written(g, text, shown, x, y) {
  const char = width("M", "code");
  g.code(text.slice(0, shown), x, y);
  let from = 0;
  for (const word of text.split(" ")) {
    const start = Math.max(from, shown),
      end = from + word.length;
    if (end > start) g.blank(x + start * char, y, (end - start) * char);
    from = end + 1;
  }
}

export function figure(canvas, { height, play, paused }, draw) {
  const ctx = canvas.getContext("2d");
  let W,
    H,
    seen = false,
    clock = 0,
    last = 0;

  function resize() {
    const scale = Math.min(devicePixelRatio, 2);
    W = canvas.clientWidth;
    H = height(W);
    canvas.style.height = `${H}px`;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    ctx.scale(scale, scale);
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => (seen ||= entries.some((entry) => entry.isIntersecting))).observe(canvas);
  resize();

  requestAnimationFrame(function frame(now) {
    const dt = seen ? Math.min(100, now - last) : 0;
    last = now;
    if (!paused?.()) clock += dt;

    let t = play;
    if (play && !REDUCED_MOTION) {
      const cycle = play + HOLD_MS + FADE_MS,
        since = clock % cycle;
      canvas.style.opacity = Math.min(clock < cycle ? 1 : seg(since, 0, FADE_MS), seg(cycle - since, 0, FADE_MS));
      t = Math.min(play, since);
    }
    ctx.clearRect(0, 0, W, H);
    draw(pen(ctx, W, H), { W, H, t, dt });
    requestAnimationFrame(frame);
  });
}

export function hash(n) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

export function wrap(text, n) {
  return text.split("\n").flatMap((para) => {
    const indent = para.match(/^ */)[0].slice(0, Math.floor(n / 3)),
      out = [];
    let line = para.length <= n ? para : "";
    for (const w of line ? [] : para.trim().split(" ")) {
      const longer = line ? line + " " + w : indent + w;
      if (line && longer.length > n) {
        out.push(line);
        line = indent + w;
      } else line = longer;
    }
    return [...out, line];
  });
}

export function loadJSON(name, base) {
  return fetch(new URL(name, base)).then((r) => r.json());
}

export function mount(anims) {
  for (const canvas of document.querySelectorAll("[data-anim]")) anims[canvas.dataset.anim](canvas);
}
