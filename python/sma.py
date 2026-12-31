# %% A big column, cut into buckets ¦ 一长列数，切成小桶
# > 10,000 temperatures in time order. We store only a few numbers per bucket of 100. ¦ 按时间排列的一万个温度。每 100 个一桶，每桶只存几个数。
import numpy as np
import show

rng = np.random.default_rng(6)
t = np.arange(10_000)
temperature = 15 + 12 * np.sin(2 * np.pi * t / 10_000) + rng.normal(0, 1, t.size)
buckets = temperature.reshape(100, 100)
low, high, total, count = buckets.min(axis=1), buckets.max(axis=1), buckets.sum(axis=1), np.full(100, 100)
show.table(["bucket ¦ 桶", "min ¦ 最小", "max ¦ 最大", "sum ¦ 总和", "count ¦ 个数"], [[i, low[i], high[i], total[i], 100] for i in range(3)])

# %% The mean of all values above 20 ¦ 所有高于 20 的值的均值
# > A bucket entirely above 20 uses its stored sum. One entirely below is skipped. Only the undecided ones are opened. ¦ 整桶都高于 20，直接用存好的总和；整桶都低于 20，跳过；只有拿不准的才打开。
def mean_above(limit):
    inside, outside = low > limit, high <= limit
    unsure = ~inside & ~outside
    opened = buckets[unsure]
    s = total[inside].sum() + opened[opened > limit].sum()
    n = count[inside].sum() + (opened > limit).sum()
    return s / n, inside.sum(), outside.sum(), unsure.sum()

value, inside, outside, unsure = mean_above(20)
show.bars([inside, outside, unsure], labels=["use the sum ¦ 用总和", "skip ¦ 跳过", "open ¦ 打开"], title="100 buckets ¦ 100 个桶")
print("mean ¦ 均值", value.round(3), " check ¦ 核对", temperature[temperature > 20].mean().round(3))

# %% Order matters ¦ 顺序很重要
# > Shuffle the column and every bucket holds a bit of everything. ¦ 把这列数打乱，每个桶里什么都有一点。
buckets = rng.permutation(temperature).reshape(100, 100)
low, high, total = buckets.min(axis=1), buckets.max(axis=1), buckets.sum(axis=1)
value, inside, outside, unsure = mean_above(20)
print("opened after shuffling ¦ 打乱后要打开", unsure, "/ 100")
