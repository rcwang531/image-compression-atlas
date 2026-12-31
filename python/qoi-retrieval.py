# %% Two stored fields, one wanted result ¦ 存了两个量，只要一个结果
# > We keep wind components u and v, but the user wants the speed √(u² + v²). ¦ 存的是风的两个分量 u 和 v，用户要的是风速 √(u² + v²)。
import numpy as np
import show

t = np.linspace(0, 1, 64)
u = 6 + 4 * np.sin(5 * t)
v = 3 * np.cos(9 * t)
speed = np.sqrt(u ** 2 + v ** 2)
show.line(t, {"u": u, "v": v, "speed ¦ 风速": speed})

# %% Store bit by bit, from big to small ¦ 从大到小，一位一位存
# > Reading b bit planes gives each value to within 16 / 2^b. ¦ 读 b 个比特平面，每个值的误差不超过 16 / 2^b。
def read(x, b):
    step = 32 / 2 ** b
    return (np.floor((x + 16) / step) + 0.5) * step - 16, step / 2

rows = []
for b in (3, 6, 9):
    approx, eps = read(u, b)
    rows.append([b, eps, abs(approx - u).max()])
    assert abs(approx - u).max() <= eps
show.table(["planes ¦ 平面数", "limit ¦ 上限", "actual ¦ 实际误差"], rows)

# %% Bound the result's error, read more only if needed ¦ 算出结果的误差上限，不够再读
# > The speed changes by at most √(εu² + εv²). Compare that limit with what the user asked for. ¦ 风速的变化不超过 √(εu² + εv²)。拿这个上限和用户的要求比较。
rows = []
for wanted in [1, 0.1, 0.01]:
    b = 1
    while True:
        (ua, eu), (va, ev) = read(u, b), read(v, b)
        limit = np.hypot(eu, ev)
        if limit <= wanted:
            break
        b += 1
    actual = abs(np.hypot(ua, va) - speed).max()
    assert actual <= limit
    rows.append([wanted, b, limit, actual, f"{2 * b / 128:.0%}"])
show.table(["wanted ¦ 要求", "planes ¦ 平面数", "limit ¦ 上限", "actual ¦ 实际误差", "read, of 64-bit ¦ 读取量（对比 64 位）"], rows)
