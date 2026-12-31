# %% One pixel, six dates, two bands ¦ 一个像素，六个日期，两个波段
# > The last date is a cloud that the mask missed: bright in both bands. ¦ 最后一个日期是没被掩码发现的云：两个波段都很亮。
import numpy as np
import show

red = np.array([0.09, 0.05, 0.12, 0.06, 0.13, 0.55])
nir = np.array([0.30, 0.42, 0.22, 0.38, 0.36, 0.60])
X = np.column_stack([red, nir])
show.table(["date ¦ 日期", "red ¦ 红", "NIR ¦ 近红外"], [[i + 1, *row] for i, row in enumerate(X)])

# %% Medoid: the date with the smallest total distance ¦ medoid：到其他日期总距离最小的日期
# > It is always one of the real observations. ¦ 它一定是某一次真实观测。
distance = np.linalg.norm(X[:, None] - X[None], axis=2)
total = distance.sum(axis=1)
best = int(total.argmin())
show.bars(total, labels=range(1, 7), mark=[best], title="Total distance to the other dates ¦ 到其他日期的总距离")
print("medoid ¦ medoid", X[best], " date ¦ 日期", best + 1)

# %% Compare with other ways to merge ¦ 与其他合并方式比较
# > The geometric median also treats the bands together, but its answer need not be a real observation. ¦ 几何中位数也把波段放在一起考虑，但答案不一定是真实观测。
def geometric_median(X, steps=200):
    y = X.mean(axis=0)
    for _ in range(steps):
        w = 1 / np.maximum(np.linalg.norm(X - y, axis=1), 1e-9)
        y = (X * w[:, None]).sum(axis=0) / w.sum()
    return y

rows = []
for name, p in [("mean ¦ 均值", X.mean(axis=0)), ("median per band ¦ 逐波段中位数", np.median(X, axis=0)),
                ("geometric median ¦ 几何中位数", geometric_median(X)), ("medoid ¦ medoid", X[best])]:
    seen = "yes ¦ 是" if (abs(X - p).max(axis=1) < 1e-9).any() else "no ¦ 否"
    rows.append([name, *p, (p[1] - p[0]) / (p[1] + p[0]), seen])
show.table(["method ¦ 方法", "red ¦ 红", "NIR ¦ 近红外", "NDVI", "a real date? ¦ 是真实日期？"], rows)
