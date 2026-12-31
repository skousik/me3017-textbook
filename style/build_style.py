#!/usr/bin/env python3
"""Generate the course style files from style/palette.json, or check them.

Usage:
    python3 style/build_style.py           # rewrite the generated blocks
    python3 style/build_style.py --check   # fail if a block is stale or a file
                                           # uses a color outside the palette

The generated blocks sit between "BEGIN GENERATED PALETTE" and "END GENERATED
PALETTE" markers in:
    style/me3017.scss        (website theme, light mode)
    style/me3017-dark.scss   (website theme, dark mode; whole file is generated
                              from me3017.scss with the dark palette swapped in)
    assets/js/palette.js     (interactive demos; whole file is generated)
    me3017style.py           (matplotlib style)
    me3017_style.m           (MATLAB style)

Dark mode: the "dark" section of palette.json gives every color a dark-mode value
under the same name. The demos color their SVG with CSS variables (var(--me-navy)),
and each theme defines those variables, so a demo follows the light/dark toggle
without redrawing.
"""

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PALETTE = json.loads((ROOT / "style" / "palette.json").read_text())

BEGIN = "BEGIN GENERATED PALETTE (do not edit by hand; run style/build_style.py)"
END = "END GENERATED PALETTE"


def colors():
    """Return an ordered list of (name, hex) pairs for every palette color."""
    out = []
    for group in ("template", "ink"):
        for name, entry in PALETTE[group].items():
            if not name.startswith("_"):
                out.append((name, entry["hex"].upper()))
    for name in PALETTE["series"]["order"]:
        key = "series_gold" if name == "gold" else name
        out.append((key, PALETTE["series"][name]["hex"].upper()))
    for name, entry in PALETTE["semantic"].items():
        out.append((name, entry["hex"].upper()))
    return out


def dark_colors():
    """Return (name, hex) pairs in the order of colors(), with the dark-mode values."""
    dark = PALETTE["dark"]
    missing = [n for n, _ in colors() if n not in dark]
    if missing:
        raise SystemExit(f"palette.json: dark section is missing {', '.join(missing)}")
    return [(n, dark[n].upper()) for n, _ in colors()]


def panel_colors():
    """Return (name, hex) pairs for a blue panel in dark mode: the light palette with overrides."""
    over = {n: h.upper() for n, h in PALETTE["panel"].items() if not n.startswith("_")}
    unknown = set(over) - {n for n, _ in colors()}
    if unknown:
        raise SystemExit(f"palette.json: panel section has unknown colors {', '.join(sorted(unknown))}")
    return [(n, over.get(n, h)) for n, h in colors()]


def series_names():
    return ["series_gold" if n == "gold" else n for n in PALETTE["series"]["order"]]


def series():
    return [PALETTE["series"][n]["hex"].upper() for n in PALETTE["series"]["order"]]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def block_python():
    lines = [f'{n.upper()} = "{h}"' for n, h in colors()]
    lines.append("SERIES = [" + ", ".join(f'"{h}"' for h in series()) + "]")
    dark = dict(dark_colors())
    lines.append("# Dark-mode values, swapped in by use() when the page is dark.")
    lines.append("DARK = {")
    lines += [f'    "{n.upper()}": "{dark[n]}",' for n, _ in colors()]
    lines.append('    "SERIES": [' + ", ".join(f'"{dark[n]}"' for n in series_names()) + "],")
    lines.append("}")
    lines.append(f"CURVE_WIDTH = {PALETTE['line']['curve_width_px']}")
    lines.append(f"SCHEMATIC_WIDTH = {PALETTE['line']['schematic_width_px']}")
    return lines


def block_matlab():
    lines = []
    for n, h in colors():
        r, g, b = rgb(h)
        lhs = f"c.{n} = [{r} {g} {b}]/255;"
        lines.append(f"{lhs:<32} % {h}")
    rows = "; ".join(" ".join(str(v) for v in rgb(h)) for h in series())
    lines.append(f"c.series = [{rows}]/255;")
    lines.append(f"c.curve_width = {PALETTE['line']['curve_width_px']};")
    lines.append(f"c.schematic_width = {PALETTE['line']['schematic_width_px']};")
    return lines


def css_name(n):
    return n.replace("_", "-")


def block_scss(mode="light"):
    pairs = colors() if mode == "light" else dark_colors()
    lines = [f"$me-mode: {mode};"]
    lines += [f"$me-{css_name(n)}: {h};" for n, h in pairs]
    lines.append("$me-palette: (" + ", ".join(f'"{css_name(n)}": $me-{css_name(n)}' for n, _ in pairs) + ");")
    # The light palette in both themes, for scenes that keep their light colors (.me-light-scene).
    lines.append("$me-palette-light: (" + ", ".join(f'"{css_name(n)}": {h}' for n, h in colors()) + ");")
    # The blue panel behind drawings in dark mode (.me-panel).
    lines.append("$me-palette-panel: (" + ", ".join(f'"{css_name(n)}": {h}' for n, h in panel_colors()) + ");")
    return lines


def file_js():
    # Colors are CSS variables (defined by both website themes) with the light hex
    # as a fallback, so the demos switch with the page's light/dark toggle.
    light = dict(colors())
    var = lambda n: f"var(--me-{css_name(n)}, {light[n]})"
    body = ",\n".join(f'  {n}: "{var(n)}"' for n, _ in colors())
    ser = ", ".join(f'"{var(n)}"' for n in series_names())
    hexes = lambda pairs: "{ " + ", ".join(f'{n}: "{h}"' for n, h in pairs) + " }"
    line = PALETTE["line"]
    return (
        f"// {BEGIN}\n"
        "// Course colors for the interactive demos. Generated from style/palette.json.\n"
        "// C and SERIES hold CSS variables, so drawings follow the light/dark toggle;\n"
        "// HEX holds the literal values for code that needs a hex string.\n"
        f"export const C = {{\n{body}\n}};\n"
        f"export const SERIES = [{ser}];\n"
        f"export const HEX = {{\n  light: {hexes(colors())},\n  dark: {hexes(dark_colors())}\n}};\n"
        f"export const LINE = {{ schematic: {line['schematic_width_px']}, "
        f"curve: {line['curve_width_px']}, envelopeDash: \"{line['envelope_dash']}\" }};\n"
        f"// {END}\n"
    )


DARK_HEADER = (
    "// Dark-mode theme. GENERATED by style/build_style.py from style/me3017.scss with the\n"
    "// dark palette from style/palette.json; edit me3017.scss or palette.json, not this file.\n"
)


TARGETS = [
    ("style/me3017.scss", "// ", block_scss),
    ("me3017style.py", "# ", block_python),
    ("me3017_style.m", "% ", block_matlab),
]


def splice(text, comment, lines, indent=""):
    pattern = re.compile(
        rf"^([ \t]*){re.escape(comment)}{re.escape(BEGIN)}\n.*?^[ \t]*{re.escape(comment)}{re.escape(END)}\n",
        re.S | re.M,
    )
    m = pattern.search(text)
    if not m:
        raise SystemExit(f"generated-block markers not found (comment prefix {comment!r})")
    ind = m.group(1)
    new = f"{ind}{comment}{BEGIN}\n" + "".join(f"{ind}{l}\n" for l in lines) + f"{ind}{comment}{END}\n"
    return text[: m.start()] + new + text[m.end():]


def generated_files():
    out = {}
    for rel, comment, fn in TARGETS:
        path = ROOT / rel
        out[rel] = splice(path.read_text(), comment, fn())
    dark = splice(out["style/me3017.scss"], "// ", block_scss("dark"))
    first, rest = dark.split("\n", 1)  # keep Quarto's "scss:defaults" marker on line 1
    out["style/me3017-dark.scss"] = f"{first}\n\n{DARK_HEADER}{rest}"
    out["assets/js/palette.js"] = file_js()
    return out


HEX = re.compile(r"(?<![0-9A-Za-z&])#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b")
SCAN_GLOBS = ["*.qmd", "assets/js/*.js", "style/*.scss", "*.py", "matlab/**/*.m", "*.m"]


def off_palette():
    allowed = {h for _, h in colors()} | {h for _, h in dark_colors()} | {h for _, h in panel_colors()}
    problems = []
    for glob in SCAN_GLOBS:
        for path in sorted(ROOT.glob(glob)):
            for i, line in enumerate(path.read_text().splitlines(), 1):
                for m in HEX.finditer(line):
                    h = "#" + m.group(1).upper()
                    if len(h) == 4:
                        h = "#" + "".join(c * 2 for c in h[1:])
                    if h not in allowed:
                        problems.append(f"{path.relative_to(ROOT)}:{i}: {h} is not in style/palette.json")
    return problems


def main():
    check = "--check" in sys.argv
    files = generated_files()
    stale = []
    for rel, text in files.items():
        path = ROOT / rel
        current = path.read_text() if path.exists() else ""
        if current != text:
            if check:
                stale.append(rel)
            else:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(text)
                print(f"wrote {rel}")
    if check:
        problems = [f"{rel}: generated palette block is stale" for rel in stale] + off_palette()
        if problems:
            print("\n".join(problems))
            raise SystemExit(1)
        print("style check passed: generated blocks are current and every color is in the palette")


if __name__ == "__main__":
    main()
