"""ME 3017 plot style for matplotlib.

Call ``use()`` once at the top of a script or notebook so that every plot uses
the course colors, line widths, and fonts. Two registers are available:

* ``use("data")`` (default): ticks, units, and a light grid, for reading values.
* ``use("sketch")``: the lecture-slide look, with arrowed axes through the
  origin and no ticks, for concept figures. Call ``sketch_axes(ax)`` on each
  axes after plotting.

The color constants below are generated from ``style/palette.json``; edit that
file and run ``python3 style/build_style.py`` instead of editing them here.
"""

import matplotlib as mpl
import matplotlib.pyplot as plt

# BEGIN GENERATED PALETTE (do not edit by hand; run style/build_style.py)
NAVY = "#003057"
GOLD = "#B3A369"
GOLD_LIGHT = "#E1DAC3"
GOLD_DARK = "#8D7E48"
GOLD_PALE = "#F0EDE1"
GRAY = "#54585A"
GRAY_LIGHT = "#D6DBD4"
CREAM = "#F9F6E5"
BUZZ_GOLD = "#EAAA00"
BLACK = "#000000"
WHITE = "#FFFFFF"
BLUE = "#006AC1"
ORANGE = "#D9531E"
PURPLE = "#7A4FD6"
SERIES_GOLD = "#9E7C00"
EMPHASIS = "#D9531E"
CORRECT = "#2E7D32"
SERIES = ["#006AC1", "#D9531E", "#7A4FD6", "#9E7C00"]
CURVE_WIDTH = 2.5
SCHEMATIC_WIDTH = 2
# END GENERATED PALETTE


def use(register="data"):
    """Apply the ME 3017 style to all later matplotlib figures.

    Parameters
    ----------
    register : {"data", "sketch"}
        "data" keeps ticks and a light grid; "sketch" matches the slides.
    """
    if register not in ("data", "sketch"):
        raise ValueError('register must be "data" or "sketch"')
    rc = {
        "axes.prop_cycle": mpl.cycler(color=SERIES),
        "lines.linewidth": CURVE_WIDTH,
        "lines.solid_capstyle": "round",
        "font.family": "sans-serif",
        "font.sans-serif": ["Roboto", "Helvetica", "Arial", "DejaVu Sans"],
        "font.size": 11,
        "mathtext.fontset": "cm",
        "text.color": NAVY,
        "axes.labelcolor": NAVY,
        "axes.edgecolor": NAVY,
        "axes.titlecolor": NAVY,
        "axes.titleweight": "bold",
        "axes.titlelocation": "left",
        "axes.spines.top": False,
        "axes.spines.right": False,
        "xtick.color": NAVY,
        "ytick.color": NAVY,
        "legend.frameon": False,
        "figure.figsize": (6.4, 3.6),
        "figure.dpi": 110,
        "savefig.bbox": "tight",
    }
    if register == "data":
        rc.update({"axes.grid": True, "grid.color": GRAY_LIGHT, "grid.linewidth": 0.8})
    else:
        rc.update({"axes.grid": False})
    mpl.rcParams.update(rc)


def sketch_axes(ax, xlabel="$t$", ylabel="$x(t)$"):
    """Restyle ``ax`` like the slide plots: arrowed axes, labels at the ends, no ticks."""
    for side in ("top", "right"):
        ax.spines[side].set_visible(False)
    ax.spines["left"].set_position("zero")
    ax.spines["bottom"].set_position("zero")
    for side in ("left", "bottom"):
        ax.spines[side].set_color(BLACK)
        ax.spines[side].set_linewidth(1.5)
    ax.set_xticks([])
    ax.set_yticks([])
    ax.grid(False)
    # Arrowheads at the positive ends of both axes.
    ax.plot(1, 0, ">", color=BLACK, transform=ax.get_yaxis_transform(), clip_on=False)
    ax.plot(0, 1, "^", color=BLACK, transform=ax.get_xaxis_transform(), clip_on=False)
    ax.annotate(xlabel, xy=(1, 0), xycoords=ax.get_yaxis_transform(),
                xytext=(8, 0), textcoords="offset points", va="center", fontsize=16)
    ax.annotate(ylabel, xy=(0, 1), xycoords=ax.get_xaxis_transform(),
                xytext=(10, 0), textcoords="offset points", va="top", fontsize=16)
    return ax


def label_end(ax, x, y, text, color=None, dx=6):
    """Write ``text`` just past the last point of a curve (a direct label)."""
    ax.annotate(text, xy=(x[-1], y[-1]), xytext=(dx, 0), textcoords="offset points",
                va="center", color=color or NAVY)
