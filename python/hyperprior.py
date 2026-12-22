# %% Latents: quiet here, busy there ¦ 潜变量：有的地方安静，有的地方活跃
# > Simulated latents. Their size changes from region to region, but slowly. ¦ 模拟的潜变量。大小随区域变化，但变化缓慢。
import math
import numpy as np
import show

rng = np.random.default_rng(0)
i, j = np.mgrid[:32, :32]
true_scale = 0.3 + 12 * np.exp(-((i - 20) ** 2 + (j - 12) ** 2) / 60)
y = np.round(rng.normal(0, true_scale)).astype(int)
show.images([("latents y ¦ 潜变量 y", y)], signed=True)

# %% One bell curve for everything ¦ 所有位置共用一条钟形曲线
# > The probability of an integer is the area of the bell curve over its rounding interval. ¦ 一个整数的概率是钟形曲线在它取整区间上的面积。
def bits(value, sigma):
    cdf = lambda v: 0.5 * (1 + math.erf(v / (sigma * math.sqrt(2))))
    return -math.log2(max(cdf(value + 0.5) - cdf(value - 0.5), 1e-9))

one_sigma = y.std()
cost_one = np.array([[bits(v, one_sigma) for v in row] for row in y])
print("one σ = ¦ 单一 σ =", round(one_sigma, 2), "->", round(cost_one.sum()), "bits ¦ 比特")

# %% Hyper-encoder: a tiny map of "how busy" ¦ 超编码器：一张很小的“活跃度”图
# > z holds one rounded number per 4×4 area: the log of the typical size there. It is sent first. ¦ z 对每个 4×4 区域存一个取整后的数：那里典型大小的对数。它最先发送。
size = np.sqrt((y.reshape(8, 4, 8, 4) ** 2).mean(axis=(1, 3)) + 0.05)
z = np.round(2 * np.log2(size)).astype(int)
show.grid(z, title="Side information z ¦ 边信息 z", signed=True)
_, n = np.unique(z, return_counts=True)
side_bits = -(n * np.log2(n / n.sum())).sum()

# %% Hyper-decoder: a width for every position ¦ 超解码器：给每个位置一个宽度
# > Encoder and decoder both compute this σ map from z, so they agree on every probability. In the paper, networks do both jobs. ¦ 编码器和解码器都从 z 算出这张 σ 图，所以概率完全一致。论文里这两步都由网络完成。
sigma = np.maximum(2.0 ** (z / 2), 0.25).repeat(4, axis=0).repeat(4, axis=1)
cost_map = np.array([[bits(v, s) for v, s in zip(*rows)] for rows in zip(y, sigma)])
show.images([("σ map ¦ σ 图", sigma * 20), ("bits, one σ ¦ 比特，单一 σ", cost_one * 30), ("bits, σ map ¦ 比特，σ 图", cost_map * 30)])

# %% Does the map pay for itself? ¦ 这张图值回票价吗？
# > Count both streams. ¦ 两路码流都要算进去。
show.table(["", "bits for z ¦ z 的比特", "bits for y ¦ y 的比特", "total ¦ 合计"],
           [["one σ ¦ 单一 σ", 0, cost_one.sum(), cost_one.sum()], ["hyperprior ¦ 超先验", side_bits, cost_map.sum(), side_bits + cost_map.sum()]])
