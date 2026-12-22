# %% The image lives in grids of several sizes ¦ 图像存放在几种尺寸的网格里
# > Coarse grids carry smooth areas, fine grids carry detail. Decoding enlarges every grid and adds them up; COOL-CHIC replaces the sum with a tiny network. ¦ 粗网格负责平滑区域，细网格负责细节。解码时把每个网格放大再相加；COOL-CHIC 用一个小网络代替求和。
import math
import numpy as np
import show

photo = np.array(show.photo(32)) - 128.0
sizes = [32, 16, 8, 4]
STEP = 8                                                   # latents are whole multiples of this ¦ 潜变量是它的整数倍

def enlarge(grid):
    k = 32 // len(grid)
    return grid.repeat(k, axis=0).repeat(k, axis=1)

def shrink(image, n):
    k = 32 // n
    return image.reshape(n, k, n, k).sum(axis=(1, 3))

def decode(grids):
    return sum(enlarge(g) for g in grids) * STEP

print("latents per grid: ¦ 每个网格的潜变量数：", [n * n for n in sizes])

# %% Encoding is overfitting to this one image ¦ 编码就是对这一张图过拟合
# > Adjust the grids by gradient descent to lower distortion + λ × rate. The rate term pulls every latent toward 0. A straight-through step pretends that rounding has slope 1. ¦ 用梯度下降调整网格，降低 失真 + λ × 码率。码率项把每个潜变量往 0 拉。直通估计则假装取整的斜率为 1。
def fit(lam, steps=300):
    grids = [np.zeros((n, n)) for n in sizes]
    curve = []
    for step in range(steps):
        rate = 0.2 * (1 - step / steps)                         # smaller steps toward the end ¦ 越到后面步子越小
        error = decode([np.round(g) for g in grids]) - photo
        curve.append(np.mean(error**2))
        for g, n in zip(grids, sizes):
            pull = lam * np.tanh(3 * g)                     # slope of a smooth |g| ¦ 平滑版 |g| 的斜率
            g -= rate * (shrink(error, n) / STEP + pull) / (32 // n) ** 2    # one step per covered pixel ¦ 按覆盖的像素数归一
    return [np.round(g).astype(int) for g in grids], curve

grids, curve = fit(0.3)
show.line(range(0, 300, 10), {"MSE": curve[::10]}, title="Error while encoding ¦ 编码过程中的误差", xlabel="step ¦ 步数")
show.images([(f"grid {n}×{n} ¦ 网格 {n}×{n}", g) for g, n in zip(grids, sizes)], signed=True)

# %% A tiny entropy model per grid ¦ 每个网格一个小熵模型
# > It looks at two decoded neighbors and gives a center and width; Laplace probabilities turn into bits. The real one is a small network looking at 12 neighbors, also fitted to this image. ¦ 它看两个已解码的邻居，给出中心和宽度；再由 Laplace 概率得到比特。真正的模型是看 12 个邻居的小网络，同样针对这张图拟合。
def grid_bits(g):
    p = np.pad(g, ((1, 0), (1, 0)))
    clues = np.stack([p[1:, :-1].ravel(), p[:-1, 1:].ravel()], axis=1)
    weights, *_ = np.linalg.lstsq(clues, g.ravel(), rcond=None)
    weights = np.round(weights, 2)
    error = g.ravel() - clues @ weights
    scale = max(abs(error).mean(), 0.05)
    cdf = lambda v: np.where(v < 0, 0.5 * np.exp(np.minimum(v, 0) / scale), 1 - 0.5 * np.exp(-np.maximum(v, 0) / scale))
    bits = -np.log2(np.maximum(cdf(error + 0.5) - cdf(error - 0.5), 1e-9)).sum()
    return bits + 3 * 8                                     # plus three small numbers for the model ¦ 外加模型的三个小数字

show.bars([grid_bits(g) for g in grids], labels=[f"{n}×{n}" for n in sizes], title="Bits per grid ¦ 各网格的比特数")

# %% λ sets the size of the file ¦ λ 决定文件大小
# > Here λ multiplies the rate, so a larger λ gives a smaller, rougher file. ¦ 这里 λ 乘在码率上，所以 λ 越大，文件越小也越粗糙。
rows, pictures = [], [("original ¦ 原图", photo + 128)]
for lam in [0.3, 1, 3]:
    grids, _ = fit(lam)
    decoded = decode(grids)
    bpp = sum(grid_bits(g) for g in grids) / 1024
    rows.append([lam, bpp, np.mean((decoded - photo) ** 2)])
    pictures.append((f"λ={lam}, {bpp:.2f} bpp", decoded + 128))
show.images(pictures)
show.table(["λ", "bpp", "MSE"], rows)
