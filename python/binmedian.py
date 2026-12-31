# %% The median is never far from the mean ¦ 中位数离均值不会太远
# > It is always within one standard deviation of the mean, so only that range has to be searched. ¦ 它与均值的距离不超过一个标准差，所以只需要在这个范围里找。
import numpy as np
import show

rng = np.random.default_rng(2)
data = np.concatenate([rng.normal(30, 4, 900), rng.normal(80, 5, 101)])      # 101 cloudy values ¦ 101 个有云的值
mean, std = data.mean(), data.std()
print("mean ¦ 均值", mean.round(2), " std ¦ 标准差", std.round(2))
print("median ¦ 中位数", np.median(data).round(3), " within one std ¦ 在一个标准差内", abs(np.median(data) - mean) <= std)

# %% Count per bin, find the middle bin ¦ 分箱计数，找到中间那一箱
# > No sorting: one pass that adds to counters. The paper uses 1000 bins; we use 16. ¦ 不用排序：扫一遍，给计数器加一。论文用 1000 个箱，这里用 16 个。
BINS = 16
def middle_bin(values, below, low, high, target):
    edges = np.linspace(low, high, BINS + 1)
    counts, _ = np.histogram(values, edges)
    b = int(np.searchsorted(below + np.cumsum(counts), target))
    return counts, b, edges, below + counts[:b].sum()

target = (len(data) + 1) // 2
low, high = mean - std, mean + std
counts, b, edges, _ = middle_bin(data, (data < low).sum(), low, high, target)
show.bars(counts, labels=[f"{e:.0f}" for e in edges[:-1]], mark=[b], title="Values per bin ¦ 每箱的个数")
print("quick answer: the bin's center ¦ 快速答案：箱的中心", ((edges[b] + edges[b + 1]) / 2).round(3))

# %% Repeat inside that bin ¦ 在那一箱里再来一次
# > Each round makes the range 16 times narrower. ¦ 每一轮把范围缩小到 1/16。
below, rows = (data < low).sum(), []
for step in range(4):
    counts, b, edges, below = middle_bin(data, below, low, high, target)
    low, high = edges[b], edges[b + 1]
    rows.append([step + 1, f"{low:.4f} – {high:.4f}", int(counts[b])])
show.table(["round ¦ 轮", "range ¦ 范围", "values left ¦ 剩下几个"], rows)
print("true median ¦ 真实中位数", np.median(data).round(4))
assert low <= np.median(data) <= high
