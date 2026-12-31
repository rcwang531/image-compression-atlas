# %% Seven dates of one scene ¦ 同一地点的七个日期
# > Two bands, red and near infrared. A mask marks known clouds, but one cloud slipped through. ¦ 两个波段：红光和近红外。掩码标出了已知的云，但漏掉了一片。
import numpy as np
import show

rng = np.random.default_rng(5)
land = np.array(show.photo(32), float)
bands = np.stack([land * 0.5 + 20, 230 - land * 0.6])         # red, near infrared ¦ 红光、近红外
x = np.stack([bands * (0.9 + 0.03 * t) + rng.normal(0, 4, bands.shape) for t in range(7)])
mask = np.ones((7, 32, 32), bool)                             # True = clear ¦ True = 晴空
x[1, :, 2:14, 4:18], mask[1, 2:14, 4:18] = 250, False         # found by the mask ¦ 掩码发现了
x[4, :, 16:28, 12:28] = 250                                   # missed by the mask ¦ 掩码漏掉了
show.images([(f"date {t + 1}, red ¦ 日期 {t + 1}，红光", x[t, 0]) for t in (0, 1, 4)])

# %% Mean and median ¦ 均值和中位数
# > The mean mixes the missed cloud in. The median ignores it. ¦ 均值会混进漏掉的云，中位数不受影响。
seen = np.where(mask[:, None], x, np.nan)
mean, median = np.nanmean(seen, axis=0), np.nanmedian(seen, axis=0)
show.images([("mean ¦ 均值", mean[0]), ("median ¦ 中位数", median[0])])

# %% Medoid: copy one real date ¦ medoid：复制真实的一天
# > For each pixel, take the date whose two bands together are closest to all the others. ¦ 对每个像素，取两个波段合起来离其他日期最近的那一天。
distance = np.sqrt(((seen[:, None] - seen[None]) ** 2).sum(axis=2))
total = np.where(mask, np.nansum(distance, axis=1), np.inf)
best = total.argmin(axis=0)
medoid = np.take_along_axis(x, best[None, None], axis=0)[0]
show.images([("medoid ¦ 代表观测", medoid[0])])
truth = bands * (0.9 + 0.03 * 3)
show.table(["result ¦ 结果", "mean error ¦ 平均误差"], [[n, abs(r - truth).mean()] for n, r in
           [("mean ¦ 均值", mean), ("median ¦ 中位数", median), ("medoid ¦ 代表观测", medoid)]])

# %% A mean can be made from coefficients, a median cannot ¦ 均值可以用系数算，中位数不行
# > Transform each date, combine the coefficients, invert once. ¦ 对每个日期做变换，合并系数，只逆变换一次。
k, n = np.meshgrid(np.arange(32), np.arange(32), indexing="ij")
C = np.sqrt(2 / 32) * np.cos(np.pi * (2 * n + 1) * k / 64)
C[0] /= np.sqrt(2)
red = x[:, 0]
coefficients = C @ red @ C.T
from_mean = C.T @ coefficients.mean(axis=0) @ C
from_median = C.T @ np.median(coefficients, axis=0) @ C
print("mean, largest difference ¦ 均值，最大差别", abs(from_mean - red.mean(axis=0)).max().round(6))
print("median, largest difference ¦ 中位数，最大差别", abs(from_median - np.median(red, axis=0)).max().round(1))
