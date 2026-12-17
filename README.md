# ME 3017 System Dynamics: An Interactive Textbook

This repository holds the source for the ME 3017 interactive textbook.
Each chapter follows one unit of the course and is one web page.
Demos use sliders, animations, and plots that redraw as students change a system's parameters.
Each demo also has editable code in Python, which runs in the browser, and in MATLAB, which opens in MATLAB Online.

The draft contains all eleven units: the introduction, solving linear differential equations, modeling mechanical systems, transfer functions and block diagrams, state-space models, electrical and electromechanical systems, transient response, frequency response, linearization, stability, and feedback control.

## Building the book

The book is a [Quarto](https://quarto.org) book that uses the [quarto-live](https://r-wasm.github.io/quarto-live/) extension to run Python in the browser through Pyodide.
The extension is already in `_extensions/`, so building needs only Quarto 1.4 or later (the book is tested with 1.11.9).

To preview the book with live reload, run:

```bash
quarto preview
```

To build the static site into `_book/`, run:

```bash
quarto render
```

Open the pages through a web server, not as local files, because the demos load JavaScript modules.
`quarto preview` serves them for you.

## Publishing

Every push to `main` runs `.github/workflows/publish.yml`.
The workflow checks the palette, renders the book, and deploys `_book/` to GitHub Pages.
Pull requests run the check and the render but do not deploy.
Before the first deploy, set **Settings > Pages > Build and deployment > Source** to **GitHub Actions**.

## Repository layout

| Path | Contents |
|---|---|
| `index.qmd`, `0N-*.qmd` | The preface and one file per chapter |
| `math-review.qmd`, `gt-courses.qmd` | Appendices A (math review) and B (Georgia Tech courses) |
| `references.bib` | The bibliography, cited in the chapters with `[@key]` |
| `references.qmd` | The References appendix, which lists every cited work |
| `style-guide.qmd` | Notes on the figure and color style for maintainers (not part of the published book) |
| `_quarto.yml` | Book structure, theme, and Pyodide packages |
| `_variables.yml` | The repository name and the MATLAB Online link prefix |
| `assets/js/me3017.js` | The demo library for simulation, plots, and schematics |
| `assets/js/chNN.js` | Drawings and models used by one chapter's demos |
| `assets/js/tf.js` | Polynomial roots, transfer-function text, and step responses |
| `assets/js/bdbuilder.js` | The block-diagram builder in Chapter 4 |
| `assets/fig/` | Schematics as SVG, included inline so they follow the light/dark theme |
| `assets/theme-ojs.html`, `filters/theme-input.lua` | Pass the page's light/dark theme to the Python cells |
| `assets/theme-switch.html` | Moves the light/dark switch under the sidebar search box and labels it |
| `matlab/chNN/`, `matlab/appA/` | The MATLAB version of each demo's code, by chapter or appendix |
| `me3017style.py`, `me3017_style.m` | Plot style files for students, in Python and MATLAB |
| `style/` | The palette and the script that generates the style files |

## Colors and plot style

Every color in the book is defined once, in `style/palette.json`.
The palette takes Navy and Tech Gold from the Georgia Tech slide template used in the lecture decks, plus four plot-series colors that were checked for color-vision deficiency.
Its `dark` section gives each color a dark-mode value with the same role, which the site uses when a reader picks dark mode or their system is set to it.
The dark theme, `style/me3017-dark.scss`, is generated from `style/me3017.scss`, so edit only the light file.
A drawing that shows a real scene, such as the night sky in Demos 6.1, 11.1, and 12.1, keeps its light-mode colors in both themes: add the class `me-light-scene` to its `<svg>` (or to one `<g>`, as for the car in Demo 7.1).

After you change the palette, regenerate the website theme, the demo library's colors, and both student style files with:

```bash
python3 style/build_style.py
```

To check that the generated files are current and that no source file uses a color outside the palette, run:

```bash
python3 style/build_style.py --check
```

The publish workflow runs the same check, so an off-palette color fails the build.

## Writing a new chapter

Copy the structure of `03-mechanical-systems.qmd`.
Keep `engine: markdown` in the chapter's front matter, so that Quarto does not try to run the Python cells with Jupyter; quarto-live runs them in the browser instead.
A demo is a `::: {.demo}` block that holds the slider cells (`{ojs}`), the plot cell, and a tabset with `group="language"` that holds the `{pyodide}` cell and the MATLAB include.
Bind a Python cell to sliders with `#| input: [m, b, k]`.
All Python cells on a page share one namespace, so a cell must not assign to a name that another cell on the page takes as an input.
Put the MATLAB version in `matlab/chNN/` and include it with `{{< include matlab/chNN/name.m >}}`, so that the same file is shown on the page and opened in MATLAB Online.

## License

The text and figures are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), as described in `LICENSE-CONTENT.md`.
The code (the demo JavaScript, the MATLAB and Python files, and the build scripts) is licensed under the MIT License in `LICENSE`.
