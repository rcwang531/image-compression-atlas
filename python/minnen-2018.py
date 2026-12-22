# %% Latents that resemble their neighbors ¦ 与邻居相似的潜变量
# > Simulated: a smooth pattern plus noise whose strength differs between the left and right halves. ¦ 模拟数据：平滑的图案加噪声，左右两半噪声强度不同。
import math
import numpy as np
import show

rng = np.random.default_rng(0)
i, j = np.mgrid[:32, :32]
strength = np.where(j < 16, 0.7, 3.0)
y = np.round(12 * np.sin(i / 5) + 9 * np.cos(j / 4) + rng.normal(0, strength)).astype(int)
show.images([("latents ¦ 潜变量", y)], signed=True)

def bits(value, mu, sigma):
    cdf = lambda v: 0.5 * (1 + math.erf((v - mu) / (sigma * math.sqrt(2))))
    return -math.log2(max(cdf(value + 0.5) - cdf(value - 0.5), 1e-9))

def total(mu, sigma):
    return sum(bits(*v) for v in zip(y.ravel(), np.broadcast_to(mu, y.shape).ravel(), np.broadcast_to(sigma, y.shape).ravel()))

# %% Global hint: the hyperprior ¦ 全局线索：超先验
# > One mean and one width per 8×8 region, sent first. We charge 6 bits for each of the two numbers. ¦ 每个 8×8 区域一个均值和一个宽度，最先发送。两个数各按 6 比特计费。
regions = y.reshape(4, 8, 4, 8)
expand = lambda m: m.repeat(8, axis=0).repeat(8, axis=1)
region_mean = expand(np.round(regions.mean(axis=(1, 3))))
region_width = expand(np.round(regions.std(axis=(1, 3)), 1))
side = 16 * 2 * 6
show.images([("mean from the hint ¦ 线索给出的均值", region_mean)], signed=True)

# %% Local hint: a masked window ¦ 局部线索：带掩码的窗口
# > Only the left, upper-left, upper and upper-right latents are visible. The weights are fitted by least squares, as a stand-in for the masked convolution. ¦ 只能看到左、左上、上、右上的潜变量。权重用最小二乘拟合，代替带掩码的卷积。
padded = np.pad(y, ((1, 0), (1, 1)))
context = np.stack([padded[1:, :-2], padded[:-1, :-2], padded[:-1, 1:-1], padded[:-1, 2:]], axis=-1).reshape(-1, 4)
weights, *_ = np.linalg.lstsq(context, y.ravel(), rcond=None)
local_mean = (context @ weights).reshape(32, 32)
show.bars(weights, labels=["left ¦ 左", "up-left ¦ 左上", "up ¦ 上", "up-right ¦ 右上"], title="Weights of the context ¦ 上下文的权重")

# %% Merge both hints ¦ 合并两条线索
# > A small network does this in the paper. Here least squares mixes both means, and the hint supplies the width of what remains. ¦ 论文里由小网络完成。这里用最小二乘混合两个均值，再由线索给出剩余误差的宽度。
both = np.concatenate([context, region_mean.reshape(-1, 1), np.ones((1024, 1))], axis=1)
mix, *_ = np.linalg.lstsq(both, y.ravel(), rcond=None)
merged_mean = (both @ mix).reshape(32, 32)
error = y - merged_mean
merged_width = expand(np.maximum(np.round(error.reshape(4, 8, 4, 8).std(axis=(1, 3)), 1), 0.3))
results = [total(0, y.std()), side + total(region_mean, np.maximum(region_width, 0.3)), total(local_mean, (y - local_mean).std()), side + total(merged_mean, merged_width)]
show.bars(np.array(results) / 1024, labels=["neither ¦ 都不用", "hyperprior ¦ 超先验", "context ¦ 上下文", "both ¦ 两者"], title="Bits per latent, side information included ¦ 每个潜变量的比特数（含边信息）")
