"""Köprü sembolleri: kalın mürekkep çerçeveli, logo renklerinde çizimler.
Çıktı: <out>/<ad>.svg ve <out>/extra/<ad>.svg (viewBox 96x96)."""
import os, sys

INK = "#16121c"
T, C, Y, L = "#3fb9b1", "#ff5f6d", "#f5d33a", "#c9cdfa"
W, K, B, H = "#ffffff", "#f7c59f", "#d9965b", "#3b2a20"  # beyaz, ten, ahşap, saç
CL = "#ffb3ba"  # açık mercan


def svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" fill="none" stroke="{INK}" '
            f'stroke-width="4" stroke-linecap="round" stroke-linejoin="round">{body}</svg>\n')


def face(cx, cy, r, mood="smile"):
    e = r * 0.38
    out = (f'<circle cx="{cx-e:.1f}" cy="{cy+r*0.08:.1f}" r="{max(1.6, r*0.12):.1f}" fill="{INK}" stroke="none"/>'
           f'<circle cx="{cx+e:.1f}" cy="{cy+r*0.08:.1f}" r="{max(1.6, r*0.12):.1f}" fill="{INK}" stroke="none"/>')
    if mood == "smile":
        out += f'<path d="M{cx-r*0.35:.1f} {cy+r*0.45:.1f} Q{cx:.1f} {cy+r*0.75:.1f} {cx+r*0.35:.1f} {cy+r*0.45:.1f}" stroke-width="2.5"/>'
    return out


def person(cx, cy, r, shirt, hair=H, bottom=88, mood="smile", long_hair=False):
    """Büst figür: gövde, baş, saç ve yüz."""
    s = ""
    if long_hair:
        s += f'<path d="M{cx-r*1.15:.1f} {cy:.1f} Q{cx-r*1.3:.1f} {cy+r*1.9:.1f} {cx-r*0.6:.1f} {cy+r*1.7:.1f} H{cx+r*0.6:.1f} Q{cx+r*1.3:.1f} {cy+r*1.9:.1f} {cx+r*1.15:.1f} {cy:.1f} Z" fill="{hair}"/>'
    s += (f'<path d="M{cx-r*1.6:.1f} {bottom} V{cy+r*2.1:.1f} Q{cx-r*1.6:.1f} {cy+r*1.25:.1f} {cx:.1f} {cy+r*1.25:.1f} '
          f'Q{cx+r*1.6:.1f} {cy+r*1.25:.1f} {cx+r*1.6:.1f} {cy+r*2.1:.1f} V{bottom} Z" fill="{shirt}"/>')
    s += f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{K}"/>'
    if hair:
        s += f'<path d="M{cx-r:.1f} {cy-r*0.05:.1f} A{r} {r} 0 0 1 {cx+r:.1f} {cy-r*0.05:.1f} Q{cx+r*0.3:.1f} {cy-r*0.55:.1f} {cx-r:.1f} {cy-r*0.05:.1f} Z" fill="{hair}"/>'
    s += face(cx, cy, r, mood)
    return s


def limb(d, color, w=9):
    """Çerçeveli kalın çizgi: önce mürekkep, üstüne renk."""
    return f'<path d="{d}" stroke-width="{w+5}"/><path d="{d}" stroke="{color}" stroke-width="{w}"/>'


def arrow(x1, y1, x2, y2, color=C):
    import math
    a = math.atan2(y2 - y1, x2 - x1)
    hx1, hy1 = x2 - 10 * math.cos(a - 0.6), y2 - 10 * math.sin(a - 0.6)
    hx2, hy2 = x2 - 10 * math.cos(a + 0.6), y2 - 10 * math.sin(a + 0.6)
    d = f"M{x1} {y1} L{x2} {y2} M{hx1:.1f} {hy1:.1f} L{x2} {y2} L{hx2:.1f} {hy2:.1f}"
    return limb(d, color, 5)


def book_open(x, y, s=1.0, cover=C):
    def p(px, py):
        return f"{x+px*s:.1f} {y+py*s:.1f}"
    return (f'<path d="M{p(-38,-18)} L{p(-38,30)} Q{p(-18,26)} {p(0,34)} Q{p(18,26)} {p(38,30)} L{p(38,-18)}" fill="{cover}"/>'
            + f'<path d="M{p(0,-14)} Q{p(-14,-22)} {p(-34,-18)} L{p(-34,26)} Q{p(-14,22)} {p(0,30)} Z" fill="{W}"/>'
            + f'<path d="M{p(0,-14)} Q{p(14,-22)} {p(34,-18)} L{p(34,26)} Q{p(14,22)} {p(0,30)} Z" fill="{W}"/>'
            + f'<path d="M{p(-26,-6)} Q{p(-17,-9)} {p(-8,-5)} M{p(-26,4)} Q{p(-17,1)} {p(-8,5)} M{p(8,-5)} Q{p(17,-9)} {p(26,-6)} M{p(8,5)} Q{p(17,1)} {p(26,4)}" stroke-width="3"/>')


CORE = {
    "kitap": book_open(48, 50),
    "kalem": (f'<path d="M24 72 L64 32 L76 44 L36 84 Z" fill="{Y}"/>'
              f'<path d="M64 32 L70 26 Q73 23 76 26 L82 32 Q85 35 82 38 L76 44 Z" fill="{C}"/>'
              f'<path d="M24 72 L16 90 L36 84 Z" fill="{K}"/><path d="M16 90 L19 82 L25 88 Z" fill="{INK}"/>'
              f'<path d="M44 52 L56 64" stroke-width="3"/>'),
    "ev": (f'<rect x="60" y="20" width="10" height="20" fill="{C}"/>'
           f'<rect x="22" y="44" width="52" height="40" rx="3" fill="{Y}"/>'
           f'<path d="M12 48 L48 16 L84 48 Z" fill="{C}"/>'
           f'<rect x="42" y="60" width="14" height="24" rx="3" fill="{T}"/>'
           f'<rect x="27" y="54" width="10" height="10" rx="2" fill="{W}"/><rect x="61" y="54" width="10" height="10" rx="2" fill="{W}"/>'),
    "okul": (f'<path d="M48 22 V6 M48 6 H64 L60 11 L64 16 H48" fill="{C}"/>'
             f'<rect x="14" y="40" width="68" height="44" rx="3" fill="{L}"/>'
             f'<path d="M8 42 L48 20 L88 42 Z" fill="{T}"/><circle cx="48" cy="34" r="5" fill="{W}"/>'
             f'<rect x="39" y="60" width="18" height="24" rx="3" fill="{Y}"/>'
             f'<rect x="21" y="52" width="11" height="11" rx="2" fill="{W}"/><rect x="64" y="52" width="11" height="11" rx="2" fill="{W}"/>'),
    "kutuphane": (f'<path d="M8 34 L48 12 L88 34 Z" fill="{T}"/>'
                  f'<rect x="12" y="34" width="72" height="9" fill="{Y}"/>'
                  + "".join(f'<rect x="{x}" y="43" width="9" height="33" fill="{W}"/>' for x in (17, 30, 57, 70))
                  + f'<rect x="41" y="54" width="14" height="22" rx="2" fill="{C}"/>'
                  f'<rect x="8" y="76" width="80" height="10" rx="2" fill="{T}"/>'
                  f'<path d="M48 24 Q42 21 37 23 V29 Q42 27 48 30 Q54 27 59 29 V23 Q54 21 48 24 Z" fill="{W}" stroke-width="2.5"/>'),
    "aile": (person(26, 30, 10, T, bottom=88) + person(70, 30, 10, C, long_hair=True, bottom=88)
             + person(48, 52, 8, Y, bottom=88)),
    "gorevli": (person(48, 36, 13, L)
                + f'<path d="M33 31 Q34 16 48 16 Q62 16 63 31 Z" fill="{T}"/><path d="M30 31 H66"/>'
                f'<circle cx="48" cy="22" r="3" fill="{Y}" stroke-width="2.5"/>'
                f'<path d="M56 64 L60 72 L52 72 Z" fill="{Y}" stroke-width="3"/>'),
    "raf": (f'<rect x="14" y="12" width="68" height="76" rx="4" fill="{B}"/>'
            f'<rect x="20" y="18" width="56" height="64" rx="2" fill="{W}"/>'
            f'<path d="M20 42 H76 M20 64 H76"/>'
            f'<rect x="24" y="24" width="8" height="18" fill="{C}"/><rect x="34" y="20" width="8" height="22" fill="{T}"/>'
            f'<path d="M46 42 L50 25 L58 27 L54 42" fill="{Y}"/><rect x="60" y="26" width="10" height="16" fill="{L}"/>'
            f'<rect x="24" y="46" width="10" height="18" fill="{Y}"/><rect x="36" y="48" width="8" height="16" fill="{C}"/>'
            f'<rect x="46" y="44" width="8" height="20" fill="{T}"/>'
            f'<rect x="26" y="70" width="22" height="12" rx="2" fill="{L}"/>'),
    "git": (f'<circle cx="38" cy="18" r="9" fill="{K}"/>'
            + limb("M38 30 L34 54", T, 11)
            + limb("M34 54 L24 78 M34 54 L46 72 L54 80", L, 8)
            + limb("M37 36 L26 48 M37 36 L50 44", T, 7)
            + arrow(62, 50, 88, 50)),
    "al": (person(30, 30, 11, T)
           + f'<rect x="56" y="52" width="28" height="24" rx="3" fill="{Y}"/><path d="M70 52 V64" stroke-width="3"/>'
           + arrow(80, 40, 52, 40)),
    "arkadas": (person(30, 38, 11, T) + person(66, 38, 11, C, long_hair=True)
                + f'<path d="M48 22 C42 14 34 22 48 30 C62 22 54 14 48 22 Z" fill="{C}" stroke-width="3"/>'),
    "ogretmen": (f'<rect x="44" y="12" width="44" height="34" rx="4" fill="{T}"/>'
                 f'<path d="M52 24 H78 M52 34 H70" stroke="{W}" stroke-width="3"/>'
                 + person(26, 40, 11, L, long_hair=True)
                 + limb("M36 62 L56 40", Y, 4)),
    "doktor": (person(48, 34, 13, W)
               + f'<path d="M48 60 L42 88 M48 60 L54 88"/>'
               f'<path d="M38 58 Q36 76 48 76 Q60 76 59 64" stroke="{T}" stroke-width="4"/>'
               f'<circle cx="59" cy="62" r="4" fill="{T}"/>'
               f'<rect x="28" y="70" width="10" height="10" rx="2" fill="{C}" stroke-width="2.5"/><path d="M33 72 V78 M30 75 H36" stroke="{W}" stroke-width="2"/>'),
    "pazar": (f'<path d="M20 34 V58 M76 34 V58"/>'
              f'<path d="M12 34 L20 14 H76 L84 34 Z" fill="{W}"/>'
              f'<path d="M20 14 H34 L30 34 H12 Z M48 14 H62 L66 34 H48 Z" fill="{C}"/>'
              f'<path d="M34 14 L30 34 M48 14 V34 M62 14 L66 34" />'
              f'<circle cx="32" cy="52" r="7" fill="{C}"/><circle cx="48" cy="51" r="7" fill="{Y}"/><circle cx="63" cy="52" r="7" fill="{T}"/>'
              f'<rect x="14" y="58" width="68" height="26" rx="3" fill="{Y}"/><path d="M14 68 H82" stroke-width="3"/>'),
    "anne": person(48, 36, 14, C, long_hair=True),
    "eczane": (f'<rect x="16" y="32" width="64" height="52" rx="3" fill="{W}"/>'
               f'<rect x="12" y="22" width="72" height="12" rx="3" fill="{T}"/>'
               f'<rect x="36" y="40" width="24" height="24" rx="4" fill="{C}"/>'
               f'<path d="M48 45 V59 M41 52 H55" stroke="{W}" stroke-width="5"/>'
               f'<rect x="40" y="68" width="16" height="16" rx="2" fill="{Y}"/>'
               f'<rect x="22" y="44" width="8" height="12" rx="2" fill="{L}"/><rect x="66" y="44" width="8" height="12" rx="2" fill="{L}"/>'),
    "odunc": (f'<rect x="32" y="32" width="32" height="32" rx="4" fill="{C}"/><path d="M40 32 V64" />'
              f'<path d="M20 40 A30 30 0 0 1 70 22" stroke-width="5"/><path d="M60 16 L71 22 L64 32" stroke-width="5"/>'
              f'<path d="M76 56 A30 30 0 0 1 26 74" stroke-width="5" stroke="{T}"/><path d="M36 80 L25 74 L32 64" stroke-width="5" stroke="{T}"/>'),
    "sehir": (f'<rect x="10" y="40" width="20" height="46" rx="2" fill="{T}"/>'
              f'<rect x="30" y="16" width="22" height="70" rx="2" fill="{L}"/>'
              f'<rect x="52" y="30" width="18" height="56" rx="2" fill="{Y}"/>'
              f'<rect x="70" y="48" width="18" height="38" rx="2" fill="{C}"/>'
              + "".join(f'<rect x="{x}" y="{y}" width="5" height="5" fill="{W}" stroke-width="2"/>'
                        for x, y in [(15, 48), (22, 48), (15, 60), (22, 60), (36, 24), (44, 24), (36, 36), (44, 36), (36, 48), (44, 48), (36, 60), (44, 60),
                                     (57, 38), (57, 50), (57, 62), (75, 56), (75, 68)])
              + '<path d="M6 86 H90"/>'),
    "hafta": (f'<rect x="12" y="20" width="72" height="64" rx="8" fill="{W}"/>'
              f'<path d="M12 28 Q12 20 20 20 H76 Q84 20 84 28 V38 H12 Z" fill="{C}"/>'
              f'<path d="M30 12 V26 M66 12 V26" stroke-width="5"/>'
              + "".join(f'<circle cx="{21 + i*9}" cy="{56}" r="3.6" fill="{T if i < 5 else Y}" stroke-width="2"/>' for i in range(7))
              + f'<path d="M20 70 H58" stroke-width="3"/>'),
    "mutlu": (f'<circle cx="48" cy="48" r="36" fill="{Y}"/>'
              f'<circle cx="35" cy="40" r="4" fill="{INK}" stroke="none"/><circle cx="61" cy="40" r="4" fill="{INK}" stroke="none"/>'
              f'<circle cx="26" cy="54" r="5" fill="{CL}" stroke="none"/><circle cx="70" cy="54" r="5" fill="{CL}" stroke="none"/>'
              f'<path d="M30 54 Q48 78 66 54 Z" fill="{C}"/>'),
}

EXTRA = {
    "baba": person(48, 36, 14, T) + f'<path d="M40 43 Q44 40 48 43 Q52 40 56 43 Q52 47 48 45 Q44 47 40 43 Z" fill="{H}" stroke-width="2"/>',
    "hastane": (f'<rect x="16" y="30" width="64" height="56" rx="3" fill="{W}"/>'
                f'<rect x="36" y="10" width="24" height="24" rx="4" fill="{C}"/><path d="M48 15 V29 M41 22 H55" stroke="{W}" stroke-width="5"/>'
                + "".join(f'<rect x="{x}" y="{y}" width="10" height="9" rx="2" fill="{T}" stroke-width="3"/>' for x in (23, 43, 63) for y in (42, 56))
                + f'<rect x="40" y="70" width="16" height="16" rx="2" fill="{Y}"/>'),
    "hemsire": (person(48, 38, 13, T, long_hair=True)
                + f'<path d="M34 30 L36 18 H60 L62 30 Z" fill="{W}"/><path d="M48 20 V28 M44 24 H52" stroke="{C}" stroke-width="3"/>'),
    "muayene": (f'<rect x="22" y="16" width="44" height="68" rx="5" fill="{Y}"/><rect x="28" y="24" width="32" height="54" rx="2" fill="{W}"/>'
                f'<rect x="34" y="10" width="20" height="12" rx="3" fill="{L}"/>'
                f'<path d="M34 38 L38 42 L46 34 M34 54 L38 58 L46 50 M50 40 H56 M50 56 H56" stroke-width="3"/>'
                f'<path d="M64 46 Q84 46 82 66 Q80 82 66 80" stroke="{T}" stroke-width="4"/><circle cx="64" cy="80" r="5" fill="{T}"/>'),
    "gece": (f'<path d="M58 14 A34 34 0 1 0 82 62 A26 26 0 1 1 58 14 Z" fill="{Y}"/>'
             f'<path d="M24 18 L26 24 L32 26 L26 28 L24 34 L22 28 L16 26 L22 24 Z" fill="{Y}" stroke-width="2.5"/>'
             f'<path d="M78 22 L79.5 26 L84 27.5 L79.5 29 L78 33 L76.5 29 L72 27.5 L76.5 26 Z" fill="{Y}" stroke-width="2.5"/>'),
    "sabah": (f'<path d="M48 18 V10 M24 30 L18 24 M72 30 L78 24 M14 52 H6 M90 52 H82" stroke="{INK}" stroke-width="5"/>'
              f'<path d="M20 60 A28 28 0 0 1 76 60 Z" fill="{Y}"/>'
              f'<path d="M6 60 H90 V86 H6 Z" fill="{T}"/><path d="M18 72 H40 M54 76 H80" stroke="{W}" stroke-width="3"/>'),
    "hasta": (f'<circle cx="44" cy="50" r="32" fill="{K}"/>'
              f'<path d="M28 44 Q33 40 38 44 M50 44 Q55 40 60 44" stroke-width="3"/>'
              f'<path d="M36 62 Q44 58 52 62" stroke-width="3"/>'
              f'<path d="M56 58 L84 40" stroke-width="10"/><path d="M56 58 L84 40" stroke="{W}" stroke-width="5"/>'
              f'<circle cx="84" cy="40" r="6" fill="{C}"/>'
              f'<path d="M20 22 Q26 14 30 22 Q34 30 28 32" stroke="{T}" stroke-width="3"/>'),
    "su": (f'<path d="M26 18 H70 L64 86 H32 Z" fill="{W}"/>'
           f'<path d="M29.5 44 H66.5 L64 86 H32 Z" fill="{T}"/>'
           f'<path d="M40 54 V72" stroke="{W}" stroke-width="4"/>'),
    "ekmek": (f'<path d="M12 62 Q10 34 48 32 Q86 34 84 62 Q84 76 48 76 Q12 76 12 62 Z" fill="{B}"/>'
              f'<path d="M30 44 L36 58 M46 40 L52 56 M62 42 L68 56" stroke="{Y}" stroke-width="4"/>'),
    "elma": (f'<path d="M48 30 Q30 18 18 34 Q8 54 24 76 Q34 90 48 82 Q62 90 72 76 Q88 54 78 34 Q66 18 48 30 Z" fill="{C}"/>'
             f'<path d="M48 30 Q48 18 54 10"/><path d="M52 22 Q64 8 76 16 Q66 28 52 22 Z" fill="{T}"/>'
             f'<path d="M30 42 Q26 50 28 58" stroke="{W}" stroke-width="4"/>'),
    "araba": (f'<path d="M8 66 V52 Q8 46 16 44 L28 42 L38 28 H64 L76 42 Q88 44 88 54 V66 Z" fill="{C}"/>'
              f'<path d="M34 42 L42 32 H50 V42 Z M56 32 H62 L70 42 H56 Z" fill="{W}"/>'
              f'<circle cx="28" cy="68" r="10" fill="{INK}"/><circle cx="28" cy="68" r="4" fill="{W}" stroke="none"/>'
              f'<circle cx="70" cy="68" r="10" fill="{INK}"/><circle cx="70" cy="68" r="4" fill="{W}" stroke="none"/>'),
    "otobus": (f'<rect x="10" y="20" width="76" height="52" rx="8" fill="{Y}"/>'
               + "".join(f'<rect x="{x}" y="28" width="14" height="16" rx="2" fill="{W}" stroke-width="3"/>' for x in (17, 35, 53))
               + f'<rect x="71" y="28" width="9" height="30" rx="2" fill="{T}" stroke-width="3"/><path d="M10 52 H70" stroke-width="3"/>'
               f'<circle cx="28" cy="74" r="8" fill="{INK}"/><circle cx="68" cy="74" r="8" fill="{INK}"/>'),
    "top": (f'<circle cx="48" cy="48" r="34" fill="{W}"/>'
            f'<path d="M48 14 Q30 48 48 82 Q36 82 24 70 Q14 58 14 48 Q14 30 30 18 Q38 14 48 14 Z" fill="{C}"/>'
            f'<path d="M48 14 Q66 48 48 82 Q62 82 72 72 Q82 62 82 48 Q82 30 66 18 Q58 14 48 14 Z" fill="{T}"/>'
            f'<circle cx="48" cy="48" r="34"/><path d="M14 48 Q48 40 82 48" stroke="{INK}" stroke-width="3"/>'),
    "kedi": (f'<path d="M18 40 L20 12 L40 28 Z M78 40 L76 12 L56 28 Z" fill="{Y}"/>'
             f'<ellipse cx="48" cy="52" rx="34" ry="30" fill="{Y}"/>'
             f'<path d="M24 22 L26 32 M72 22 L70 32" stroke="{C}" stroke-width="3"/>'
             f'<circle cx="36" cy="48" r="4" fill="{INK}" stroke="none"/><circle cx="60" cy="48" r="4" fill="{INK}" stroke="none"/>'
             f'<path d="M44 58 H52 L48 63 Z" fill="{C}" stroke-width="2.5"/><path d="M48 63 Q44 69 40 66 M48 63 Q52 69 56 66" stroke-width="2.5"/>'
             f'<path d="M10 54 L28 58 M10 64 L28 62 M86 54 L68 58 M86 64 L68 62" stroke-width="2.5"/>'),
    "kopek": (f'<ellipse cx="48" cy="50" rx="28" ry="30" fill="{B}"/>'
              f'<path d="M24 30 Q8 34 12 58 Q16 66 24 60 Z M72 30 Q88 34 84 58 Q80 66 72 60 Z" fill="{H}"/>'
              f'<ellipse cx="48" cy="62" rx="14" ry="11" fill="{W}"/>'
              f'<circle cx="38" cy="44" r="4" fill="{INK}" stroke="none"/><circle cx="58" cy="44" r="4" fill="{INK}" stroke="none"/>'
              f'<ellipse cx="48" cy="56" rx="6" ry="4" fill="{INK}"/>'
              f'<path d="M44 70 Q48 80 52 70 Z" fill="{C}" stroke-width="2.5"/>'),
    "masa": (f'<path d="M22 46 V84 M74 46 V84 M30 46 V74 M66 46 V74" stroke-width="6"/>'
             f'<rect x="10" y="36" width="76" height="12" rx="3" fill="{B}"/>'
             f'<rect x="40" y="22" width="14" height="14" rx="2" fill="{T}"/><path d="M54 26 Q60 26 60 30 Q60 34 54 34"/>'),
    "sandalye": (f'<path d="M28 12 V86 M68 52 V86 M28 52 V86" stroke-width="6"/>'
                 f'<rect x="22" y="10" width="14" height="44" rx="4" fill="{T}"/>'
                 f'<rect x="22" y="46" width="52" height="10" rx="3" fill="{T}"/>'),
    "kapi": (f'<rect x="22" y="8" width="52" height="80" rx="4" fill="{W}"/>'
             f'<rect x="28" y="14" width="40" height="74" rx="2" fill="{B}"/>'
             f'<rect x="34" y="22" width="28" height="22" rx="2" stroke-width="3"/><rect x="34" y="52" width="28" height="26" rx="2" stroke-width="3"/>'
             f'<circle cx="60" cy="50" r="4" fill="{Y}"/>'),
    "park": (f'<path d="M30 52 V84" stroke="{INK}" stroke-width="10"/><path d="M30 52 V84" stroke="{B}" stroke-width="5"/>'
             f'<circle cx="30" cy="34" r="22" fill="{T}"/>'
             f'<rect x="50" y="56" width="38" height="8" rx="2" fill="{C}"/><rect x="50" y="68" width="38" height="8" rx="2" fill="{C}"/>'
             f'<path d="M56 76 V86 M82 76 V86"/><path d="M6 86 H90"/>'),
    "canta": (f'<path d="M34 24 Q34 10 48 10 Q62 10 62 24" stroke-width="5"/>'
              f'<rect x="18" y="22" width="60" height="64" rx="12" fill="{C}"/>'
              f'<path d="M18 46 Q18 36 30 36 H66 Q78 36 78 46 V52 H18 Z" fill="{Y}"/>'
              f'<rect x="42" y="48" width="12" height="10" rx="2" fill="{W}" stroke-width="3"/>'
              f'<rect x="30" y="64" width="36" height="14" rx="4" fill="{T}" stroke-width="3"/>'),
    "saat": (f'<circle cx="48" cy="50" r="36" fill="{T}"/><circle cx="48" cy="50" r="28" fill="{W}"/>'
             f'<path d="M48 50 V30 M48 50 L62 58" stroke-width="5"/><circle cx="48" cy="50" r="3" fill="{INK}"/>'
             f'<path d="M48 24 V27 M74 50 H71 M48 76 V73 M22 50 H25" stroke-width="3"/>'),
    "telefon": (f'<rect x="26" y="8" width="44" height="80" rx="9" fill="{L}"/>'
                f'<rect x="32" y="18" width="32" height="54" rx="3" fill="{W}"/>'
                f'<circle cx="48" cy="80" r="3" fill="{INK}" stroke="none"/>'
                f'<rect x="38" y="28" width="20" height="14" rx="3" fill="{T}" stroke-width="2.5"/><path d="M38 52 H58 M38 60 H52" stroke-width="3"/>'),
    "yemek": (f'<circle cx="48" cy="52" r="30" fill="{W}"/><circle cx="48" cy="52" r="20" fill="{Y}"/>'
              f'<circle cx="42" cy="48" r="5" fill="{C}" stroke-width="2.5"/><circle cx="54" cy="56" r="5" fill="{T}" stroke-width="2.5"/>'
              f'<path d="M10 22 V40 M6 22 V34 Q6 40 10 40 Q14 40 14 34 V22 M10 40 V86" stroke-width="4"/>'
              f'<path d="M86 86 V50" stroke-width="4"/><ellipse cx="86" cy="34" rx="6" ry="12" fill="{W}"/>'),
    "uyu": (f'<rect x="8" y="58" width="80" height="16" rx="3" fill="{B}"/><path d="M12 74 V86 M84 74 V86" stroke-width="5"/>'
            f'<rect x="12" y="46" width="22" height="14" rx="6" fill="{W}"/>'
            f'<circle cx="26" cy="44" r="10" fill="{K}"/><path d="M21 44 Q23 46 25 44 M28 44 Q30 46 32 44" stroke-width="2.5"/>'
            f'<path d="M34 50 Q60 40 86 50 V60 H34 Z" fill="{C}"/>'
            f'<path d="M50 14 H60 L50 26 H60 M66 6 H74 L66 16 H74" stroke="{T}" stroke-width="3.5"/>'),
    "oku": person(48, 30, 12, T) + book_open(48, 72, 0.7, Y),
    "yaz": (f'<rect x="14" y="20" width="50" height="66" rx="4" fill="{W}"/>'
            f'<path d="M22 34 H54 M22 46 H54 M22 58 H40" stroke="{T}" stroke-width="3"/>'
            f'<path d="M44 74 L76 26 L86 32 L54 80 Z" fill="{Y}"/><path d="M44 74 L42 88 L54 80 Z" fill="{K}"/>'
            f'<path d="M76 26 L80 20 L90 26 L86 32" fill="{C}"/>'),
    "ver": (person(30, 30, 11, C)
            + f'<rect x="56" y="52" width="28" height="24" rx="3" fill="{Y}"/><path d="M70 52 V64" stroke-width="3"/>'
            + arrow(52, 40, 82, 40, T)),
    "gel": (person(64, 30, 11, Y) + arrow(8, 50, 36, 50, T)
            + f'<path d="M80 40 Q90 30 86 20" stroke-width="5"/>'),
    "otur": (f'<path d="M58 54 V86 M30 54 V86 M30 18 V54" stroke-width="6"/>'
             f'<rect x="24" y="16" width="12" height="40" rx="4" fill="{T}"/><rect x="24" y="50" width="40" height="9" rx="3" fill="{T}"/>'
             f'<circle cx="50" cy="16" r="9" fill="{K}"/>'
             + limb("M48 28 L44 48", C, 11) + limb("M44 48 L66 48 L68 76", L, 8) + limb("M47 34 L60 40", C, 6)),
    "kos": (f'<circle cx="56" cy="16" r="9" fill="{K}"/>'
            + limb("M54 28 L44 52", C, 11)
            + limb("M44 52 L58 64 L52 82 M44 52 L30 66 L16 62", L, 8)
            + limb("M52 34 L66 44 M52 34 L38 32 L30 40", C, 7)
            + f'<path d="M8 30 H22 M4 42 H18 M10 54 H20" stroke="{T}" stroke-width="4"/>'),
}

if __name__ == "__main__":
    out = sys.argv[1]
    os.makedirs(os.path.join(out, "extra"), exist_ok=True)
    for name, body in CORE.items():
        open(os.path.join(out, f"{name}.svg"), "w").write(svg(body))
    for name, body in EXTRA.items():
        open(os.path.join(out, "extra", f"{name}.svg"), "w").write(svg(body))
    print(len(CORE), "temel,", len(EXTRA), "ek sembol")
