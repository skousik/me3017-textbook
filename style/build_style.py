#!/usr/bin/env python3
"""Generate the course style files from style/palette.json, or check them.

Usage:
    python3 style/build_style.py           # rewrite the generated blocks
    python3 style/build_style.py --check   # fail if a block is stale or a file
                                           # uses a color outside the palette

The generated blocks sit between "BEGIN GENERATED PALETTE" and "END GENERATED
PALETTE" markers in:
    style/me3017.scss        (website theme)
    assets/js/palette.js     (interactive demos; whole file is generated)
    me3017style.py           (matplotlib style)
    me3017_style.m           (MATLAB style)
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


def series():
    return [PALETTE["series"][n]["hex"].upper() for n in PALETTE["series"]["order"]]


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def block_python():
    lines = [f'{n.upper()} = "{h}"' for n, h in colors()]
    lines.append("SERIES = [" + ", ".join(f'"{h}"' for h in series()) + "]")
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


def block_scss():
    return [f"$me-{n.replace('_', '-')}: {h};" for n, h in colors()]


def file_js():
    body = ",\n".join(f'  {n}: "{h}"' for n, h in colors())
    ser = ", ".join(f'"{h}"' for h in series())
    line = PALETTE["line"]
    return (
        f"// {BEGIN}\n"
        "// Course colors for the interactive demos. Generated from style/palette.json.\n"
        f"export const C = {{\n{body}\n}};\n"
        f"export const SERIES = [{ser}];\n"
        f"export const LINE = {{ schematic: {line['schematic_width_px']}, "
        f"curve: {line['curve_width_px']}, envelopeDash: \"{line['envelope_dash']}\" }};\n"
        f"// {END}\n"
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
    out["assets/js/palette.js"] = file_js()
    return out


HEX = re.compile(r"(?<![0-9A-Za-z&])#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})\b")
SCAN_GLOBS = ["*.qmd", "assets/js/*.js", "style/*.scss", "*.py", "matlab/**/*.m", "*.m"]


def off_palette():
    allowed = {h for _, h in colors()}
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
