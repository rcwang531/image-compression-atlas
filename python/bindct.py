# %% A fast DCT is built from rotations ¦ 快速 DCT 由旋转搭成
# > A rotation mixes two numbers. Rounding its output breaks it: different inputs can land on the same integers. ¦ 旋转会混合两个数。直接对结果取整就坏了：不同的输入可能落到同样的整数上。
import math
import show

angle = math.pi / 4

def rotate(x, y):
    return round(math.cos(angle) * x - math.sin(angle) * y), round(math.sin(angle) * x + math.cos(angle) * y)

seen = {}
for x in range(8):
    for y in range(8):
        seen.setdefault(rotate(x, y), []).append((x, y))
clashes = [v for v in seen.values() if len(v) > 1]
print("64 inputs ->", len(seen), "different outputs ¦ 种不同输出（输入有 64 种）")
print("cannot be told apart: ¦ 无法区分：", clashes[:3])

# %% The same rotation as three lifting steps ¦ 把同一个旋转写成三个提升步骤
# > Each step changes one number by an amount computed from the other. Rounding that amount is harmless. ¦ 每一步只改一个数，改动量由另一个数算出。对改动量取整没有害处。
p = (math.cos(angle) - 1) / math.sin(angle)
u = math.sin(angle)

def lift(x, y, p, u):
    x += round(p * y)
    y += round(u * x)
    x += round(p * y)
    return x, y

def unlift(x, y, p, u):
    x -= round(p * y)
    y -= round(u * x)
    x -= round(p * y)
    return x, y

outputs = {lift(x, y, p, u) for x in range(8) for y in range(8)}
print("64 inputs ->", len(outputs), "different outputs ¦ 种不同输出（输入有 64 种）")
print((5, 3), "->", lift(5, 3, p, u), "->", unlift(*lift(5, 3, p, u), p, u))

# %% Replace multiplications by shifts ¦ 用移位代替乘法
# > Approximate each multiplier by k / 2^m. Then p·y is just (k·y) shifted right. ¦ 把每个乘数近似成 k / 2^m，p·y 就变成 (k·y) 右移。
rows = []
for m in range(1, 7):
    kp, ku = round(p * 2**m), round(u * 2**m)
    worst = max(math.dist(lift(x, y, kp / 2**m, ku / 2**m), (math.cos(angle) * x - math.sin(angle) * y, math.sin(angle) * x + math.cos(angle) * y))
                for x in range(-100, 101, 10) for y in range(-100, 101, 10))
    rows.append([f"{kp}/{2**m}", f"{ku}/{2**m}", worst])
show.table(["p", "u", "largest distance from the true rotation ¦ 与真实旋转的最大距离"], rows)

# %% A 4-point integer DCT ¦ 4 点整数 DCT
# > Butterflies (sum and difference) plus one lifted rotation. Whole numbers in, whole numbers out, exactly reversible. ¦ 蝶形（和与差）加一个提升式旋转。整数进，整数出，精确可逆。

def butterfly(a, b):                            # reversible difference and average ¦ 可逆的差与平均
    d = a - b
    return b + (d >> 1), d

def unbutterfly(s, d):
    b = s - (d >> 1)
    return b + d, b

def forward(x):
    s0, d0 = butterfly(x[0], x[3])
    s1, d1 = butterfly(x[1], x[2])
    low, mid = butterfly(s0, s1)
    d1 -= round(3 * d0 / 8)                     # two lifting steps replace the rotation ¦ 两个提升步骤代替旋转
    d0 += round(3 * d1 / 8)
    return [low, d0, mid, d1]

def inverse(c):
    low, d0, mid, d1 = c
    d0 -= round(3 * d1 / 8)
    d1 += round(3 * d0 / 8)
    s0, s1 = unbutterfly(low, mid)
    x0, x3 = unbutterfly(s0, d0)
    x1, x2 = unbutterfly(s1, d1)
    return [x0, x1, x2, x3]

x = [52, 60, 71, 80]
show.bars(x, title="Pixels ¦ 像素")
show.bars(forward(x), title="Integer coefficients ¦ 整数系数")
print("restored: ¦ 还原：", inverse(forward(x)), inverse(forward(x)) == x)
