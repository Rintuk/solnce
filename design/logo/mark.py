"""Знак Uplace в SVG по присланной картинке (координаты — пиксели исходника 1280×714)."""
import sys

INK, CORAL, TEAL = '#0E3A3F', '#F2552F', '#2FA392'

W1 = [(402,406),(440,395),(480,387),(520,384),(560,385),(600,392),(640,404),(680,416),(720,423),(760,426),(800,424),(840,417),(878,405)]
W2 = [(432,457),(470,446),(510,438),(550,436),(590,439),(630,448),(670,462),(710,472),(750,475),(790,473),(830,461),(848,455)]
W3 = [(432,505),(470,492),(510,483),(550,481),(590,485),(630,495),(670,510),(710,517),(750,518),(790,516),(830,508),(848,503)]
W4 = [(492,531),(540,524),(580,527),(620,537),(660,552),(700,564),(740,567),(770,562),(793,556)]


def smooth(pts):
    """Catmull-Rom → кубические Безье"""
    d = f'M{pts[0][0]} {pts[0][1]}'
    for i in range(len(pts) - 1):
        p0 = pts[i - 1] if i else pts[i]
        p1, p2 = pts[i], pts[i + 1]
        p3 = pts[i + 2] if i + 2 < len(pts) else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        d += f' C{c1[0]:.1f} {c1[1]:.1f} {c2[0]:.1f} {c2[1]:.1f} {p2[0]} {p2[1]}'
    return d


# гора: вершина, склоны, правый край — по стене дома; снег — вырез
MOUNTAIN = 'M558 205 L640 301 L684 255 L684 440 L380 440 Z'
SNOW = 'M558 233 L604 289 L576 279 L546 313 L541 313 L539 288 L510 300 Z'
ROOF = 'M648 306 L758 196 L878 316'
PIN = 'M759 380 L732 333 A31 31 0 1 1 786 333 Z'


def svg(simple=False, bg=None, pad=0, square=False):
    """simple — для маленьких размеров: две волны, без снега"""
    x0, y0, w, h = 384, 54, 512, 528
    if square:
        s = max(w, h) + 2 * pad
        x0, y0, w, h = x0 + w / 2 - s / 2, y0 + h / 2 - s / 2, s, s
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:g} {y0:g} {w:g} {h:g}">']
    if bg:
        out.append(f'<rect x="{x0:g}" y="{y0:g}" width="{w:g}" height="{h:g}" fill="{bg}"/>')
    out.append('<defs>')
    out.append(f'<clipPath id="u-up"><path d="M0 0 H1280 V{W1[-1][1]-23} L1280 {W1[-1][1]-23} '
               + 'L' + smooth([(x, y - 23) for x, y in reversed(W1)])[1:] + ' L0 400 Z"/></clipPath>')
    # зазор вокруг горы и крыши, вырезанный из солнца
    out.append('<mask id="u-sun" maskUnits="userSpaceOnUse" x="0" y="0" width="1280" height="714">'
               '<rect width="1280" height="714" fill="#fff"/>'
               f'<path d="{MOUNTAIN}" fill="#000" stroke="#000" stroke-width="20" stroke-linejoin="round"/>'
               f'<path d="{ROOF}" fill="none" stroke="#000" stroke-width="40" stroke-linejoin="miter"/>'
               '</mask>')
    out.append('</defs>')
    sw = 18 if simple else 16
    # лучи
    out.append(f'<g stroke="{INK}" stroke-width="{sw}" stroke-linecap="round">'
               '<line x1="644" y1="72" x2="644" y2="122"/>'
               '<line x1="552" y1="104" x2="574" y2="143"/>'
               '<line x1="736" y1="104" x2="714" y2="143"/>'
               '<line x1="493" y1="183" x2="535" y2="200"/></g>')
    # солнце с дугой
    out.append(f'<g mask="url(#u-sun)"><circle cx="648" cy="244" r="69" fill="{CORAL}"/>'
               f'<path d="M575 213 A80 80 0 0 1 721 213" fill="none" stroke="{INK}" stroke-width="15"/></g>')
    out.append('<g clip-path="url(#u-up)">')
    if simple:
        out.append(f'<path d="{MOUNTAIN}" fill="{INK}"/>')
    else:
        out.append(f'<path d="{MOUNTAIN} {SNOW}" fill="{INK}" fill-rule="evenodd"/>')
    out.append(f'<rect x="821" y="212" width="26" height="60" fill="{INK}"/>')
    out.append(f'<path d="{ROOF}" fill="none" stroke="{INK}" stroke-width="20" stroke-linejoin="miter" stroke-linecap="round"/>')
    out.append(f'<line x1="846" y1="300" x2="846" y2="440" stroke="{INK}" stroke-width="20"/>')
    out.append('</g>')
    # метка на карте
    out.append(f'<path d="{PIN}" fill="{INK}" stroke="{INK}" stroke-width="2" stroke-linejoin="round"/>'
               + ('' if simple else f'<circle cx="759" cy="316" r="19.5" fill="{bg or "#EFE8D8"}"/>')
               + f'<circle cx="759" cy="316" r="{17 if simple else 15.5}" fill="{CORAL}"/>')
    # волны
    waves = [(W1, TEAL, 22), (W2, INK, 22)] if simple else [(W1, TEAL, 22), (W2, INK, 22), (W3, TEAL, 22), (W4, TEAL, 20)]
    for pts, c, wdt in waves:
        out.append(f'<path d="{smooth(pts)}" fill="none" stroke="{c}" stroke-width="{wdt + (4 if simple else 0)}" stroke-linecap="round"/>')
    out.append('</svg>')
    return '\n'.join(out)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'full':
        print(svg())
    elif mode == 'simple':
        print(svg(simple=True))
    elif mode == 'icon':
        print(svg(bg='#F4EEE1', pad=70, square=True))
    elif mode == 'maskable':
        print(svg(bg='#F4EEE1', pad=230, square=True))
    elif mode == 'small':
        print(svg(simple=True, bg='#F4EEE1', pad=40, square=True))
    elif mode == 'overlay':
        s = svg()
        print(s.replace('viewBox="384 54 512 528"', 'viewBox="0 0 1280 714" width="1280" height="714"'))
