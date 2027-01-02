# nathan.rs

Source for [nathan.rs](https://nathan.rs), a personal writing site built with [Hugo](https://gohugo.io/).

The site started from a heavily modified version of [hugo-book](https://github.com/alex-shpak/hugo-book), but most of the documentation-theme structure has been removed or reshaped for a blog-style reading experience.

## Development

Requires Hugo `0.158.0` or later (`brew install hugo`). The GitHub Actions workflow pins Hugo `0.173.2`.

Run the local dev server:

```sh
make run
```

Equivalent command:

```sh
hugo server -D --noHTTPCache
```

Build the production site locally:

```sh
hugo --minify
```

The generated site is written to `public/`, which is intentionally ignored by git.

## Project structure

- `content/posts/` — blog posts.
- `layouts/` — Hugo templates and render hooks.
- `layouts/index.html` — homepage / writing index.
- `layouts/_default/single.html` — blog post layout.
- `layouts/partials/docs/top-nav.html` — top navigation.
- `assets/` — CSS and JS processed by Hugo Pipes.
- `static/` — files copied directly into the built site.

## Writing posts

Posts live in `content/posts/`. The default archetype is `archetypes/posts.md`.

Common frontmatter fields include:

```yaml
title: "Post title"
date: 2026-01-01
tags: ["Language Models"]
hero: "/js/example.js"
heroHeight: 106px
heroPhoneHeight: 180px
```

## Headers

`hero` names a script in `static/js/`. The post layout puts a canvas called `hero` under the title and loads the script, which draws the header and any figures in the post. `heroHeight` and `heroPhoneHeight` reserve the header's height, as described under "Making one".

A post with figures and no header names its script with `script` instead.

## Figures

Post figures look like the diagrams in an old computer science textbook. They are drawn with `static/js/textbook.js`. Every post uses it.

### What is drawn

**One ink, no color.** Everything is the color of the page's text.

**Three tones.** A figure asks for a tone by name.

| Tone | Looks like | Means |
| --- | --- | --- |
| `plain` | white | an ordinary value or step |
| `focus` | gray | the part in play: kept, picked, already added, yours |
| `wrong` | black, white text | where it goes wrong: inexact, diverged, a float step |
| `masked` | black, white text | a token still hidden behind a mask |

If nothing is wrong or masked, nothing is black.

**Lines.** A solid line is real. A dashed line is a reference: where something was or should be. An arrow means "becomes". A heavy line is a reading taken on a scale. Two series in one plot get a solid and a dashed line, or a dot and a circle, with the name written at the end.

**Type.** Names are roman, values are smaller roman, notes are small italic, and symbols are italic as in the text. Text a model reads or writes is in the typewriter face of the code blocks. Line numbers are the only gray text.

**Form.** Draw the thing itself: text is lines of words, an array is a row of cells, a pipeline is boxes and arrows, an amount is a bar. No panels, rounded corners, wavy lines or decoration.

**Headers.** The header is the first thing a reader sees, so it has to be worth watching. It shows the post's main idea at full size: a whole paragraph being written, a whole matrix filling in, every file in the benchmark. A strip of eight cells belongs further down.

**Headers on a phone.** A header is at most 240 px tall on a phone, so the post starts on the first screen. Stacking two desktop panels doubles the height. Show less in each: three lines of text instead of eleven, three workers instead of four, the first two sentences. Keep panels side by side when they fit.

**Width and balance.** A header spans its canvas from edge to edge, which makes it wider than the text. Parts that sit side by side get the same width and the same height.

### Words

**Show, don't tell.** Words name things: a machine, a column, a unit. Delete any that say what the drawing already shows, such as a step counter, "identical", or "row split in four".

**Words don't change.** The exception is when the words are the subject, such as text a model is generating or a sum being added up. To show several cases, draw them side by side.

**A label touches what it names.** It sits on the same left edge, or right beside it. Nothing floats above the figure.

### Motion

**Almost every figure moves.** Find the thing that happens in steps and show it happening. Only a plain bar chart, with no process behind it, is drawn finished.

**The first frame is a whole figure.** Every box, arrow and label is there from the start, and the figure fills its full height. Later steps are empty boxes: a split, a value or a verdict shows up when its step is reached. Motion shades a part, moves a part, or writes a value into an empty box. A word not written yet is a blank: a rule as wide as the word. `written()` draws a line of text that way, and `paragraph()` a block of it.

**One thing at a time, left to right.** Marks fade in over 300 ms, about one a second.

**Show the work.** A computation runs one operation at a time, and its result updates at each one. A sum is one box whose value changes as each number is wired into it. A box that sits empty until the end hides the part worth watching.

**The last frame is the printed figure.** It holds for a second, fades to the page, and starts again. `figure()` does this. End `play` when the last mark has landed: nothing sits still for more than two seconds at the end.

### Making one

`figure()` takes a height, a playing time in ms, and a function that draws one frame. The function gets a pen and the time `t`. Leave out `play` for a still figure.

```js
import { appear, BEAT_MS, CELL, figure, mount, TITLE } from "./textbook.js";

function doubling(canvas) {
  const DROP = 24;
  figure(canvas, { height: () => TITLE + 2 * CELL + DROP + 2, play: 4 * BEAT_MS }, (g, { t }) => {
    g.title("doubled", 0, 9);
    [1, 2, 3].forEach((v, i) => {
      const x = i * 60;
      g.box(x, TITLE, 50, CELL, { text: v });
      g.arrow([x + 25, TITLE + CELL], [x + 25, TITLE + CELL + DROP]);
      g.box(x, TITLE + CELL + DROP, 50, CELL, { text: 2 * v, tone: "focus", alpha: appear(t, (i + 1) * BEAT_MS) });
    });
  });
}

mount({ doubling });
```

| Pen | Draws |
| --- | --- |
| `title`, `data`, `note`, `symbol`, `code`, `codeSmall` | text in one of the styles |
| `box`, `strip`, `bar` | one cell, a row of cells, an amount |
| `arrow`, `line` | connections; an arrow goes edge to edge and can turn corners |
| `dot`, `circle`, `value`, `vector` | points, numbers as sized dots, and exact arrows in a plot |
| `area`, `shaded` | a gray region, a gray rectangle |
| `blank` | the place of a word not written yet |
| `key` | what each tone or mark means, along the bottom |

`flow(words, room, type)` wraps words into lines and returns where each one goes. `clocks()` draws one time bar per run on a shared scale.

A cell is `{ text, tone, shade, alpha }`. `shade` fades in the tone. `alpha` fades in everything inside the outline.

The post reserves the figure's height, so the page doesn't move when the script loads. `--phone-height` is the height on a screen 390 px wide. Leave it out when the two are equal.

```html
<canvas data-anim="doubling" style="--height: 106px; --phone-height: 180px" …></canvas>
```

`mount()` matches each canvas's `data-anim` to a function. The header's is `hero`.

### On a phone

A figure that gets cramped stacks its parts, usually below 560 px. Nothing is drawn smaller to fit, and no text goes under 11 px. Captions and text can't say "on the left", since the same part is on top on a phone.

## Markdown features

- Code blocks use Hugo/Chroma highlighting in one ink: bold keywords, italic comments.
- A block with a language is code. A block without one is anything else, such as a log or a prompt, and gets a thin line above and below. Mark pseudocode and citations `text`, which has no lines. Numbers to compare go in a table.
- Plain text blocks wrap to the column, so keep each paragraph of prose on one line. Code, tables and equations scroll sideways, with the right edge faded until the end is reached.
- Code is set in the KaTeX typewriter font. Blocks with box-drawing characters use the system code font, since the typewriter font has none.
- KaTeX assets live in `static/katex/`, with math delimiter passthrough configured in `hugo.toml`.
- Footnotes show in the margin on wide screens. The script is in `assets/post-enhancements.js`.

## Spacing

Figures, tables, captioned images and display equations all sit `--figure-gap` from the text (`assets/defaults.css`). A canvas is trimmed to what it draws, with about 2px to spare, so the gap on the page is the gap that shows. Put a standalone image in a `<figure>`. Don't space things with `<br>`.

## Tables

Each table has a caption above it, numbered like the figures. Right-align number columns with `---:`. Keep the blank lines, or Hugo won't read the table as markdown.

```md
<figure>
<figcaption><i>Table 1.</i> Decode speed, in tokens per second.</figcaption>

| | fp16 | int8 |
|---|---:|---:|
| A100 | 29.3 | 106.3 |

</figure>
```

## Styling

The stylesheet entrypoint is `assets/book.css`. Hugo bundles its imports and flattens nested rules for older browsers.

Important files:

- `assets/defaults.css` — the code font, and CSS variables for type, spacing and color.
- `assets/markdown.css` — markdown content styling, including tables and code.
- `assets/layout.css` — the navigation bar, homepage, post layout and 404 page.

## Deployment

Deployment is handled by GitHub Actions in `.github/workflows/deploy.yml`:

1. Checkout the repo.
2. Install Hugo.
3. Run `hugo --minify`.
4. Upload `./public` as a GitHub Pages artifact.
5. Deploy via `actions/deploy-pages`.

GitHub Pages should be configured with:

- **Source:** GitHub Actions

If Pages is set to “Deploy from a branch,” GitHub may serve the repository root instead of the Hugo build output. Since the repo root has a `README.md` but no `index.html`, that can make Pages display this README rather than the actual site.

The custom domain, `nathan.rs`, is set in the repository's GitHub Pages settings.
