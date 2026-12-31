#!/usr/bin/env python3
"""Draws the wavy Blood Orange background and writes it into src/style.css, between the waves:start and waves:end lines.
Run it by hand after changing a number here, then build:  python scripts/make_waves.py"""
import math, re, urllib.parse
from pathlib import Path
CSS = Path(__file__).resolve().parent.parent / 'src/style.css'
W, H = 1600, 1000
STOPS = ''.join(f"<stop offset='{o}' stop-color='{c}'/>" for o, c in [(0, '#FFA82E'), (.42, '#EE5A29'), (.66, '#E22426'), (.8, '#E01B24'), (.9, '#E63E28'), (1, '#F47A30')])


def wave(y, amp, length, phase, slope=-.12, wobble=.45):
    """One squiggle across the page: two sine waves of different lengths, so that it never looks regular."""
    f = lambda x: y + slope * (x - W / 2) + amp * math.sin(2 * math.pi * x / length + phase) + amp * wobble * math.sin(2 * math.pi * x / (length * .57) + phase * 1.7)
    n, x0, x1 = 26, -120, W + 120
    step = (x1 - x0) / n
    P = [(x0 + i * step, f(x0 + i * step)) for i in range(n + 1)]
    d = f'M{P[0][0]:.0f} {P[0][1]:.0f}'
    for i in range(n):
        a, b = P[i], P[i + 1]
        p, q = P[max(i - 1, 0)], P[min(i + 2, n)]
        d += f'C{a[0] + (b[0] - p[0]) / 6:.0f} {a[1] + (b[1] - p[1]) / 6:.0f} {b[0] - (q[0] - a[0]) / 6:.0f} {b[1] - (q[1] - a[1]) / 6:.0f} {b[0]:.0f} {b[1]:.0f}'
    return f"<path d='{d}'/>"


def svg(body, width, blur=0):
    f = f"<filter id='b' filterUnits='userSpaceOnUse' x='-300' y='-300' width='{W + 600}' height='{H + 600}'><feGaussianBlur stdDeviation='{blur}'/></filter>" if blur else ''
    s = (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' preserveAspectRatio='xMidYMid slice'><defs><linearGradient id='g' gradientUnits='userSpaceOnUse' x1='0' y1='0' x2='{W}' y2='0'>{STOPS}</linearGradient>{f}</defs>"
         f"<g fill='none' stroke='url(#g)' stroke-linecap='round' stroke-width='{width}'{' filter=%surl(#b)%s' % (chr(39), chr(39)) if blur else ''}>{body}</g></svg>")
    return 'url("data:image/svg+xml,' + urllib.parse.quote(s, safe=" ='/:;,.()-") + '")'


# broad soft glow, softer ribbons, then families of fine lines that fan out and close up again
glow = svg(''.join(wave(y, 95, 620, p) for y, p in [(90, .4), (400, 2.3), (690, 4.4), (980, .9)]), 120, 42)
ribbon = svg(''.join(wave(y, 88, 520, p) for y, p in [(210, 1.2), (540, 3.6), (850, 5.4)]), 30, 11)
fine = svg(''.join(wave(y + 9 * k, 84 - 7 * k, 560 + 14 * k, p + .13 * k) for y, p in [(120, 0), (430, 2.1), (730, 4.0), (960, 5.6)] for k in range(4)), 1.6)

block = f""".sky i:nth-child(1){{background-image:{glow};opacity:.26;animation-duration:46s}}
.sky i:nth-child(2){{background-image:{ribbon};opacity:.2;animation-duration:34s;animation-direction:alternate-reverse}}
.sky i:nth-child(3){{background-image:{fine};opacity:.32;animation-duration:58s}}"""
raw = CSS.read_bytes().decode('utf-8'); nl = '\r\n' if '\r\n' in raw else '\n'
out, n = re.subn(r'(/\* waves:start[^\n]*\n).*?(/\* waves:end \*/)', lambda m: m[1] + block + '\n' + m[2], raw.replace('\r\n', '\n'), flags=re.S)
assert n == 1, 'the waves markers are missing from style.css'
CSS.write_bytes(out.replace('\n', nl).encode('utf-8'))
print(f'waves: {len(block) // 1024} KB')
