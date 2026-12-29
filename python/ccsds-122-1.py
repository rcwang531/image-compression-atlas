# %% Eight bands that look alike ¦ 八个相似的波段
# > Simulated: every band mixes the same two ground patterns in different amounts, plus a little noise. ¦ 模拟数据：每个波段都由同样两种地面图案按不同比例混合，再加一点噪声。
import numpy as np
import show

rng = np.random.default_rng(2)
SIZE, BANDS = 48, 8
photo = np.array(show.photo(SIZE), dtype=float)
i, j = np.mgrid[:SIZE, :SIZE]
crops = 60.0 * (((i // 8) + (j // 12)) % 2)                 # fields that shine in the near-infrared ¦ 在近红外里很亮的田块
bands = np.array([(1 - 0.08 * z) * photo + (z / 7) ** 2 * 1.5 * crops + rng.normal(0, 1.5, photo.shape) for z in range(BANDS)])
show.images([(f"band {z} ¦ 波段 {z}", bands[z]) for z in (0, 3, 7)])

# %% One pair, one rotation ¦ 一对波段，一次旋转
# > Rotate two bands by the angle that packs most of the energy into the first output. The second output is nearly empty. ¦ 把两个波段旋转一个角度，让能量尽量集中到第一个输出，第二个输出就几乎空了。
def rotate_pair(a, b):
    angle = 0.5 * np.arctan2(2 * (a * b).mean(), (a * a).mean() - (b * b).mean())
    return np.cos(angle) * a + np.sin(angle) * b, -np.sin(angle) * a + np.cos(angle) * b

means = bands.mean(axis=(1, 2), keepdims=True)
flat = bands - means
strong, weak = rotate_pair(flat[0], flat[1])
show.table(["", "variance ¦ 方差"], [["band 0 ¦ 波段 0", flat[0].var()], ["band 1 ¦ 波段 1", flat[1].var()],
           ["strong output ¦ 强输出", strong.var()], ["weak output ¦ 弱输出", weak.var()]])

# %% A tree of pairs: the POT idea ¦ 一棵成对的树：POT 的思路
# > Pass on only the strong outputs and pair them again. Eight bands need just 7 rotations. The standard uses exactly reversible integer steps; plain rotations are used here. ¦ 只把强输出传到下一层，再两两配对。八个波段只要 7 次旋转。标准里用可以精确还原的整数步骤，这里用普通旋转。
level, weak_ones, rotations = list(flat), [], 0
while len(level) > 1:
    pairs = [rotate_pair(level[n], level[n + 1]) for n in range(0, len(level), 2)]
    rotations += len(pairs)
    weak_ones = [w for _, w in pairs] + weak_ones
    level = [s for s, _ in pairs]
pot = np.array(level + weak_ones)
_, vectors = np.linalg.eigh(np.cov(flat.reshape(BANDS, -1)))
klt = (vectors[:, ::-1].T @ flat.reshape(BANDS, -1)).reshape(flat.shape)
share = lambda t: 100 * np.sort(t.var(axis=(1, 2)))[::-1].cumsum() / t.var(axis=(1, 2)).sum()
print("rotations: ¦ 旋转次数：", rotations)
show.line(range(1, BANDS + 1), {"no transform ¦ 不变换": share(flat), "pairs (POT) ¦ 成对旋转（POT）": share(pot), "KLT ¦ KLT": share(klt)},
          title="Energy in the largest n outputs, % ¦ 最大的 n 个输出所占能量（%）")

# %% Then compress each output as a picture ¦ 再把每个输出当作图像压缩
# > Same rounding step everywhere, so the error is about the same. A one-level Haar wavelet and entropy stand in for CCSDS 122. ¦ 取整步长都一样，所以误差也差不多。这里用一层 Haar 小波加熵估计来代替 CCSDS 122。
def bits(image, step=6.0):
    a, b, c, d = image[::2, ::2], image[::2, 1::2], image[1::2, ::2], image[1::2, 1::2]
    total = 0
    for part in (a + b + c + d, a - b + c - d, a + b - c - d, a - b - c + d):
        _, n = np.unique(np.round(part / 2 / step), return_counts=True)
        total += -(n * np.log2(n / n.sum())).sum()
    return total
show.bars([float(sum(bits(x) for x in t) / flat.size) for t in (flat, pot, klt)],
          labels=["each band alone ¦ 各波段单独", "pairs (POT) ¦ 成对旋转（POT）", "KLT ¦ KLT"], title="Bits per sample ¦ 每样本比特数")
