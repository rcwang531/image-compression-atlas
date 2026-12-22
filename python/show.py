"""Small drawing helpers for the Python examples on this site.

On the website each function draws a picture under the code.
On your own computer (python huffman.py) it prints a text version instead.

    show.bars([3, 5, 2], labels=["a", "b", "c"], title="Counts")
    show.grid([[1, 2], [3, 4]], title="A tiny image")
    show.images([("original", img), ("decoded", out)])
    show.table(["symbol", "code"], [["a", "0"], ["b", "10"]])
    show.line([1, 2, 3], {"error": [9, 4, 1]}, title="Training")
    img = show.photo(32)        # a small built-in test image, 0-255
"""

import base64
import html
import math
import struct
import zlib

_page = None  # the website sets this to a list that collects HTML; None means "print text"


def _number(v):
    """Write a number briefly: 3 -> 3, 0.12345 -> 0.123."""
    if isinstance(v, str):
        return v
    v = float(v)
    if v == int(v):
        return str(int(v))
    if abs(v) < 0.0005:
        return f"{v:.0e}" if abs(v) > 1e-9 else "0"
    return f"{v:.3f}" if abs(v) < 1 else f"{v:.2f}"


def _put(title, body):
    head = f'<p class="py-title">{html.escape(title)}</p>' if title else ""
    _page.append(f'<div class="py-fig">{head}{body}</div>')


def table(head, rows, title=""):
    """A plain table. rows is a list of lists."""
    rows = [[_number(c) if not isinstance(c, (str, bool)) else str(c) for c in row] for row in rows]
    if _page is None:
        widths = [max(len(str(x)) for x in col) for col in zip(head, *rows)]
        print(f"\n{title}")
        for row in [head, *rows]:
            print("  " + "  ".join(str(c).ljust(w) for c, w in zip(row, widths)))
        return
    cells = lambda tag, row: "".join(f"<{tag}>{html.escape(str(c))}</{tag}>" for c in row)
    body = "".join(f"<tr>{cells('td', row)}</tr>" for row in rows)
    _put(title, f'<div class="table-wrap"><table class="data compact"><thead><tr>{cells("th", head)}</tr></thead><tbody>{body}</tbody></table></div>')


def bars(values, labels=None, title="", mark=()):
    """One bar per value. mark lists the positions to highlight."""
    values = [float(v) for v in values]
    labels = [str(x) for x in (labels if labels is not None else range(len(values)))]
    top, low = max(0, *values), min(0, *values)
    if _page is None:
        print(f"\n{title}")
        for name, v in zip(labels, values):
            print(f"  {name:>10} {'#' * round(40 * abs(v) / (max(top, -low) or 1))} {_number(v)}")
        return
    width, height, n = 560, 170, len(values)
    y = lambda v: 18 + (top - v) / ((top - low) or 1) * (height - 56)
    slot = width / n
    bar = min(46, max(2, slot - 2 if slot < 10 else slot * 0.75))
    every = math.ceil(max(len(s) for s in labels) * 7 / slot)  # skip labels that would collide
    out = f'<line class="baseline" x1="0" x2="{width}" y1="{y(0):.1f}" y2="{y(0):.1f}"/>'
    for i, v in enumerate(values):
        x, a, b = (i + 0.5) * slot, min(y(v), y(0)), max(y(v), y(0))
        kind = ("neg " if v < 0 else "") + ("hit" if i in mark else "")
        out += f'<rect class="bar-mark {kind}" x="{x - bar / 2:.1f}" y="{a:.1f}" width="{bar:.1f}" height="{b - a:.1f}" rx="2"><title>{html.escape(labels[i])}: {_number(v)}</title></rect>'
        if len(_number(v)) * 6.5 < slot:
            out += f'<text class="bar-value" x="{x:.1f}" y="{a - 4 if v >= 0 else b + 11:.1f}">{_number(v)}</text>'
        if i % every == 0:
            out += f'<text class="bar-label-text" x="{x:.1f}" y="{height - 5}">{html.escape(labels[i])}</text>'
    _put(title, f'<svg class="chart" viewBox="0 0 {width} {height}" role="img" aria-label="{html.escape(title)}">{out}</svg>')


def line(xs, series, title="", xlabel=""):
    """Up to three curves: series is {"name": [y, y, ...]}."""
    xs = [float(x) for x in xs]
    series = {name: [float(v) for v in ys] for name, ys in series.items()}
    if _page is None:
        table([xlabel or "x", *series], list(zip(xs, *series.values())), title)
        return
    ys = [v for curve in series.values() for v in curve]
    low, high, width, height = min(0, *ys), max(ys), 560, 210
    X = lambda x: 48 + (x - xs[0]) / ((xs[-1] - xs[0]) or 1) * (width - 62)
    Y = lambda v: 10 + (high - v) / ((high - low) or 1) * (height - 50)
    out = ""
    for v in (low, (low + high) / 2, high):
        out += f'<line class="grid" x1="48" x2="{width - 14}" y1="{Y(v):.1f}" y2="{Y(v):.1f}"/><text class="muted" x="42" y="{Y(v) + 4:.1f}" text-anchor="end">{_number(v)}</text>'
    for i, x in enumerate((xs[0], xs[-1])):
        out += f'<text class="muted" x="{X(x):.1f}" y="{height - 24}" text-anchor="{"end" if i else "start"}">{_number(x)}</text>'
    out += f'<text class="muted" x="{width / 2}" y="{height - 6}" text-anchor="middle">{html.escape(xlabel)}</text>'
    for k, (name, curve) in enumerate(series.items()):
        points = " ".join(f"{X(x):.1f},{Y(v):.1f}" for x, v in zip(xs, curve))
        out += f'<polyline class="curve py-s{k}" points="{points}"/>'
        if len(xs) <= 40:
            out += "".join(f'<circle class="py-dot py-s{k}" cx="{X(x):.1f}" cy="{Y(v):.1f}" r="4"><title>{html.escape(name)} · {_number(x)}: {_number(v)}</title></circle>' for x, v in zip(xs, curve))
    legend = "".join(f'<span><i class="py-s{k}"></i>{html.escape(name)}</span>' for k, name in enumerate(series))
    _put(title, f'<p class="py-legend">{legend}</p><svg class="chart" viewBox="0 0 {width} {height}" role="img" aria-label="{html.escape(title)}">{out}</svg>')


def grid(rows, title="", mark=(), signed=False):
    """A grid of numbers, shaded like pixels (0 = black, 255 = white).

    signed=True is for residuals and coefficients: blue below 0, orange above, white at 0.
    mark is a list of (row, column) cells to outline.
    """
    rows = [list(row) for row in rows]
    mark = {tuple(m) for m in mark}
    if _page is None:
        print(f"\n{title}")
        for row in rows:
            print("  " + " ".join(_number(v).rjust(5) for v in row))
        return
    biggest = max((abs(float(v)) for row in rows for v in row if not isinstance(v, str)), default=1) or 1
    body = ""
    for r, row in enumerate(rows):
        for c, v in enumerate(row):
            if isinstance(v, str):
                style = "background:#fcfdfb;color:#182530"
            else:
                red, green, blue = _signed_color(v, biggest) if signed else (_gray(v),) * 3
                ink = "#182530" if red + green + blue > 380 else "#fff"
                style = f"background:rgb({red},{green},{blue});color:{ink}"
            body += f'<span{" class=hit" if (r, c) in mark else ""} style="{style}">{html.escape(_number(v))}</span>'
    _put(title, f'<div class="py-grid" style="--cols:{len(rows[0])}">{body}</div>')


def images(pictures, title="", signed=False):
    """Pictures side by side: [("caption", rows of 0-255), ...]. No numbers, for bigger images."""
    if _page is None:
        print(f"\n{title}")
        for caption, rows in pictures:
            print(f"  {caption}: {len(rows)} x {len(rows[0])}")
            for row in list(rows)[::2]:
                print("  " + "".join(" .:-=+*#%@"[min(9, _gray(abs(v) if signed else v) * 10 // 256)] for v in row))
        return
    body = "".join(f'<figure><img src="{_png(rows, signed)}" alt="{html.escape(caption)}"><figcaption>{html.escape(caption)}</figcaption></figure>' for caption, rows in pictures)
    _put(title, f'<div class="py-images">{body}</div>')


def photo(size=32):
    """A small test image as a list of rows: smooth sky, a bright disc, a dark hill with texture."""
    rows = []
    for i in range(size):
        y = i / size
        row = []
        for j in range(size):
            x = j / size
            value = 215 - 70 * y - 20 * x                             # sky: a smooth gradient
            if (x - 0.7) ** 2 + (y - 0.28) ** 2 < 0.025:
                value = 245                                           # sun: a flat disc
            if y > 0.62 + 0.14 * math.sin(5 * x + 0.6):
                value = 75 + 40 * x + 22 * math.sin(41 * x + 23 * y) * math.sin(37 * y)  # hill: texture
            row.append(int(round(value)))
        rows.append(row)
    return rows


def _gray(v):
    return max(0, min(255, int(round(float(v)))))


def _signed_color(v, biggest):
    t = min(1, abs(float(v)) / biggest) ** 0.6
    end = (194, 104, 47) if v > 0 else (90, 109, 176)
    return tuple(round(252 + (e - 252) * t) for e in end)


def _png(rows, signed):
    """Pack the pixels into a PNG file (which is itself DEFLATE: LZ77 + Huffman)."""
    rows = [list(row) for row in rows]
    biggest = max(abs(float(v)) for row in rows for v in row) or 1
    raw = b""
    for row in rows:
        raw += b"\0"
        for v in row:
            raw += bytes(_signed_color(v, biggest) if signed else (_gray(v),) * 3)
    chunk = lambda kind, data: struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    size = struct.pack(">IIBBBBB", len(rows[0]), len(rows), 8, 2, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", size) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    return "data:image/png;base64," + base64.b64encode(data).decode()
