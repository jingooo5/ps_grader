# cpg

`cpg` is a TypeScript/Node CLI for C/C++ problem-solving workflows.

## Features

- `cpg start <problem> [-l|--lang c|cpp]`
  - Creates `problems/<problem>/main.c` or `main.cpp`
  - Tracks latest problem in `.cpg-manifest.json`
  - Opens the source in editor fallback order: `VISUAL` -> `EDITOR` -> OS default opener
- `cpg run [problem] [-f|--file <path>]`
  - Uses given problem, or latest from manifest, or fallback latest problem directory
  - Compiles C/C++ source to a temporary OS folder
  - Runs the binary and optionally feeds sample input from file
  - Cleans temporary compile artifacts after run
- `cpg document [problem]` or `cpg d [problem]`
  - Creates `problems/<problem>/<problem>.md`
  - Opens markdown in editor

## Installation

```bash
npm install
npm run build
npm link
```

Then run with:

```bash
cpg --help
```

## Usage

```bash
cpg start two-sum --lang cpp
cpg run two-sum
cpg run -f problems/two-sum/sample.in
cpg document two-sum
cpg d
```

## Documentation Site (GitHub Pages-friendly)

Markdown files under `problems/**` are converted to static HTML:

```bash
npm run build
npm run docs:build
```

Generated output goes to `site-dist/`:

- `site-dist/index.html`
- `site-dist/problems/<problem>.html`

This repository includes a GitHub Pages workflow at `.github/workflows/pages.yml`.
When you push to `main`, GitHub Actions will:

1. install dependencies,
2. build the CLI,
3. generate the documentation site from `problems/**.md`,
4. deploy `site-dist/` to GitHub Pages.

After enabling **Settings → Pages → Build and deployment → GitHub Actions**, your
`cpg document` output will become browsable on the published Pages site.

## Scripts

- `npm run build` – compile TypeScript to `dist/`
- `npm run typecheck` – TypeScript type checking
- `npm test` – run unit tests
- `npm run docs:build` – generate static docs site in `site-dist/`
