# %% Seven values we only know roughly ¦ 只知道大致范围的七个值
# > Each value lies somewhere in its interval. Asking for the exact value costs 1. ¦ 每个值都在自己的区间里。问一次准确值，花费 1。
import numpy as np
import show

exact = np.array([12, 31, 33, 34, 47, 32, 60])
low = np.array([10, 30, 31, 32, 45, 26, 52])
high = np.array([14, 34, 33, 36, 50, 38, 63])
show.table(["value ¦ 编号", "lowest ¦ 最小", "highest ¦ 最大"], [[i, int(a), int(b)] for i, (a, b) in enumerate(zip(low, high))])

# %% Where can the median be? ¦ 中位数可能在哪？
# > It lies between the median of the lowest values and the median of the highest values. An interval fully outside that range only counts as "below" or "above". ¦ 它一定在“所有最小值的中位数”和“所有最大值的中位数”之间。完全在外面的区间，只算“偏低”或“偏高”。
def bounds(low, high):
    return np.median(low), np.median(high)

lo, hi = bounds(low, high)
print("median is in ¦ 中位数在", lo, "–", hi)
print("no need to ask ¦ 不用问的", [i for i in range(7) if high[i] < lo or low[i] > hi])

# %% Ask until the answer is narrow enough ¦ 一直问到答案够窄
# > This sketch asks for the widest interval that still overlaps the range. The paper gives an optimal rule; this is a simpler one. ¦ 这里每次去问仍与范围重叠、且最宽的那个区间。论文给出了最优规则，这里用的是更简单的做法。
def solve(delta):
    a, b, asked = low.astype(float), high.astype(float), []
    while True:
        lo, hi = bounds(a, b)
        if hi - lo <= delta:
            return lo, hi, asked
        overlap = (b >= lo) & (a <= hi)
        i = int(np.argmax(np.where(overlap, b - a, -1)))
        a[i] = b[i] = exact[i]
        asked.append(i)

rows = []
for delta in [4, 2, 1, 0]:
    lo, hi, asked = solve(delta)
    assert lo <= np.median(exact) <= hi
    rows.append([delta, f"{lo:g} – {hi:g}", " ".join(map(str, asked)) or "–", len(asked)])
show.table(["allowed width ¦ 允许宽度", "median in ¦ 中位数在", "asked ¦ 问了谁", "cost ¦ 花费"], rows)
print("true median ¦ 真实中位数", np.median(exact))
