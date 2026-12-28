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
description: "Optional subtitle/description shown under the title."
hero: "/images/example.gif"
```

## Post heroes

Posts can opt into a hero visual below the title with the `hero` frontmatter key. No hero is shown unless `hero` is set.

Hero rendering is handled in `layouts/partials/docs/hero.html` and is based on the file extension:

| Frontmatter | Renders |
| --- | --- |
| `hero: "/images/foo.gif"` | Image: `gif`, `png`, `jpg`, `jpeg`, `webp`, `avif`, `svg` |
| `hero: "/videos/demo.mp4"` | Autoplaying, looping, muted video: `mp4`, `webm`, `mov` |

Hero assets should usually live under `static/images/` or another `static/` subdirectory, then be referenced from the site root path.

## Markdown features

- Code blocks use Hugo/Chroma highlighting.
- Optional code block filenames are rendered by `layouts/_markup/render-codeblock.html`.
- Mermaid code blocks are rendered by `layouts/_markup/render-codeblock-mermaid.html`.
- KaTeX assets live in `static/katex/`, with math delimiter passthrough configured in `hugo.toml`.
- Sidenotes and footnote enhancements live in `assets/post-enhancements.js`.

## Styling

The stylesheet entrypoint is `assets/book.css`. Hugo bundles its imports and flattens nested rules for older browsers.

Important files:

- `assets/defaults.css` — CSS variables for type and spacing.
- `assets/markdown.css` — markdown content styling.
- `assets/custom.css` — light and dark theme colors, and site-specific layout.
- `assets/syntax-dark.css` and `assets/syntax-light-scoped.css` — Chroma syntax themes.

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
