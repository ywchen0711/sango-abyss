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
        return [''.join(r).replace('O', 'o').replace('A', 'a').replace('B', 'b') for r in out]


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


def spider(t):
    s = Grid(32)
    legs = [((12, 16), (6, 9), (2, 20)), ((12, 18), (4, 14), (1, 27)), ((12, 20), (6, 19), (4, 29)), ((13, 21), (10, 24), (9, 30))]
    for side in (0, 1):
        m = (lambda x, y: (x, y)) if side == 0 else (lambda x, y: (31 - x, y))
        for i, (b, k, f) in enumerate(legs):
            u = 1 if (i + t + side) % 2 else 0
            K = m(k[0], k[1] - u); F = m(f[0], f[1] - u)
            s.line(*m(*b), *K, 'A'); s.line(*K, *F, 'A'); s.px(*K, 'c')
    s.ell(16, 10.5, 7.5, 7, 'a')                                # 腹部
    for y, w in ((6, 1), (9, 2), (12, 3)):
        s.line(16 - w, y + 1, 16, y, 'd'); s.line(16, y, 16 + w, y + 1, 'd')
    s.ell(16, 19.5, 5, 4.2, 'a')                                # 頭胸
    for x, y in ((14, 18), (15, 17), (17, 17), (18, 18)):
        s.px(x, y, 'e')
    s.px(13, 19, 'e'); s.px(19, 19, 'e')
    s.line(14, 23, 15, 25, 'f'); s.line(18, 23, 17, 25, 'f')    # 毒牙
    return s.finish()


def beetle(t):
    s = Grid(32)
    legs = [((9, 20), (6, 24), (4, 27)), ((15, 20), (14, 24), (12, 27)), ((21, 20), (24, 24), (26, 27))]
    for i, (b, k, f) in enumerate(legs):
        sh = 1 if (i + t) % 2 else -1
        s.line(*b, k[0] + sh, k[1], 'B'); s.line(k[0] + sh, k[1], f[0] + sh, f[1], 'B'); s.px(f[0] + sh + 1, f[1], 'B')
    s.ell(13, 15, 10.5, 8.5, 'a', clip=lambda x, y: y <= 20)    # 圓頂翅鞘
    s.rect(4, 19, 22, 20, 'b')
    s.line(5, 10, 8, 8, 'c'); s.line(8, 8, 14, 7, 'c'); s.line(6, 11, 8, 10, 'c')   # 光澤
    s.line(3, 16, 23, 16, 'b')
    s.ell(23.5, 15.5, 4.8, 4.8, 'a')                            # 前胸
    pts = ((27, 18), (28, 15), (29, 12), (29, 9), (28, 7), (26, 6))
    for a_, b_ in zip(pts, pts[1:]):
        s.line(*a_, *b_, 'A'); s.line(a_[0] + 1, a_[1], b_[0] + 1, b_[1], 'A')    # 大角
    s.px(25, 6, 'A'); s.line(24, 11, 25, 10, 'A')
    s.ell(28, 19, 3, 2.8, 'b')
    s.px(29, 19, 'e')
    return s.finish()


def ape(t):
    s = Grid(32)
    s.rect(10, 23, 13, 29, 'a'); s.rect(18, 23, 21, 29, 'a')    # 腿
    s.rect(9, 29, 13, 29, 'b'); s.rect(18, 29, 22, 29, 'b')
    a1, a2 = (t, -t)
    s.rect(4, 14 + a1, 8, 25 + a1, 'a'); s.ell(6, 26.5 + a1, 2.8, 2.2, 'a')     # 手臂垂到地上
    s.rect(23, 14 + a2, 27, 25 + a2, 'a'); s.ell(25, 26.5 + a2, 2.8, 2.2, 'a')
    s.ell(16, 18, 8, 7.5, 'a')                                  # 胸、肚
    s.ell(9, 13, 4.5, 4, 'a'); s.ell(23, 13, 4.5, 4, 'a')       # 肩膀
    s.ell(16, 20, 4.5, 4.5, 'f')                                # 肚皮
    s.ell(16, 8, 5.2, 5, 'a')                                   # 頭
    s.line(12, 6, 20, 6, 'b')                                   # 眉骨
    s.px(14, 7, 'e'); s.px(18, 7, 'e')
    s.rect(15, 7, 17, 11, 'd'); s.px(16, 6, 'd')                # 紅色長鼻
    s.line(14, 9, 14, 11, 'D'); s.line(18, 9, 18, 11, 'D')      # 藍色頰紋
    s.px(13, 10, 'f'); s.px(19, 10, 'f')
    s.line(15, 12, 17, 12, 'o')
    s.line(13, 3, 16, 2, 'c'); s.line(16, 2, 19, 3, 'c')        # 頭頂毛
    return s.finish()


def toad(t):
    s = Grid(32)
    up = t
    s.ell(9, 23 - up, 6, 4.5, 'a')                               # 後腿 (大腿)
    s.rect(3, 27, 12, 28, 'a'); s.px(2, 28, 'a'); s.px(13, 28, 'a')
    s.ell(15, 20 - up, 11, 7.5, 'a', clip=lambda x, y: y <= 26)  # 身體
    s.ell(19, 24 - up, 7, 3, 'f', clip=lambda x, y: y <= 26)     # 肚子
    s.ell(21, 12 - up, 3.6, 3.4, 'a')                            # 凸眼
    s.ell(21.5, 12 - up, 2, 2, 'e'); s.px(22, 12 - up, 'o'); s.px(21, 11 - up, 'o')
    s.line(18, 20 - up, 22, 21 - up, 'o'); s.line(22, 21 - up, 26, 20 - up, 'o')   # 大嘴
    s.px(26, 17 - up, 'o')                                       # 鼻孔
    s.line(23, 23, 24, 28, 'A'); s.line(24, 23, 25, 28, 'A'); s.rect(23, 28, 27, 28, 'A')   # 前腳
    for x, y in ((8, 16), (12, 14), (6, 20), (11, 18), (15, 15), (16, 18), (9, 13)):
        s.px(x, y - up, 'd'); s.px(x + 1, y - up, 'D')
    return s.finish()


def bat(t):
    s = Grid(24)
    sh = (10, 11); bot = (11, 15)
    if t == 0:
        wrist, tips = (5, 3), [(0, 5), (1, 10), (4, 14)]
    else:
        wrist, tips = (4, 12), [(0, 17), (3, 20), (7, 19)]
    for side in (0, 1):
        m = (lambda p: p) if side == 0 else (lambda p: (23 - p[0], p[1]))
        S0, B0, W0 = m(sh), m(bot), m(wrist)
        T = [m(p) for p in tips]
        s.tri(S0, W0, T[0], 'B'); s.tri(S0, T[0], T[1], 'B'); s.tri(S0, T[1], T[2], 'B'); s.tri(S0, T[2], B0, 'B')
        for a_, b_ in zip(T, T[1:] + [B0]):                    # 翼膜下緣的弧形缺口
            cx, cy = (a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2
            dx, dy = cx - S0[0], cy - S0[1]; L = (dx * dx + dy * dy) ** 0.5 or 1
            s.ell(cx + dx / L * 1.4, cy + dy / L * 1.4, 1.6, 1.6, '.')
        s.line(*S0, *W0, 'A'); [s.line(*W0, *p, 'A') for p in T]
        s.px(W0[0], W0[1] - 1, 'f')                            # 翼爪
    s.ell(12, 13, 3, 4.5, 'a')                                  # 身體
    s.ell(12, 7.5, 3.2, 2.8, 'a')                               # 頭
    s.tri((9, 7), (9.5, 1.5), (11.5, 5.5), 'a'); s.tri((15, 7), (14.5, 1.5), (12.5, 5.5), 'a')
    s.px(10, 4, 'd'); s.px(14, 4, 'd')
    s.px(11, 7, 'e'); s.px(13, 7, 'e'); s.px(11, 9, 'f'); s.px(13, 9, 'f')
    s.line(11, 17, 11, 19, 'B'); s.line(13, 17, 13, 19, 'B')
    return s.finish()


def mushroom(t):
    s = Grid(24)
    s.rect(8 - t, 19, 10 - t, 22, 'f'); s.rect(7 - t, 22, 10 - t, 22, 'f')   # 腳
    s.rect(13 + t, 19, 15 + t, 22, 'f'); s.rect(13 + t, 22, 16 + t, 22, 'f')
    s.ell(12, 16, 4.8, 5, 'f')                                   # 菌柄身體
    s.line(8, 15, 4, 18 + t, 'f'); s.line(16, 15, 20, 17 - t, 'f')  # 手
    cy = 9 - t * 0.5
    s.ell(12, cy, 10.5, 7, 'a', clip=lambda x, y: y <= cy + 1.5)    # 菌傘
    s.rect(3, int(cy + 2), 21, int(cy + 2), 'F')                     # 菌褶
    s.rect(6, int(cy + 3), 18, int(cy + 3), 'F')
    for x, y, r in ((7, 5, 1.6), (13, 3.5, 1.4), (17, 7, 1.5), (10, 8, 1.1), (4, 9, 0.9)):
        s.ell(x, y + cy - 9, r, r * 0.9, 'd')                        # 斑點
    s.px(13, 15, 'o'); s.px(15, 15, 'o'); s.line(13, 17, 15, 17, 'o'); s.px(12, 16, 'D'); s.px(16, 16, 'D')
    return s.finish()


def slime(t):
    s = Grid(24)
    if t == 0:
        s.ell(12, 15, 9, 7.5, 'a', clip=lambda x, y: y <= 21)
        s.ell(12.5, 7.5, 2.6, 2.6, 'a'); s.ell(12, 5, 1.4, 1.6, 'a')
    else:
        s.ell(12, 16.5, 10.5, 6, 'a', clip=lambda x, y: y <= 21)
    s.rect(4, 21, 20, 21, 'b') if t == 0 else s.rect(2, 21, 22, 21, 'b')
    s.line(6, 12 + t * 2, 8, 10 + t * 2, 'c'); s.line(8, 10 + t * 2, 10, 9 + t * 2, 'c'); s.px(6, 13 + t * 2, 'c')   # 反光
    s.ell(7, 18, 1.4, 1.2, 'd'); s.ell(16, 19, 1, 1, 'd'); s.px(10, 19, 'd')   # 體內泡泡
    y = 14 + t * 2
    s.rect(13, y, 14, y + 1, 'o'); s.rect(17, y, 18, y + 1, 'o'); s.px(13, y, 'e'); s.px(17, y, 'e')
    s.line(14, y + 3, 17, y + 3, 'o')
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
