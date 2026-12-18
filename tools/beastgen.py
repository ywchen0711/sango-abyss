# 產生 js/beastart.js：10 種新怪物的點陣圖 (巨大 32×32、大型 24×24、中型 20×20)，各兩格走路動畫。
# 用簡單的形狀畫出輪廓，再自動加上亮面、暗面和外框。python tools/beastgen.py
import json, math, os

SHADE = {'a': ('c', 'b'), 'd': ('d', 'D'), 'f': ('f', 'F'), 'k': ('k', 'K')}


class Grid:
    def __init__(s, n):
        s.n = n
        s.g = [['.'] * n for _ in range(n)]

    def px(s, x, y, ch):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < s.n and 0 <= y < s.n:
            s.g[y][x] = ch

    def ell(s, cx, cy, rx, ry, ch, clip=None):
        for y in range(s.n):
            for x in range(s.n):
                if ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1 and (not clip or clip(x, y)):
                    s.g[y][x] = ch

    def rect(s, x0, y0, x1, y1, ch):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                s.px(x, y, ch)

    def line(s, x0, y0, x1, y1, ch, w=1):
        n = int(max(abs(x1 - x0), abs(y1 - y0)) * 2) + 1
        for i in range(n + 1):
            t = i / n
            x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            if w <= 1:
                s.px(x, y, ch)
            else:
                r = w / 2
                for yy in range(int(y - r), int(y + r) + 2):
                    for xx in range(int(x - r), int(x + r) + 2):
                        if (xx + 0.5 - x - 0.5) ** 2 + (yy + 0.5 - y - 0.5) ** 2 <= r * r:
                            s.px(xx, yy, ch)

    def tri(s, a, b, c, ch):
        def side(p, q, r):
            return (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1])
        for y in range(s.n):
            for x in range(s.n):
                p = (x + 0.5, y + 0.5)
                d1, d2, d3 = side(p, a, b), side(p, b, c), side(p, c, a)
                if not ((d1 < 0 or d2 < 0 or d3 < 0) and (d1 > 0 or d2 > 0 or d3 > 0)):
                    s.g[y][x] = ch

    def at(s, x, y):
        return s.g[y][x] if 0 <= x < s.n and 0 <= y < s.n else '.'

    def finish(s):
        g, n = s.g, s.n
        out = [row[:] for row in g]
        # 亮面：左上方是外面；暗面：下方兩格內是外面 (同一種材質才算裡面)
        for y in range(n):
            for x in range(n):
                ch = g[y][x]
                if ch not in SHADE:
                    continue
                hi, lo = SHADE[ch]
                fam = (ch, hi, lo)
                if s.at(x, y + 1) not in fam or s.at(x + 1, y + 2) not in fam:
                    out[y][x] = lo
                elif s.at(x - 1, y - 1) not in fam or s.at(x, y - 1) not in fam:
                    out[y][x] = hi
        # 外框
        for y in range(n):
            for x in range(n):
                if out[y][x] != '.':
                    continue
                if any(0 <= x + dx < n and 0 <= y + dy < n and out[y + dy][x + dx] not in '.O'
                       for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    out[y][x] = 'O'
        return [''.join(r).replace('O', 'o') for r in out]


def golem(t):
    s = Grid(32)
    s.rect(10, 22, 14, 29 - t, 'a'); s.rect(18, 22, 22, 29, 'a')
    s.rect(9, 28 - t, 15, 29 - t, 'a'); s.rect(18, 28, 24, 29, 'a')
    s.rect(4, 12 + t, 8, 22 + t, 'a'); s.ell(6, 24 + t, 3.2, 2.8, 'a')     # 後臂
    s.rect(8, 11, 24, 23, 'a'); s.rect(9, 10, 23, 10, 'a')                 # 身體
    s.rect(17, 3, 26, 9, 'a'); s.rect(19, 10, 24, 10, 'b')                   # 頭、脖子
    s.rect(25, 12 - t, 28, 22 - t, 'a'); s.ell(27, 24 - t, 3.4, 3, 'a')    # 前臂
    s.line(11, 13, 14, 17, 'd'); s.line(14, 17, 13, 21, 'd'); s.line(17, 12, 20, 15, 'd'); s.line(20, 15, 19, 19, 'd')
    s.px(22, 5, 'e'); s.px(23, 5, 'e'); s.px(25, 5, 'e'); s.line(21, 7, 25, 7, 'b')
    s.line(26, 15 - t, 27, 18 - t, 'd')
    return s.finish()


def ogre(t):
    s = Grid(32)
    s.rect(11, 23, 15, 29 - t, 'a'); s.rect(18, 23, 22, 29, 'a')
    s.rect(10, 28 - t, 15, 29 - t, 'f'); s.rect(18, 28, 23, 29, 'f')
    s.rect(5, 13, 8, 22 + t, 'a'); s.ell(6.5, 23 + t, 2.4, 2.2, 'a')
    s.ell(15.5, 17, 9, 8.5, 'a')
    s.ell(17, 20, 5, 4, 'c')
    s.rect(9, 22, 22, 24, 'k')
    s.ell(19, 8, 5.5, 5, 'a')
    s.line(17, 3, 15, 0, 'f', 1); s.line(21, 3, 22, 0, 'f', 1)
    s.ell(21, 7.5, 2.2, 2, 'e'); s.px(22, 7, 'o')
    s.line(18, 11, 23, 11, 'o'); s.px(19, 12, 'f'); s.px(22, 12, 'f')
    s.rect(23, 13, 26, 19, 'a'); s.ell(25, 20, 2.3, 2, 'a')
    hx, hy = (29, 5) if not t else (30, 7)
    s.line(25, 21, hx, hy + 3, 'k', 2); s.ell(hx, hy, 2.6, 3.4, 'k')
    s.px(hx - 2, hy - 2, 'f'); s.px(hx + 2, hy - 1, 'f'); s.px(hx, hy - 4, 'f')
    return s.finish()


def treant(t):
    s = Grid(32)
    s.line(13, 25, 9 - t, 30, 'k', 2); s.line(19, 25, 23 + t, 30, 'k', 2); s.line(16, 25, 16, 30, 'k', 2)
    s.rect(11, 11, 21, 26, 'k')
    s.line(11, 15, 4, 10 + t, 'k', 2); s.line(21, 15, 28, 11 - t, 'k', 2)
    s.ell(16, 8, 12, 6.5, 'a'); s.ell(6, 9, 5, 4.5, 'a'); s.ell(26, 9, 5, 4.5, 'a'); s.ell(16, 3.5, 7, 3.5, 'a')
    s.ell(3.5, 11 + t, 3, 2.5, 'a'); s.ell(28.5, 12 - t, 3, 2.5, 'a')
    s.px(18, 16, 'e'); s.px(19, 16, 'e'); s.px(14, 16, 'e'); s.px(15, 16, 'e')
    s.line(14, 20, 19, 20, 'o'); s.px(13, 23, 'd'); s.px(20, 22, 'd'); s.px(5, 6, 'd'); s.px(24, 4, 'd'); s.px(13, 5, 'd'); s.px(19, 9, 'd')
    return s.finish()


def beetle(t):
    s = Grid(24)
    for i, x in enumerate((6, 10, 14)):
        dx = (1 if (i + t) % 2 else -1)
        s.line(x, 15, x + dx, 18, 'b'); s.line(x + dx, 18, x + dx * 2, 21, 'b')
    s.ell(16.5, 14, 3.5, 3.2, 'd')
    s.line(18, 13, 20, 9, 'f', 2); s.px(21, 8, 'f'); s.px(21, 7, 'f')
    s.ell(10, 12, 8, 6, 'a', clip=lambda x, y: y < 17)
    s.line(10, 6, 10, 16, 'b')
    s.px(19, 14, 'e')
    return s.finish()


def spider(t):
    s = Grid(24)
    for i in range(4):
        bx = 12 + i * 1.2
        k = (i + t) % 2
        s.line(bx, 14, bx - 4 + i * 2.6, 9 + k, 'b'); s.line(bx - 4 + i * 2.6, 9 + k, bx - 6 + i * 4, 21 - k, 'b')
    s.ell(8, 12, 6.5, 5.5, 'a')
    s.ell(16, 14, 3.6, 3, 'a')
    s.px(8, 10, 'd'); s.px(7, 11, 'd'); s.px(8, 11, 'd'); s.px(9, 11, 'd'); s.px(8, 12, 'd'); s.px(8, 13, 'd'); s.px(7, 14, 'd'); s.px(9, 14, 'd'); s.px(8, 14, 'd')
    s.px(18, 13, 'e'); s.px(19, 14, 'e'); s.px(17, 13, 'e')
    s.px(20, 16, 'f'); s.px(19, 17, 'f')
    return s.finish()


def ape(t):
    s = Grid(24)
    s.rect(6, 17, 8, 21 - t, 'a'); s.rect(10, 17, 12, 21, 'a')
    s.rect(5, 21 - t, 8, 21 - t, 'a'); s.rect(10, 21, 13, 21, 'a')
    s.ell(10, 12, 6.5, 6, 'a')
    s.ell(16.5, 8, 4, 3.8, 'a')
    s.ell(18, 9, 2.3, 2.6, 'f'); s.px(19, 7, 'd'); s.px(19, 10, 'd'); s.px(17, 8, 'e'); s.px(19, 8, 'o')
    s.rect(15, 11 + t, 17, 19 + t, 'a'); s.ell(16.5, 20 + t, 2, 1.6, 'a')
    s.rect(4, 11 - t, 5, 15 - t, 'a')
    s.px(5, 9, 'd'); s.px(7, 7, 'd'); s.px(9, 6, 'd')
    return s.finish()


def toad(t):
    s = Grid(24)
    s.ell(6, 18 + t * 0.4, 3.6, 2.6, 'a')
    s.ell(12, 15 - t * 0.6, 9, 6, 'a', clip=lambda x, y: y < 21)
    s.ell(14, 18, 6, 2.6, 'f')
    s.ell(16, 9 - t * 0.6, 2.4, 2.2, 'a'); s.px(16, 8 - t, 'e'); s.px(17, 8 - t, 'o')
    s.line(13, 15 - t, 21, 15 - t, 'o')
    s.rect(17, 18, 19, 21, 'a'); s.rect(16, 21, 20, 21, 'a')
    for x, y in ((7, 11), (10, 10), (5, 14), (9, 14), (12, 12)):
        s.px(x, y - t, 'd')
    return s.finish()


def bat(t):
    s = Grid(20)
    if t == 0:
        s.tri((10, 9), (1, 2), (3, 13), 'b'); s.tri((10, 9), (19, 2), (17, 13), 'b')
        s.line(10, 9, 1, 2, 'a'); s.line(10, 9, 19, 2, 'a')
    else:
        s.tri((10, 9), (1, 15), (4, 7), 'b'); s.tri((10, 9), (19, 15), (16, 7), 'b')
        s.line(10, 9, 1, 15, 'a'); s.line(10, 9, 19, 15, 'a')
    s.ell(10, 10, 2.8, 4, 'a')
    s.ell(11, 6, 2.4, 2.2, 'a'); s.px(10, 3, 'a'); s.px(12, 3, 'a')
    s.px(12, 6, 'e'); s.px(11, 8, 'f')
    s.line(9, 14, 9, 17, 'o'); s.line(11, 14, 11, 17, 'o')
    return s.finish()


def mushroom(t):
    s = Grid(20)
    s.rect(7 - t, 15, 8 - t, 18, 'f'); s.rect(11 + t, 15, 12 + t, 18, 'f')
    s.ell(10, 13, 4, 4.5, 'f')
    s.ell(10, 8 - t * 0.5, 8.5, 6, 'a', clip=lambda x, y: y <= 9 - t)
    s.rect(3, 9 - t, 17, 9 - t, 'b')
    for x, y in ((6, 5), (11, 3), (14, 6), (8, 7)):
        s.ell(x + 0.5, y + 0.5 - t * 0.5, 1.3, 1, 'd')
    s.px(11, 12, 'o'); s.px(13, 12, 'o'); s.px(12, 14, 'o')
    s.line(7, 12, 4, 14 + t, 'f')
    return s.finish()


def slime(t):
    s = Grid(20)
    if t == 0:
        s.ell(10, 13, 7.5, 6, 'a', clip=lambda x, y: y <= 17)
        s.ell(10.5, 6.5, 2, 2, 'a')
    else:
        s.ell(10, 14, 8.5, 5, 'a', clip=lambda x, y: y <= 17)
    s.px(12, 12 + t, 'e'); s.px(14, 12 + t, 'e'); s.px(12, 13 + t, 'o'); s.px(14, 13 + t, 'o')
    s.line(12, 15 + t, 14, 15 + t, 'o')
    s.px(6, 15, 'd'); s.px(8, 16, 'd'); s.px(5, 12, 'd')
    return s.finish()


FORMS = {'golem': golem, 'ogre': ogre, 'treant': treant, 'beetle': beetle, 'spider': spider,
         'ape': ape, 'toad': toad, 'bat': bat, 'mushroom': mushroom, 'slime': slime}

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
data = {k: [f(0), f(1)] for k, f in FORMS.items()}
js = ('/* 由 tools/beastgen.py 產生，不要手改。新怪物的點陣圖 (面向右) */\n'
      '(function (S) {\n  if (!S.SPRITE_DATA) return;\n')
for k, fr in data.items():
    js += '  S.SPRITE_DATA.b_' + k + ' = ' + json.dumps(fr, separators=(',', ':')).replace('],[', '],\n    [') + ';\n'
    js += '  S.ANIMAL_PALETTES.b_' + k + ' = S.mergePal(S.BEAST_BASE, S.BEAST_COLORS[0].pal);\n'
js += '})(window.Sango);\n'
open(os.path.join(root, 'js', 'beastart.js'), 'w', encoding='utf-8', newline='\n').write(js)
for k, fr in data.items():
    print(k)
    print('\n'.join(fr[0]))
