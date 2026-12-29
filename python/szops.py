# %% Data with an error limit ¦ 带误差上限的数据
# > A smooth curve with a flat part. Every value may change by at most 0.01. ¦ 一条平滑曲线，有一段是平的。每个值最多允许改变 0.01。
import numpy as np
import show

t = np.linspace(0, 1, 64)
data = np.where(t < 0.5, 0.8, 0.8 + np.sin(8 * (t - 0.5)) / 2)
eps = 0.01
show.line(t, {"data ¦ 数据": data}, title="Input ¦ 输入")

# %% Compress: round, then neighbour differences ¦ 压缩：取整，再求相邻差
# > Dividing by 2 × eps and rounding keeps the error within eps. Each block of 8 stores its first integer and the differences. ¦ 除以 2 × eps 再取整，误差不超过 eps。每 8 个数一块，存第一个整数和后面的差。
q = np.round(data / (2 * eps)).astype(int).reshape(-1, 8)
first = q[:, 0]
diffs = np.diff(q, axis=1)
show.table(["block ¦ 块", "first ¦ 首值", "differences ¦ 差"], [[i, int(f), " ".join(map(str, d))] for i, (f, d) in enumerate(zip(first, diffs))])

# %% The mean, on integers ¦ 在整数上求均值
# > A block whose differences are all 0 is constant: use first × 8. Multiply by 2 × eps only once, at the end. ¦ 差全为 0 的块是常数块：直接用 首值 × 8。最后只乘一次 2 × eps。
total, skipped = 0, 0
for f, d in zip(first, diffs):
    if not d.any():
        total += f * 8
        skipped += 1
    else:
        total += f * 8 + np.cumsum(d).sum()
mean = total / data.size * 2 * eps
print("mean ¦ 均值", mean.round(4), " true ¦ 真实值", data.mean().round(4))
print("constant blocks ¦ 常数块", skipped, "/", len(first))
print("within eps ¦ 误差在 eps 内", abs(mean - data.mean()) <= eps)

# %% Adding a constant touches only the first values ¦ 加常数只改首值
# > 0.5 is 25 steps of 0.02. The differences are left alone. ¦ 0.5 是 25 个 0.02。差值完全不动。
shifted_first = first + round(0.5 / (2 * eps))
rebuilt = np.column_stack([shifted_first, shifted_first[:, None] + np.cumsum(diffs, axis=1)]).ravel() * 2 * eps
print("largest error ¦ 最大误差", abs(rebuilt - (data + 0.5)).max().round(4))
