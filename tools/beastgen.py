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
        # 陰影只看上下 (左右對稱的臉不會一邊亮一邊暗)；左右只在外輪廓加一點亮邊/暗邊
        for y in range(n):
            for x in range(n):
                ch = g[y][x]
                if ch not in SHADE:
                    continue
                hi, lo = SHADE[ch]
                fam = (ch, hi, lo)
                if s.at(x, y + 1) == '.' or (s.at(x, y + 1) in 'adfkABDFK' and s.at(x, y + 1) not in fam) or s.at(x, y + 2) == '.':
                    out[y][x] = lo
                elif s.at(x, y - 1) == '.':
                    out[y][x] = hi
                elif s.at(x + 1, y) == '.':
                    out[y][x] = lo
                elif s.at(x - 1, y) == '.':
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

    # 左右對稱：畫左邊，右邊自動照鏡子 (x ↔ n-1-x)
    def P(s, x, y, ch):
        s.px(x, y, ch); s.px(s.n - 1 - x, y, ch)

    def R(s, x0, y0, x1, y1, ch):
        s.rect(x0, y0, x1, y1, ch); s.rect(s.n - 1 - x1, y0, s.n - 1 - x0, y1, ch)

    def L(s, x0, y0, x1, y1, ch, w=1):
        s.line(x0, y0, x1, y1, ch, w); s.line(s.n - 1 - x0, y0, s.n - 1 - x1, y1, ch, w)

    def E(s, cx, cy, rx, ry, ch):
        s.ell(cx, cy, rx, ry, ch); s.ell(s.n - cx, cy, rx, ry, ch)

    # 兇眼：紅色發光、中心黃色，眉毛往中間壓下來 (左眼左上角在 (x, y)，右眼自動對稱)
    def angry(s, x, y, w=3):
        s.P(x - 1, y - 1, 'p'); s.P(x, y - 1, 'p')
        for i in range(1, w): s.P(x + i, y - 1 + (1 if i >= w - 1 else 0), 'p')
        for i in range(w - 1): s.P(x + i, y, 'r')
        for i in range(w): s.P(x + i, y + 1, 'r')
        s.P(x + 1, y + 1, 'y')

    # 獠牙大嘴：黑色嘴巴，上下交錯的白牙
    def fangs(s, x0, y, h=2):
        s.R(x0, y, s.n // 2 - 1, y + h - 1, 'p')
        for x in range(x0, s.n // 2, 2): s.P(x, y, 'w')
        for x in range(x0 + 1, s.n // 2, 2): s.P(x, y + h - 1, 'w')


def golem(t):                                    # 岩石巨人 (正面)
    s = Grid(32)
    s.rect(9, 22, 14, 29 - t, 'a'); s.rect(8, 28 - t, 14, 29 - t, 'a')      # 腿 (走路時一高一低)
    s.rect(17, 22, 22, 29, 'a'); s.rect(17, 28, 23, 29, 'a')
    s.rect(7, 10, 24, 23, 'a'); s.rect(8, 9, 23, 9, 'a')                     # 身體
    s.E(6.5, 12, 4, 3.5, 'a')                                                # 肩膀的大石頭
    s.rect(2, 13 + t, 6, 22 + t, 'a'); s.ell(4.5, 24 + t, 3.2, 2.8, 'a')     # 手臂、拳頭
    s.rect(25, 13 - t, 29, 22 - t, 'a'); s.ell(27.5, 24 - t, 3.2, 2.8, 'a')
    s.rect(11, 2, 20, 9, 'a')                                                # 頭
    s.angry(12, 5)                                                           # 發光的兇眼
    s.R(13, 8, 15, 8, 'p'); s.P(14, 8, 'r'); s.P(15, 9, 'p')                 # 裂開的嘴，裡面透出火光
    s.L(10, 13, 12, 17, 'd'); s.L(12, 17, 11, 21, 'd')                       # 裂縫裡的光
    s.R(15, 14, 15, 17, 'd'); s.R(14, 15, 14, 16, 'd')
    return s.finish()


def ogre(t):                                     # 食人魔 (正面，右手舉著狼牙棒)
    s = Grid(32)
    s.rect(10, 23, 14, 29 - t, 'a'); s.rect(9, 28 - t, 14, 29 - t, 'f')
    s.rect(17, 23, 21, 29, 'a'); s.rect(17, 28, 22, 29, 'f')
    s.ell(16, 17, 9.5, 8.5, 'a')                                             # 大肚子
    s.ell(16, 19, 5, 4, 'c')
    s.rect(9, 22, 22, 24, 'k')                                               # 腰布
    s.rect(4, 13, 7, 22 + t, 'a'); s.ell(5.5, 23 + t, 2.4, 2.2, 'a')         # 左手垂著
    s.rect(24, 12, 27, 18, 'a'); s.ell(26, 19, 2.4, 2.2, 'a')                # 右手握棒
    hx, hy = (28, 4) if not t else (29, 6)
    s.line(26, 20, hx, hy + 3, 'k', 2); s.ell(hx, hy, 2.6, 3.4, 'k')
    s.px(hx - 2, hy - 2, 'f'); s.px(hx + 2, hy - 1, 'f'); s.px(hx, hy - 4, 'f')
    s.ell(16, 8, 6, 5.5, 'a')                                                # 頭
    s.L(12, 4, 10, 0, 'f')                                                   # 角
    s.angry(12, 7)                                                           # 兇眼
    s.R(15, 9, 15, 9, 'b')                                                   # 鼻子
    s.fangs(13, 11, 1); s.P(13, 10, 'w')                                     # 嘴、往上翹的獠牙
    return s.finish()


def treant(t):
    s = Grid(32)
    s.line(13, 25, 9 - t, 30, 'k', 2); s.line(18, 25, 22 + t, 30, 'k', 2); s.rect(15, 25, 16, 30, 'k')
    s.rect(11, 11, 20, 26, 'k')
    s.line(11, 15, 4, 10 + t, 'k', 2); s.line(20, 15, 27, 10 - t, 'k', 2)
    s.ell(16, 8, 12, 6.5, 'a'); s.E(6, 9, 5, 4.5, 'a'); s.ell(16, 3.5, 7, 3.5, 'a')
    s.ell(3.5, 11 + t, 3, 2.5, 'a'); s.ell(28.5, 11 - t, 3, 2.5, 'a')
    s.angry(12, 16)                                                          # 樹洞裡發光的兇眼
    s.R(13, 20, 15, 22, 'p'); s.P(13, 20, 'f'); s.P(15, 20, 'f'); s.P(14, 22, 'f'); s.P(12, 21, 'p')   # 裂開的樹洞大嘴、木頭尖牙
    s.P(12, 23, 'K'); s.P(5, 6, 'd'); s.P(12, 5, 'd'); s.P(10, 9, 'd')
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
    s.R(13, 5, 15, 5, 'e'); s.R(12, 6, 15, 9, 'e'); s.R(13, 10, 15, 10, 'e')    # 背上的骷髏斑紋
    s.R(13, 7, 14, 8, 'p'); s.P(15, 9, 'p'); s.P(14, 11, 'e'); s.P(15, 10, 'p')
    s.ell(16, 19.5, 5, 4.2, 'a')                                # 頭胸
    s.R(14, 17, 15, 17, 'r'); s.P(15, 17, 'y'); s.P(13, 18, 'r'); s.P(12, 19, 'r')   # 八隻紅眼
    s.L(14, 23, 15, 25, 'w'); s.P(15, 26, 'd')                  # 毒牙、滴下的毒液
    return s.finish()


def beetle(t):                                   # 鐵甲蟹 (正面：兩隻大螯、眼柄、六隻腳)；id 沿用 beetle 以免舊存檔對不上
    s = Grid(32)
    legs = [((8, 20), (3, 21), (1, 26)), ((9, 22), (4, 25), (3, 30)), ((11, 24), (8, 27), (7, 31))]
    for side in (0, 1):
        m = (lambda x, y: (x, y)) if side == 0 else (lambda x, y: (31 - x, y))
        for i, (b0, k, f) in enumerate(legs):
            u = 1 if (i + t + side) % 2 else 0
            K = m(k[0], k[1] - u); F = m(f[0], f[1] - u)
            s.line(*m(*b0), *K, 'B', 2 if i < 2 else 1); s.line(*K, *F, 'B'); s.px(*F, 'B')
    s.ell(16, 20, 10.5, 6.5, 'a')                               # 殼
    s.L(9, 16, 6, 12, 'a', 2)                                   # 手臂
    s.E(5.5, 8.5, 4.5, 4.2, 'a')                                # 大螯
    if t == 0:
        s.L(1, 5, 5, 8, '.'); s.L(1, 6, 5, 9, '.')              # 螯張開
    else:
        s.L(2, 6, 5, 8, 'b')                                    # 螯夾起來
    s.R(13, 11, 13, 15, 'A')                                    # 眼柄
    s.E(13.5, 9.5, 2, 2, 'r'); s.R(13, 9, 13, 10, 'p'); s.P(12, 9, 'y')   # 紅眼、直瞳孔
    s.L(11, 7, 14, 8, 'p')                                      # 怒眉
    s.fangs(12, 20)                                             # 獠牙大嘴
    for x, y in ((8, 14), (10, 13), (12, 13)): s.P(x, y, 'a'); s.P(x, y - 1, 'a')   # 殼上的尖刺
    s.P(9, 17, 'd'); s.P(8, 22, 'd')                            # 殼上的斑點
    s.R(10, 25, 15, 25, 'b')                                    # 殼的下緣
    return s.finish()


def ape(t):                                      # 大猩猩 (正面)
    s = Grid(32)
    s.R(10, 23, 13, 29, 'a'); s.R(9, 29, 13, 29, 'b')           # 腿
    a1, a2 = (t, -t)
    s.rect(4, 14 + a1, 8, 25 + a1, 'a'); s.ell(6.5, 26.5 + a1, 2.8, 2.2, 'a')     # 手臂垂到地上
    s.rect(23, 14 + a2, 27, 25 + a2, 'a'); s.ell(25.5, 26.5 + a2, 2.8, 2.2, 'a')
    s.ell(16, 18, 8, 7.5, 'a')                                  # 胸、肚
    s.E(9, 13, 4.5, 4, 'a')                                     # 肩膀
    s.ell(16, 20, 4.5, 4.5, 'f')                                # 肚皮
    s.ell(16, 8, 5.2, 5, 'a')                                   # 頭
    s.ell(16, 9.5, 4.2, 3, 'F')                                 # 臉 (深色皮膚)
    s.angry(12, 7)                                              # 兇眼
    s.P(15, 9, 'F')                                             # 鼻孔
    s.fangs(14, 11, 1); s.P(14, 12, 'w')                        # 咆哮的嘴、獠牙
    s.L(13, 3, 15, 2, 'c')                                      # 頭頂毛
    return s.finish()


def toad(t):                                     # 大蟾蜍 (正面)
    s = Grid(32)
    up = t
    s.E(5, 23 - up, 4, 4, 'a')                                   # 後腿
    s.R(2, 27, 8, 28, 'a')
    s.ell(16, 20 - up, 12, 7.5, 'a', clip=lambda x, y: y <= 26)  # 身體
    s.ell(16, 23 - up, 7, 3.5, 'f', clip=lambda x, y: y <= 26)   # 肚子
    s.E(10, 12 - up, 3.6, 3.4, 'a')                              # 凸眼
    s.E(10, 12 - up, 2, 2, 'r'); s.P(9, 11 - up, 'y'); s.R(10, 11 - up, 10, 13 - up, 'p')   # 紅眼、蛇一樣的直瞳孔
    s.L(6, 9 - up, 12, 11 - up, 'p')                             # 怒眉
    s.P(14, 15 - up, 'o')                                        # 鼻孔
    s.fangs(9, 18 - up); s.P(8, 17 - up, 'p')                    # 獠牙大嘴
    for x in (11, 13): s.P(x, 13 - up, 'a'); s.P(x, 12 - up, 'a')   # 背上的肉刺
    s.R(11, 26, 13, 28, 'A')                                     # 前腳
    for x, y in ((8, 16), (6, 20), (11, 22), (12, 14)):
        s.P(x, y - up, 'd')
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
    s.P(10, 4, 'd')
    s.P(10, 7, 'r'); s.P(11, 7, 'y'); s.P(10, 6, 'p'); s.P(11, 6, 'p')   # 紅眼、怒眉
    s.R(10, 9, 11, 9, 'p'); s.P(11, 10, 'w'); s.P(10, 9, 'w')          # 張開的嘴、尖牙
    s.P(10, 17, 'B'); s.P(10, 18, 'B')
    return s.finish()


def mushroom(t):
    s = Grid(24)
    s.rect(8 - t, 19, 10 - t, 22, 'f'); s.rect(7 - t, 22, 10 - t, 22, 'f')   # 腳
    s.rect(13 + t, 19, 15 + t, 22, 'f'); s.rect(13 + t, 22, 16 + t, 22, 'f')
    s.ell(12, 16, 4.8, 5, 'f')                                   # 菌柄身體
    s.line(8, 15, 4, 18 + t, 'f'); s.line(15, 15, 19, 18 - t, 'f')  # 手
    cy = 9 - t * 0.5
    s.ell(12, cy, 10.5, 7, 'a', clip=lambda x, y: y <= cy + 1.5)    # 菌傘
    s.R(3, int(cy + 2), 11, int(cy + 2), 'F')                        # 菌褶
    s.R(6, int(cy + 3), 11, int(cy + 3), 'F')
    for x, y, r in ((7, 5, 1.6), (12, 3.5, 1.4), (17, 7, 1.5), (10, 8, 1.1), (4, 9, 0.9)):
        s.ell(x, y + cy - 9, r, r * 0.9, 'd')                        # 斑點
    s.angry(8, 14)                                                   # 兇眼
    s.fangs(8, 17)                                                   # 獠牙大嘴
    return s.finish()


def slime(t):
    s = Grid(24)
    if t == 0:
        s.ell(12, 15, 9, 7.5, 'a', clip=lambda x, y: y <= 21)
        s.ell(12, 7.5, 2.6, 2.6, 'a'); s.ell(12, 5, 1.4, 1.6, 'a')
    else:
        s.ell(12, 16.5, 10.5, 6, 'a', clip=lambda x, y: y <= 21)
    s.rect(4, 21, 19, 21, 'b') if t == 0 else s.rect(2, 21, 21, 21, 'b')
    s.line(5, 12 + t * 2, 7, 10 + t * 2, 'c'); s.line(7, 10 + t * 2, 9, 9 + t * 2, 'c')   # 反光
    s.E(6, 18.5, 1.2, 1.1, 'd'); s.P(9, 19, 'd')                     # 體內泡泡
    y = 14 + t * 2
    s.angry(6, y)                                                    # 兇眼
    s.fangs(7, y + 3)                                                # 獠牙大嘴
    return s.finish()


FORMS = {'golem': golem, 'ogre': ogre, 'treant': treant, 'beetle': beetle, 'spider': spider,
         'ape': ape, 'toad': toad, 'bat': bat, 'mushroom': mushroom, 'slime': slime}

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
data = {k: [f(0), f(1)] for k, f in FORMS.items()}
js = ('/* 由 tools/beastgen.py 產生，不要手改。新怪物的點陣圖 (正面、五官左右對稱) */\n'
      '(function (S) {\n  if (!S.SPRITE_DATA) return;\n')
for k, fr in data.items():
    js += '  S.SPRITE_DATA.b_' + k + ' = ' + json.dumps(fr, separators=(',', ':')).replace('],[', '],\n    [') + ';\n'
    js += '  S.ANIMAL_PALETTES.b_' + k + ' = S.mergePal(S.BEAST_BASE, S.BEAST_COLORS[0].pal);\n'
js += '})(window.Sango);\n'
open(os.path.join(root, 'js', 'beastart.js'), 'w', encoding='utf-8', newline='\n').write(js)
for k, fr in data.items():
    print(k)
    print('\n'.join(fr[0]))
