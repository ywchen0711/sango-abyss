# 新怪物點陣圖 v2：側面 (面向右)、天然材質色、自動光影、每個材質自己的深色外框。
# 用部位 (身體、頭、近側的腳、遠側的腳…) 組出來，再自動上光影：光從左上來，上緣亮、下緣和右緣暗，
# 前面的部位會在後面的部位上投影，遠側的腳整體暗一階。四種顏色 (赤蒼碧紫) 只換「點綴色」材質。
# 輸出 js/beastart.js；python tools/beastgen.py [preview.png]
# 規則 (要畫新的形體也照這個)：面向右的側面 (螃蟹、蝙蝠例外用正面)；天然材質色，點綴色只用在花紋、腰布、晶刺這類小地方；
# 巨大 32 格、大型 24 格、中型 20 格 (跟人物每格的像素密度差不多)；不要紅眼獠牙，眼睛一兩個低調的像素就好。
import colorsys, json, math, os, sys

# ---------- 顏色 ----------
def h2rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def rgb2h(c): return '#%02x%02x%02x' % tuple(max(0, min(255, round(v * 255))) for v in c)

def shift(hexc, dl, ds=0.0, toward=None, amt=0.0):
    r, g, b = h2rgb(hexc)
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    if toward is not None and s > 0.05:
        d = ((toward - h + 0.5) % 1.0) - 0.5
        h = (h + d * amt) % 1.0
    l = max(0.0, min(1.0, l * dl)); s = max(0.0, min(1.0, s * (1 + ds)))
    return rgb2h(colorsys.hls_to_rgb(h, l, s))

def ramp(base):
    """4 階 (暗、陰、中、亮) + 外框；暗部偏冷、亮部偏暖，亮部不會發白"""
    dark = shift(base, 0.52, 0.1, 0.68, 0.10)
    shade = shift(base, 0.76, 0.05, 0.68, 0.05)
    light = shift(base, 1.2, -0.05, 0.11, 0.06)
    r, g, b = h2rgb(light)
    if max(r, g, b) > 0.86: light = shift(light, 0.86 / max(r, g, b))
    out = shift(base, 0.28, -0.1, 0.70, 0.12)
    return [dark, shade, base, light, out]

# 材質字元：每個材質 4 階 + 外框
# (避開舊的調色盤字元 o a b c d D e，免得被每隻怪自己的 pal 蓋掉)
SLOTS = ['ABCEF', 'GHIJK', 'LMNPQ', 'RSTUV', 'WXYZh', 'ijklm', 'npqrs']
ACC = 'vwxyu'                       # 點綴色 (依顏色變體)
ACCENTS = {'Red': '#a84a34', 'Blue': '#4a76a8', 'Green': '#64904a', 'Purple': '#7e56a0'}
EYE = 'g'                           # 眼睛 (低調的琥珀色)

def H(x, y): return ((x * 374761393 + y * 668265263) ^ (x * y * 2246822519)) & 0xffffffff

class Sprite:
    def __init__(s, n, mats):
        """mats: {'name': ('#base', 'tex')}；'acc' 是點綴色"""
        s.n = n; s.parts = []; s.details = {}
        s.mats = {}; s.letters = {}
        i = 0
        for k, (base, tex) in mats.items():
            s.mats[k] = {'tex': tex, 'ramp': ramp(base), 'L': SLOTS[i]}; i += 1
        s.mats['acc'] = {'tex': None, 'ramp': None, 'L': ACC}

    # ---- 形狀 (回傳格子集合) ----
    def _ell(s, cx, cy, rx, ry, rot=0.0):
        out = set(); c, sn = math.cos(rot), math.sin(rot)
        for y in range(s.n):
            for x in range(s.n):
                dx, dy = x + 0.5 - cx, y + 0.5 - cy
                u, v = dx * c + dy * sn, -dx * sn + dy * c
                if (u / rx) ** 2 + (v / ry) ** 2 <= 1: out.add((x, y))
        return out
    def _limb(s, pts):
        """pts: [(x, y, r), ...] 一串關節，半徑漸變的管子"""
        out = set()
        for (x0, y0, r0), (x1, y1, r1) in zip(pts, pts[1:]):
            L = max(1e-6, math.hypot(x1 - x0, y1 - y0))
            for y in range(s.n):
                for x in range(s.n):
                    px, py = x + 0.5, y + 0.5
                    t = max(0, min(1, ((px - x0) * (x1 - x0) + (py - y0) * (y1 - y0)) / (L * L)))
                    r = r0 + (r1 - r0) * t
                    if math.hypot(px - (x0 + (x1 - x0) * t), py - (y0 + (y1 - y0) * t)) <= r: out.add((x, y))
        return out
    def _poly(s, pts):
        out = set(); n = len(pts)
        for y in range(s.n):
            for x in range(s.n):
                px, py, ins = x + 0.5, y + 0.5, False
                for i in range(n):
                    (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
                    if (ay > py) != (by > py) and px < ax + (py - ay) * (bx - ax) / (by - ay): ins = not ins
                if ins: out.add((x, y))
        return out

    def part(s, mat, cells, back=False, flat=False, sep=False):
        s.parts.append({'m': mat, 'cells': set(cells), 'back': back, 'flat': flat, 'sep': sep}); return len(s.parts) - 1
    def ell(s, mat, cx, cy, rx, ry, rot=0.0, **k): return s.part(mat, s._ell(cx, cy, rx, ry, rot), **k)
    def limb(s, mat, pts, **k): k.setdefault('sep', True); return s.part(mat, s._limb(pts), **k)
    def poly(s, mat, pts, **k): return s.part(mat, s._poly(pts), **k)
    def union(s, mat, *sets, **k):
        c = set()
        for x in sets: c |= x
        return s.part(mat, c, **k)
    def px(s, x, y, ch): s.details[(int(x), int(y))] = ch
    def eye(s, x, y): s.px(x, y, EYE)

    # ---- 上色 ----
    def render(s):
        n = s.n
        owner = {}
        for i, p in enumerate(s.parts):
            for c in p['cells']:
                if 0 <= c[0] < n and 0 <= c[1] < n: owner[c] = i
        lv = {}
        for (x, y), i in owner.items():
            p = s.parts[i]; M = p['cells']
            ys = [c[1] for c in M]; top, bot = min(ys), max(ys); hgt = bot - top + 1
            if p['flat']: l = 2
            else:
                l = 2
                if (x, y - 1) not in M or ((x - 1, y) not in M and (x - 1, y - 1) not in M): l = 3
                if (x, y + 1) not in M: l = 1
                elif hgt >= 7 and (x, y + 2) not in M: l = 1
                elif (x + 1, y) not in M and l == 2: l = 1
                elif hgt >= 6 and y >= top + hgt * 0.68 and l == 2: l = 1
                tex = s.mats[p['m']]['tex']
                if tex == 'fur' and l >= 2 and H(x, y) % 6 == 0: l -= 1
                if tex == 'fur' and l == 2 and H(x + 7, y) % 11 == 0: l = 3
                if tex == 'scale' and l >= 2 and (x + (y // 2) * 2) % 4 == 0 and y % 2 == 0: l -= 1
                if tex == 'stone' and l >= 1 and H(x, y) % 9 == 0: l -= 1
                if tex == 'chitin' and l == 2 and (x - y) % 5 == 0: l = 3
                if tex == 'bark' and l >= 2 and (x % 3 == 0 or H(x, y) % 7 == 0): l -= 1
            # 前面的部位投影、交界加深
            up = owner.get((x, y - 1))
            if up is not None and up > i and not s.parts[up]['flat']: l = min(l, 1)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                o = owner.get((x + dx, y + dy))
                if o is not None and o > i:
                    l = 0 if (s.parts[o]['m'] != p['m'] or s.parts[o]['sep']) else min(l, 1)
            if p['back']: l = max(0, l - 1)
            lv[(x, y)] = l
        grid = [['.'] * n for _ in range(n)]
        for (x, y), i in owner.items():
            grid[y][x] = s.mats[s.parts[i]['m']]['L'][lv[(x, y)]]
        for (x, y), ch in s.details.items():
            if 0 <= x < n and 0 <= y < n: grid[y][x] = ch
        # 外框：用隔壁材質的外框色 (腳底那一排也是)
        out = [r[:] for r in grid]
        for y in range(n):
            for x in range(n):
                if grid[y][x] != '.': continue
                best = None
                for dx, dy in ((0, -1), (-1, 0), (1, 0), (0, 1)):
                    xx, yy = x + dx, y + dy
                    if 0 <= xx < n and 0 <= yy < n and (xx, yy) in owner:
                        m = s.parts[owner[(xx, yy)]]['m']; best = best or m
                if best: out[y][x] = s.mats[best]['L'][4]
        return [''.join(r) for r in out]

    def palette(s):
        pal = {EYE: '#c8a050'}
        for k, m in s.mats.items():
            if m['ramp']:
                for j, ch in enumerate(m['L']): pal[ch] = m['ramp'][j]
        return pal

# ======================= 形體 =======================
# 地面在最下面第 2 排 (留一排給外框)

def ogre(t):                                   # 蠻角魔：駝背的巨人，拖著狼牙棒，彎角，腰布是點綴色
    s = Sprite(32, {'skin': ('#76704f', None), 'leather': ('#4e3a2a', None), 'wood': ('#6a4a2e', None), 'bone': ('#c8bc9c', None)})
    a = 1 if t else -1
    s.limb('skin', [(12, 11, 2.4), (9.5, 17, 2.1), (10, 22, 1.9)], back=True)                    # 遠側的手
    s.limb('skin', [(12, 21, 2.7), (11 - a, 25.5, 2.4), (12 - a, 28.6, 2.2)], back=True)          # 遠側的腳
    s.ell('leather', 13 - a, 29.3, 2.8, 1.2, back=True)
    s.ell('skin', 15, 15.5, 7.5, 7, -0.5)                                                         # 身體
    s.ell('skin', 13, 10, 6, 4.5, -0.2)                                                           # 駝背的肩膀
    s.limb('skin', [(16, 21, 2.9), (18 + a, 25.5, 2.6), (17 + a, 28.6, 2.4)])                    # 近側的腳
    s.ell('leather', 18.5 + a, 29.3, 3.2, 1.3)
    s.poly('acc', [(9.5, 19.5), (20.5, 19.5), (20, 25), (16.5, 24), (12, 25.5), (10, 24)])        # 腰布
    s.limb('leather', [(9.5, 19.8, 0.9), (20.6, 19.8, 0.9)], sep=False)                           # 腰帶
    s.ell('skin', 23.5, 12, 3.6, 3.3)                                                             # 頭
    s.ell('skin', 25.3, 14.6, 2.7, 1.6)                                                           # 下巴
    s.limb('bone', [(22.5, 9.5, 1.3), (20.5, 7, 1.0), (19, 4.8, 0.75), (19.6, 3, 0.5)])           # 彎角
    s.limb('wood', [(22, 22, 1.1), (26, 25.5, 1.6), (28.5, 27.5, 2.6)])                           # 拖地的狼牙棒
    for (x, y) in ((27, 25), (30, 26), (29, 29)): s.part('bone', {(x, y)}, flat=True)
    s.limb('skin', [(17, 12, 2.8), (20, 17.5, 2.5), (21.5, 21.5, 2.3)])                          # 近側的手
    s.ell('skin', 22, 22.3, 2.4, 2.1)                                                             # 拳頭
    s.eye(25, 11); s.px(24, 10, 'A'); s.px(25, 10, 'A'); s.part('bone', {(26, 13)}, flat=True)   # 眼、眉、獠牙
    return s

def spider(t):                                 # 巨蛛：大肚子在後、頭胸在前；後腳藏在肚子後面只露出下半段，前腳在前面；肚子上點綴色的花紋
    s = Sprite(24, {'hair': ('#5e4a3a', 'fur'), 'chitin': ('#4e4036', 'chitin'), 'leg': ('#6a5444', None), 'bone': ('#bfb294', None)})
    u = [(k + t) % 2 for k in range(4)]
    # 遠側的腳 (暗)
    s.limb('chitin', [(14, 14.5, 0.7), (9, 9, 0.6), (5.5, 21 - u[0], 0.5)], back=True)
    s.limb('chitin', [(15, 14.5, 0.7), (20, 9.5, 0.6), (23, 20.5 - u[1], 0.5)], back=True)
    # 近側的後腳 (被肚子蓋住上半段)
    s.limb('leg', [(13, 15.5, 0.85), (7, 9, 0.75), (2, 21 - u[2], 0.55)])
    s.limb('leg', [(13.5, 15.5, 0.85), (10, 10, 0.75), (8.5, 21.5 - u[3], 0.55)])
    s.ell('hair', 7, 11, 6.2, 5.2, 0.2)                                                           # 肚子
    for k in range(3): s.poly('acc', [(3.5 + k * 2.6, 8.5 + k * 0.4), (5 + k * 2.6, 7 + k * 0.4), (6.2 + k * 2.6, 8.8 + k * 0.4), (4.9 + k * 2.6, 10 + k * 0.4)])
    s.ell('chitin', 14.5, 14, 3.8, 2.8)                                                           # 頭胸
    # 近側的前腳
    s.limb('leg', [(15, 15.5, 0.85), (18.5, 9.5, 0.75), (20, 21.5 - u[0], 0.55)])
    s.limb('leg', [(16, 15.5, 0.85), (21.5, 11, 0.75), (23, 20 - u[1], 0.55)])
    s.ell('chitin', 18.6, 15.2, 2.3, 1.9)                                                         # 頭
    s.limb('bone', [(19.8, 16.5, 0.6), (20.6, 18.6, 0.5)])                                        # 毒牙
    s.eye(19, 14); s.eye(20, 14.5)
    return s

def mammoth(t):                                # 巨象：長毛、圓頂頭、垂下的鼻子、往前彎的長牙；背上長出點綴色的晶刺
    s = Sprite(32, {'fur': ('#6e5038', 'fur'), 'skin': ('#5a4c40', None), 'ivory': ('#d0c4a4', None)})
    a = 1 if t else 0
    s.limb('fur', [(21, 19, 3.2), (21 + a, 28.5, 2.8)], back=True)                               # 遠側前腳
    s.limb('fur', [(8, 19, 3.2), (8 - a, 28.5, 2.8)], back=True)                                 # 遠側後腳
    s.ell('fur', 14, 16, 11, 8)                                                                   # 身體
    s.ell('fur', 18, 10.5, 6.5, 5)                                                                # 駝峰
    for (x, y) in ((11, 8), (15, 5.5), (19, 4.5)):                                                # 晶刺 (背上)
        s.poly('acc', [(x - 1.6, y + 2.5), (x + 0.5, y - 2.5), (x + 1.8, y + 2.5)])
    s.ell('fur', 6, 17, 5, 6.5)                                                                   # 屁股
    s.limb('fur', [(2, 15, 1.0), (1, 20, 0.8)])                                                   # 尾巴
    s.limb('fur', [(10, 21, 3.4), (10 + a, 28.5, 3.0)])                                          # 近側後腳
    s.limb('fur', [(23, 21, 3.4), (23 - a, 28.5, 3.0)])                                          # 近側前腳
    s.ell('skin', 10 + a, 29.4, 3.2, 1.2); s.ell('skin', 23 - a, 29.4, 3.2, 1.2)
    s.ell('fur', 25, 13, 5, 5.6)                                                                  # 頭
    s.ell('fur', 24, 8.5, 4, 3)                                                                   # 頭頂
    s.ell('skin', 22, 13.5, 2.0, 3.0)                                                             # 耳朵
    s.limb('skin', [(28.5, 15, 2.1), (29.6, 20, 1.6), (29, 24.5, 1.2), (30.6, 27, 0.9)])          # 鼻子
    s.limb('ivory', [(26, 18, 1.2), (28.5, 22.5, 1.1), (31, 21.5, 0.8), (31.3, 18.5, 0.55)])      # 長牙
    s.eye(27, 12)
    return s

def hydra(t):                                  # 雙首蛇：盤在地上的身體，兩條長脖子，脖子後面有點綴色的鰭
    s = Sprite(32, {'scale': ('#566a44', 'scale'), 'belly': ('#b0a074', None), 'bone': ('#c8bc9c', None), 'mouth': ('#7a3c38', None)})
    b = 1 if t else 0
    # 後面那顆頭 (高)
    s.limb('scale', [(15, 22, 2.8), (16, 15, 2.4), (19, 10 - b, 2.1), (23, 7 - b, 1.9)], back=True)
    s.poly('acc', [(12.5, 18), (12, 13), (15, 9 - b), (17.5, 8 - b), (16, 13)], back=True)
    s.ell('scale', 25, 6.5 - b, 3.3, 2.3, back=True); s.ell('scale', 27.5, 7.3 - b, 2.2, 1.3, back=True)
    s.limb('bone', [(23, 5 - b, 0.7), (21.5, 3 - b, 0.5)], back=True)
    # 身體與尾巴
    s.limb('scale', [(1.5, 26, 1.0), (4, 28.5, 1.8), (9, 28.5, 2.6)])
    s.ell('scale', 14, 24.5, 8, 5.5)
    s.ell('belly', 15, 27.4, 6.5, 2.2)
    s.limb('scale', [(9, 27, 1.6), (8, 29.3, 1.3)]); s.limb('scale', [(19, 27, 1.6), (21, 29.3, 1.3)])
    # 前面那顆頭 (低、往前伸)
    s.limb('scale', [(17, 23, 3.0), (19, 17, 2.5), (22, 14 + b, 2.2), (25, 13 + b, 2.0)])
    s.poly('acc', [(15, 20), (15.5, 15.5), (18.5, 12 + b), (21, 11 + b), (18, 15.5)])
    s.limb('belly', [(20, 22, 1.2), (21.5, 17, 1.0), (24, 15.2 + b, 0.9)])
    s.ell('scale', 27, 13 + b, 3.4, 2.4); s.ell('scale', 29.5, 14 + b, 2.3, 1.4)
    s.limb('mouth', [(27.5, 15 + b, 0.6), (31, 15.3 + b, 0.6)])
    s.limb('bone', [(25, 11 + b, 0.7), (23.5, 9 + b, 0.5)])
    s.eye(28, 12 + b); s.eye(26, 6 - b)
    return s

# ---------- 巨大 (32) ----------
def golem(t):                                  # 岩傀：石塊疊成的巨人，頭往前探，粗手臂；苔蘚，胸口裂縫透出點綴色
    s = Sprite(32, {'stone': ('#7c766a', 'stone'), 'moss': ('#5a6a3c', 'fur'), 'dark': ('#5a554c', 'stone')})
    a = 1 if t else -1
    s.limb('dark', [(11, 11, 3.0), (9, 17, 2.7), (10, 22, 2.5)], back=True)
    s.ell('dark', 10, 23.5, 3.0, 2.6, back=True)
    s.limb('dark', [(12, 21, 3.0), (11 - a, 28.6, 2.8)], back=True)
    s.ell('stone', 14, 16.5, 7, 6.5, -0.3)
    s.ell('stone', 14, 10.5, 7.2, 4.6)
    s.ell('moss', 12, 6.6, 5, 1.6, -0.1, flat=True); s.ell('moss', 8.5, 8.4, 2, 1.1, flat=True)
    for pts in ([(15, 13), (17.5, 14), (16, 16), (17.5, 18)], [(12, 16), (14, 17.5), (13, 19.5)]):
        s.limb('acc', [(x, y, 0.6) for x, y in pts], sep=False)
    s.limb('stone', [(16, 22, 3.2), (17 + a, 28.6, 3.0)])
    s.ell('dark', 18 + a, 29.3, 3.4, 1.3)
    s.ell('stone', 22.5, 12, 3.4, 3.0)
    s.limb('dark', [(20.5, 10, 0.6), (24.5, 10.3, 0.6)], sep=False)
    s.limb('stone', [(17, 11, 3.2), (21, 17, 2.9), (23, 22, 2.7)])
    s.ell('stone', 23.5, 23.5, 3.4, 3.0)
    s.eye(24, 11.5)
    return s

def treant(t):                                 # 樹妖：會走的老樹，樹皮臉，枝椏的手，樹冠上開著點綴色的花
    s = Sprite(32, {'bark': ('#6a4a32', 'bark'), 'leaf': ('#56703e', 'fur')})
    a = 1 if t else -1
    s.limb('bark', [(13, 13, 1.5), (8, 15, 1.2), (5, 19, 0.9)], back=True)
    s.limb('bark', [(14, 25, 2.0), (11 - a, 28, 1.6), (9 - a, 29.3, 1.0)], back=True)
    s.limb('bark', [(15, 27, 4.6), (15, 17, 4.0), (16, 9, 3.4)])
    s.ell('leaf', 11, 7.5, 7, 5); s.ell('leaf', 19.5, 6.5, 6.5, 4.8); s.ell('leaf', 15, 3.5, 5.5, 3.2)
    for (x, y) in ((8, 5.5), (13, 2.5), (19, 4), (23, 7.5), (14, 8.5), (9, 9.5)): s.ell('acc', x, y, 1.1, 1.0)
    s.limb('bark', [(16, 26, 2.0), (19 + a, 28.3, 1.6), (21 + a, 29.3, 1.0)])
    s.limb('bark', [(17, 13, 1.8), (22, 16, 1.4), (25, 21, 1.0)])
    s.limb('bark', [(25, 21, 0.7), (27, 23, 0.5)]); s.limb('bark', [(25, 21, 0.7), (24.5, 24, 0.5)])
    s.eye(18, 15); s.px(17, 14, 'A'); s.px(18, 14, 'A')
    for x in (17, 18, 19): s.px(x, 18, 'A')
    return s

def crystal(t):                                # 晶魔：岩石底座上長出一叢點綴色的晶柱
    s = Sprite(32, {'stone': ('#6c665c', 'stone')})
    b = 1 if t else 0
    s.poly('acc', [(6, 26), (5, 14), (8, 11 - b), (10, 25)], back=True)
    s.poly('acc', [(21, 26), (24, 10 + b), (27, 13 + b), (26, 26)], back=True)
    s.ell('stone', 16, 26.5, 11, 3.8)
    s.poly('acc', [(11, 26), (12, 9), (15.5, 3 - b), (19, 9), (20, 26)])
    s.poly('acc', [(8, 26), (8, 17), (10, 14 - b), (12, 18), (12, 26)])
    s.poly('acc', [(19, 26), (20, 15), (23, 12 + b), (24, 17), (23, 26)])
    s.ell('stone', 9, 27.5, 4, 2); s.ell('stone', 22, 27.5, 4.5, 2)
    return s

# ---------- 大型 (24) ----------
def beetle(t):                                 # 鐵甲蟹：(螃蟹用正面比較好認) 寬扁的殼、兩邊舉起的大螯、細腳張開、眼柄；殼上的斑是點綴色
    s = Sprite(24, {'shell': ('#6a5c52', 'chitin'), 'leg': ('#7a6658', None)})
    up = 1 if t else 0
    for side in (0, 1):
        m = (lambda x: x) if side == 0 else (lambda x: 24 - x)
        for k in range(3):
            lift = ((k + t + side) % 2)
            s.limb('leg', [(m(8 + k), 15, 0.5), (m(4 - k * 0.6), 14.5 + k * 1.2 - lift, 0.45), (m(2.5 - k * 0.3 + k * 1.6), 21.4 - lift, 0.35)], back=True)
    s.ell('shell', 12, 14, 7.5, 4.0)
    s.ell('shell', 12, 16.8, 5.5, 1.5)
    for (x, y) in ((9, 12.5), (12, 11.5), (15, 12.5)): s.ell('acc', x, y, 1.2, 0.8)
    for side in (0, 1):
        m = (lambda x: x) if side == 0 else (lambda x: 24 - x)
        s.limb('shell', [(m(10.5), 10.5, 0.4), (m(10), 8, 0.35)])
        s.eye(int(m(10) - (1 if side else 0)), 7)
        s.limb('shell', [(m(6), 14, 1.0), (m(3.5), 11.5 - up, 0.9), (m(3.5), 9 - up, 0.8)])
        s.ell('shell', m(3.6), 6.3 - up, 2.2, 2.6)
        s.px(int(m(3.6) - (1 if side else 0)), int(4 - up), '.'); s.px(int(m(3.6) - (1 if side else 0)), int(5 - up), '.')
    return s

def ape(t):                                    # 山魈：用拳頭撐地的大猿，粗壯的前臂，臉是點綴色
    s = Sprite(24, {'fur': ('#5c4636', 'fur'), 'mane': ('#7a6048', 'fur'), 'skin': ('#3a2e28', None)})
    a = 1 if t else -1
    s.limb('fur', [(14, 10, 1.7), (15 - a, 15.5, 1.5), (16 - a, 20.8, 1.3)], back=True)
    s.limb('fur', [(6, 15, 1.9), (4 + a, 18.5, 1.6), (5 + a, 21.2, 1.3)], back=True)
    s.ell('fur', 9.5, 12.5, 6, 4.3, -0.35)
    s.limb('fur', [(7, 15.5, 2.0), (8 - a, 19, 1.7), (7 - a, 21.2, 1.4)])
    s.ell('skin', 7 - a, 21.6, 1.7, 0.7)
    s.ell('mane', 14.5, 7.5, 3.6, 3.0)
    s.ell('fur', 16.5, 8.6, 2.6, 2.4)
    s.ell('acc', 18.8, 9.6, 1.9, 1.5)
    s.limb('skin', [(16.5, 7.3, 0.45), (18.5, 7.6, 0.45)], sep=False)
    s.limb('fur', [(15, 10.5, 2.0), (18 + a, 15, 1.8), (18.5 + a, 20.3, 1.6)])
    s.ell('skin', 19 + a, 21, 1.8, 0.9)
    s.eye(18, 8)
    return s

def toad(t):                                   # 巨蟾：蹲著的大蟾蜍，背上點綴色的毒腺
    s = Sprite(24, {'skin': ('#66683c', 'stone'), 'belly': ('#b0a676', None)})
    b = 1 if t else 0
    s.limb('skin', [(6, 17 - b, 1.6), (3, 20, 1.3), (6, 21.4, 0.9)], back=True)
    s.ell('skin', 12, 15 - b, 8.5, 6)
    s.ell('belly', 14, 18.6 - b, 6, 2.5)
    s.ell('skin', 18, 12 - b, 4.5, 3.5)
    s.ell('skin', 17, 8.6 - b, 1.9, 1.6)
    for (x, y, r) in ((8, 10, 1.3), (11, 9, 1.4), (6, 13, 1.0), (13.5, 10.8, 1.0)): s.ell('acc', x, y - b, r, r * 0.8)
    for x in range(19, 23): s.px(x, 14 - b, 'A')
    s.ell('skin', 8, 17 - b, 3.6, 3.0)
    s.limb('skin', [(7, 20, 1.0), (11, 21.3, 0.8)])
    s.limb('skin', [(17, 17 - b, 1.0), (18, 21.3, 0.8)])
    s.eye(17, 8 - b)
    return s

def scorpion(t):                               # 巨蠍：尾巴翹過背、毒針朝前，兩把鉗子；毒針是點綴色
    s = Sprite(24, {'chitin': ('#7a5a3a', 'chitin'), 'leg': ('#5e4430', None)})
    u = [(k + t) % 2 for k in range(4)]
    for k in range(3): s.limb('leg', [(9 + k * 2.5, 17.5, 0.6), (8 + k * 3, 19, 0.5), (8 + k * 3.5, 21.3 - u[k], 0.5)], back=True)
    s.limb('chitin', [(5, 16.5, 1.9), (2.5, 12, 1.7), (4, 6.5, 1.5), (8.5, 3.5, 1.3), (12, 5, 1.1)])
    s.limb('acc', [(12, 5, 1.1), (13.5, 7.5, 0.7), (13.5, 9, 0.4)])
    s.ell('chitin', 11, 17, 6.5, 2.9)
    s.limb('chitin', [(16, 16.5, 0.9), (19, 14, 0.8), (20.5, 12.5, 0.8)])
    s.ell('chitin', 21.5, 12, 2.2, 1.4); s.px(23, 12, '.')
    for k in range(3): s.limb('leg', [(8 + k * 2.5, 18.5, 0.65), (6 + k * 3, 20, 0.55), (5 + k * 3.5, 21.6 - u[k + 1], 0.5)])
    s.ell('chitin', 17, 17.2, 2.6, 2.2)
    s.limb('chitin', [(17, 18, 0.9), (20, 19, 0.8)])
    s.ell('chitin', 21.8, 19, 2.0, 1.3); s.px(23, 19, '.')
    s.eye(18, 16)
    return s

def centipede(t):                              # 百足：一節一節的長身體貼著地，很多腳，背上點綴色的甲片
    s = Sprite(24, {'chitin': ('#6a4a34', 'chitin'), 'leg': ('#8a6a48', None), 'bone': ('#bfb294', None)})
    segs = []
    for k in range(8):
        x = 2.5 + k * 2.3; y = 16.5 + math.sin(k * 0.9 + t * 1.6) * 1.0
        segs.append((x, y))
        s.limb('leg', [(x, y + 1, 0.45), (x - 0.8, 21.4 - ((k + t) % 2), 0.4)], back=True)
    for k, (x, y) in enumerate(segs):
        s.ell('chitin', x, y, 1.8, 2.1)
        s.ell('acc', x, y - 1.6, 0.9, 0.6)
        s.limb('leg', [(x + 0.4, y + 1.5, 0.5), (x + 1.2, 21.6 - ((k + t + 1) % 2), 0.45)])
    s.ell('chitin', 21, 15, 2.4, 2.0)
    s.limb('bone', [(22.3, 16.3, 0.5), (23, 18, 0.4)])
    s.limb('leg', [(21, 13, 0.4), (22.5, 10.5, 0.35), (23.3, 9.5, 0.3)])
    s.eye(22, 14)
    return s

def raptor(t):                                 # 怪鳥：長腳大鳥，彎鉤嘴，頭冠和翅尖是點綴色
    s = Sprite(24, {'feather': ('#6a5a48', 'fur'), 'beak': ('#b8a070', None), 'leg': ('#7a6448', None)})
    up = t == 0
    if up: s.poly('feather', [(11, 12), (7, 3), (4, 6), (8, 13)], back=True)
    else: s.poly('feather', [(11, 12), (5, 16), (3, 13), (8, 11)], back=True)
    s.limb('leg', [(11, 15.5, 0.6), (10, 19, 0.5), (11, 21.4, 0.45)], back=True)
    s.poly('feather', [(8, 12.5), (1, 14), (2, 16.5), (8.5, 15)])
    s.ell('feather', 12, 13, 5, 3.6, -0.3)
    s.limb('leg', [(13, 15.5, 0.65), (14, 19, 0.55), (13, 21.4, 0.5)]); s.limb('leg', [(13, 21.4, 0.4), (15.5, 21.6, 0.35)])
    s.limb('feather', [(15, 11, 1.5), (17, 8, 1.3)])
    s.ell('feather', 18, 7, 2.3, 2.0)
    s.poly('acc', [(16, 5.5), (14.5, 2.5), (18, 5)])
    s.poly('beak', [(19.5, 6.3), (22.8, 7.5), (21.5, 8.2), (19.8, 9)])
    if up:
        s.poly('feather', [(13, 11), (11, 2), (7, 3.5), (11.5, 13.5)])
        s.poly('acc', [(8, 3.2), (11, 1.8), (9.5, 5)])
    else:
        s.poly('feather', [(13, 11), (7, 18), (5, 16), (11, 11)])
        s.poly('acc', [(5, 16.5), (7, 18.5), (6.5, 15.5)])
    s.eye(18, 6)
    return s

def wraith(t):                                 # 怨靈：尖兜帽的破爛長袍飄在半空，帽子裡一片黑，伸出枯瘦的爪子；下襬飄出點綴色的鬼火
    s = Sprite(24, {'robe': ('#4c4a58', None), 'void': ('#16141c', None), 'hand': ('#8a8890', None)})
    b = 1 if t else 0
    s.poly('acc', [(7, 15 + b), (1.5, 18 + b), (5, 19.5 + b)], back=True)
    s.poly('robe', [(9, 6 + b), (11, 1.5 + b), (15, 4 + b), (18, 8 + b), (19, 16 + b), (20.5, 20.5 + b), (17, 18.5 + b), (15, 21.5 + b), (12.5, 18.5 + b), (10, 21.5 + b), (7.5, 18 + b), (6.5, 11 + b)])
    s.ell('void', 15.6, 8.5 + b, 2.3, 3.0, flat=True)
    for (x, y) in ((11, 19), (14, 20), (17, 19.5)): s.ell('acc', x, y + b, 0.9, 0.7)
    s.limb('robe', [(12, 11 + b, 1.4), (16, 14 + b, 1.2), (18.5, 16 + b, 1.0)])
    for dy in (-0.8, 0.4, 1.5): s.limb('hand', [(19, 16 + b, 0.45), (21.5, 16.5 + b + dy * 1.4, 0.3)], sep=False)
    s.eye(15, 8 + b); s.eye(17, 8 + b)
    return s

def mantis(t):                                 # 刀螳：斜斜前傾的胸、三角頭、折起的鐮刀前腳、長長的腹部蓋著翅膀；翅膀的紋是點綴色
    s = Sprite(24, {'body': ('#6a7a46', None), 'wing': ('#8a8a5a', None), 'leg': ('#5a6a3a', None)})
    up = 2 if t else 0
    s.limb('leg', [(11, 16.5, 0.5), (8, 19, 0.45), (6, 21.4, 0.4)], back=True)
    s.limb('leg', [(12.5, 16.5, 0.5), (15.5, 19, 0.45), (17, 21.4, 0.4)], back=True)
    s.ell('body', 6.5, 16, 5.8, 2.2, -0.12)
    s.ell('wing', 7, 14.6, 5.6, 1.5, -0.12)
    s.limb('acc', [(2.5, 15.6, 0.35), (11, 14.2, 0.35)], sep=False)
    s.limb('body', [(11, 15.5, 1.2), (14.5, 11, 1.0)])
    s.ell('body', 16.5, 9.2, 2.1, 1.6, 0.4)
    s.poly('body', [(15, 8), (19, 9.5), (16.5, 11.2)])
    s.limb('leg', [(16, 8, 0.3), (14, 4.5, 0.3)], sep=False)
    s.limb('leg', [(11.5, 16.5, 0.55), (10, 19, 0.5), (9, 21.5, 0.45)])
    s.limb('leg', [(12.5, 16.5, 0.55), (14, 19, 0.5), (15.5, 21.5, 0.45)])
    s.limb('body', [(14, 12, 0.85), (18, 13.5 - up, 0.75)])
    s.limb('body', [(18, 13.5 - up, 0.7), (16.5, 9.8 - up * 1.5, 0.55)])
    s.px(17, 12 - up, 'F'); s.px(17, 11 - up, 'F')
    s.eye(17, 8)
    return s

# ---------- 中型 (20) ----------
def bat(t):                                    # 妖蝠：正面張開的膜翼 (蝙蝠用正面比較好認)，大耳朵，耳朵裡是點綴色
    s = Sprite(20, {'fur': ('#5a4a44', 'fur'), 'wing': ('#44363c', None), 'bone': ('#6c5c58', None)})
    up = t == 0
    for side in (0, 1):
        m = (lambda x, y: (x, y)) if side == 0 else (lambda x, y: (20 - x, y))
        if up: pts = [(9, 8), (5, 3), (1, 4), (0.5, 9), (2.5, 8.5), (4, 11), (6, 10), (8, 12)]
        else: pts = [(9, 9), (5, 9), (1, 12), (1.5, 15), (3, 13.5), (5, 15), (6.5, 13), (8, 14)]
        s.poly('wing', [m(x, y) for x, y in pts])
        b0 = pts[1]; s.limb('bone', [(m(9, 9)[0], 9, 0.35), (m(*b0)[0], b0[1], 0.3)], sep=False)
        s.limb('bone', [(m(*b0)[0], b0[1], 0.3), (m(*pts[3])[0], pts[3][1], 0.25)], sep=False)
    s.ell('fur', 10, 10, 2.4, 3.2)
    s.ell('fur', 10, 6.5, 2.1, 1.9)
    s.poly('fur', [(8.2, 6), (7.5, 2.5), (9.6, 5)]); s.poly('fur', [(11.8, 6), (12.5, 2.5), (10.4, 5)])
    s.poly('acc', [(8.4, 5.2), (8, 3.6), (9.1, 5)]); s.poly('acc', [(11.6, 5.2), (12, 3.6), (10.9, 5)])
    s.eye(9, 6); s.eye(11, 6)
    return s

def mushroom(t):                               # 菇妖：點綴色的蕈傘，白點，小臉，短腳
    s = Sprite(20, {'stem': ('#cbbd9e', None), 'gill': ('#9a8a6e', None), 'spot': ('#ddd2b8', None)})
    a = 1 if t else 0
    s.limb('stem', [(8, 15, 1.1), (7 - a, 18.3, 1.0)], back=True)
    s.ell('stem', 10, 13, 3.4, 4.2)
    s.limb('stem', [(11, 15.5, 1.2), (12 + a, 18.3, 1.1)])
    s.ell('acc', 10, 7, 7, 4.2)
    s.limb('gill', [(3.5, 9.6, 0.7), (16.5, 9.6, 0.7)], sep=False)
    for (x, y, r) in ((6.5, 5.5, 1.2), (10.5, 4, 1.3), (14, 6.5, 1.0), (8.5, 8, 0.8)): s.ell('spot', x, y, r, r * 0.8, flat=True)
    s.limb('stem', [(11.5, 12.5, 0.6), (14, 14.5, 0.5)])
    s.eye(12, 12); s.px(12, 14, 'A')
    return s

def slime(t):                                  # 泥魅：整團點綴色的黏液，裡面有氣泡
    s = Sprite(20, {})
    sq = 1 if t else 0
    s.ell('acc', 10, 13.5 + sq * 0.5, 7.5 + sq, 5 - sq * 0.5)
    s.ell('acc', 9, 9.5 + sq, 4, 3 - sq * 0.5)
    for (x, y) in ((6, 14), (12, 16), (8, 12)): s.px(x, y + sq, 'w')
    s.px(6, 9 + sq, 'y'); s.px(7, 8 + sq, 'y')
    s.px(12, 12 + sq, 'v'); s.px(14, 12 + sq, 'v')
    return s

def jelly(t):                                  # 浮游：半透明的傘，下面一條條飄動的觸鬚
    s = Sprite(20, {})
    b = 1 if t else 0
    for k, x in enumerate((5, 7.5, 10, 12.5, 15)):
        w = 1 if (k + t) % 2 else -1
        s.limb('acc', [(x, 9 + b, 0.5), (x + w, 13 + b, 0.45), (x, 17 + b, 0.4)], back=True, sep=False)
    s.limb('acc', [(10, 9 + b, 1.0), (10.5, 13 + b, 0.8), (9.5, 16 + b, 0.6)])
    s.ell('acc', 10, 6.5 + b, 6.5, 4.6)
    s.limb('acc', [(4, 9 + b, 0.8), (16, 9 + b, 0.8)], sep=False)
    s.px(7, 4 + b, 'y'); s.px(8, 3 + b, 'y')
    return s

def urchin(t):                                 # 刺球：深色的圓殼，四面八方點綴色的長刺，滾著走
    s = Sprite(20, {'shell': ('#4a3c44', 'stone')})
    for k in range(14):
        a = k / 14 * 6.283 + t * 0.22
        s.limb('acc', [(10 + math.cos(a) * 3.5, 11 + math.sin(a) * 3.5, 0.55), (10 + math.cos(a) * 8, 11 + math.sin(a) * 7.2, 0.3)], back=k % 2 == 1, sep=False)
    s.ell('shell', 10, 11, 4.6, 4.6)
    s.eye(12, 10); s.eye(13, 11)
    return s

def flame(t):                                  # 焰靈：水滴形的火，搖晃的火舌
    s = Sprite(20, {})
    f = 1 if t else 0
    s.poly('acc', [(5, 12), (3 + f, 6), (7, 9)], back=True)
    s.poly('acc', [(15, 12), (17 - f, 7), (13, 9)], back=True)
    s.ell('acc', 10, 13, 5, 4.6)
    s.poly('acc', [(5.4, 12), (9 + f, 1.5), (14.6, 12)])
    s.ell('acc', 10, 14, 2.6, 2.4, flat=True)
    for (x, y) in ((9, 13), (10, 14), (11, 13)): s.px(x, y, 'y')
    s.px(8, 11, 'v'); s.px(12, 11, 'v')
    return s

def hornbug(t):                                # 角甲蟲：圓殼、往上彎的大角，殼上一道點綴色
    s = Sprite(20, {'shell': ('#4a3a30', 'chitin'), 'leg': ('#3e322a', None), 'bone': ('#bfb294', None)})
    u = [(k + t) % 2 for k in range(3)]
    for k in range(3): s.limb('leg', [(7 + k * 3, 14, 0.5), (6 + k * 3.5, 16, 0.45), (5 + k * 4, 18.3 - u[k], 0.4)], back=True)
    s.ell('shell', 9, 12, 6, 4)
    s.limb('acc', [(4, 10.5, 0.45), (13, 9.6, 0.45)], sep=False)
    s.ell('shell', 15, 13, 2.6, 2.2)
    s.limb('bone', [(16, 12, 1.0), (18.5, 8, 0.8), (18, 5, 0.45)])
    s.limb('bone', [(14, 11, 0.6), (14.3, 8.8, 0.4)])
    for k in range(3): s.limb('leg', [(6 + k * 3, 15, 0.55), (5 + k * 3.5, 17, 0.5), (4 + k * 4.2, 18.4 - u[(k + 1) % 3], 0.45)])
    s.eye(16, 12)
    return s

FORMS = {'golem': golem, 'ogre': ogre, 'treant': treant, 'beetle': beetle, 'spider': spider, 'ape': ape, 'toad': toad,
         'bat': bat, 'mushroom': mushroom, 'slime': slime, 'mammoth': mammoth, 'crystal': crystal, 'hydra': hydra,
         'scorpion': scorpion, 'centipede': centipede, 'raptor': raptor, 'wraith': wraith, 'mantis': mantis,
         'jelly': jelly, 'urchin': urchin, 'flame': flame, 'hornbug': hornbug}

def preview(path, forms):
    from PIL import Image, ImageDraw
    Z = 3; cell = 34 * Z; items = [(k, f, c) for k, f in forms.items() for c in (['Red'] if len(forms) > 6 else ACCENTS)]
    cols = 8 if len(forms) > 6 else 4
    img = Image.new('RGB', (cell * cols + 10, cell * ((len(items) + cols - 1) // cols) + 10), (74, 90, 72))
    for n_, (k, f, cname) in enumerate(items):
        r, c = n_ // cols, n_ % cols
        if True:
            sp = f(0); rows = sp.render(); pal = sp.palette()
            ar = ramp(ACCENTS[cname])
            for j, ch in enumerate(ACC): pal[ch] = ar[j]
            for y, row in enumerate(rows):
                for x, ch in enumerate(row):
                    if ch in pal:
                        X, Y = 5 + c * cell + x * Z, 5 + r * cell + y * Z
                        img.paste(Image.new('RGB', (Z, Z), h2rgb_int(pal[ch])), (X, Y))
    img.save(path)

def h2rgb_int(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def build():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    NL = chr(10)
    js = '/* 由 tools/beastgen.py 產生，不要手改。新怪物點陣圖 v2 (側面、天然材質色、自動光影) */' + NL + '(function (S) {' + NL + '  if (!S.SPRITE_DATA) return;' + NL
    for k, f in FORMS.items():
        a, b = f(0), f(1)
        js += '  S.SPRITE_DATA.b_' + k + ' = ' + json.dumps([a.render(), b.render()], separators=(',', ':')) + ';' + NL
        pal = a.palette(); pal.update(dict(zip(ACC, ramp('#7a6a58'))))          # 沒有指定顏色變體時的點綴色
        js += '  S.ANIMAL_PALETTES.b_' + k + ' = ' + json.dumps(pal, separators=(',', ':')) + ';' + NL
    acc = {k: dict(zip(ACC, ramp(v))) for k, v in ACCENTS.items()}
    js += '  var ACC = ' + json.dumps(acc, separators=(',', ':')) + ';' + NL
    js += '  (S.BEAST_COLORS || []).forEach(function (C) { if (!ACC[C.k]) return; Object.keys(C.pal).forEach(function (k) { delete C.pal[k]; }); Object.assign(C.pal, ACC[C.k]); });' + NL
    # 死亡迷宮的換色版：骨魔像、怨魂之王
    alts = {'boneGolem': ('golem', {'stone': '#b4ac96', 'moss': '#6a6658', 'dark': '#86806e'}, '#7a3028'),
            'wraithKing': ('wraith', {'robe': '#4a4a66', 'void': '#100e18', 'hand': '#8a8aa0'}, '#6a5a8a')}
    out = {}
    for name, (form, mats, accb) in alts.items():
        sp = FORMS[form](0); o = {}
        for mk, base in mats.items():
            o.update(dict(zip(sp.mats[mk]['L'], ramp(base))))
        o.update(dict(zip(ACC, ramp(accb)))); out[name] = o
    js += '  S.BEAST_ALT = ' + json.dumps(out, separators=(',', ':')) + ';' + NL
    js += '})(window.Sango);' + NL
    open(os.path.join(root, 'js', 'beastart.js'), 'w', encoding='utf-8', newline=NL).write(js)
    print('js/beastart.js', len(FORMS), 'forms')

if __name__ == '__main__':
    if len(sys.argv) > 1: preview(sys.argv[1], FORMS); print('preview', sys.argv[1])
    else: build()
