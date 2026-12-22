# %% Averages plus two extra bits are exact ¦ 平均值加两个比特就是精确的
# > The sum of four whole numbers divided by 4 leaves a remainder of 0, 1, 2 or 3. Store the rounded average and that remainder. ¦ 四个整数之和除以 4，余数只能是 0、1、2、3。存下取整的平均值和这个余数即可。
import numpy as np
import show

photo = np.array(show.photo(64))

def shrink(x):
    a, b, c, d = x[0::2, 0::2], x[0::2, 1::2], x[1::2, 0::2], x[1::2, 1::2]
    total = a + b + c + d
    small = (total + 1) // 4                                 # rounded average ¦ 取整的平均
    return small, total - 4 * small, (a, b, c, d)            # remainder: -1, 0, 1 or 2 ¦ 余数：-1、0、1、2

levels, x = [], photo
for _ in range(3):
    small, remainder, pixels = shrink(x)
    levels.append((small, remainder, pixels))
    x = small
show.images([("64×64", photo)] + [(f"{len(l[0])}×{len(l[0])}", l[0]) for l in levels])

# %% The fourth pixel is free ¦ 第四个像素免费
# > Three pixels and the exact sum give the fourth by subtraction. ¦ 有了三个像素和精确的总和，第四个用减法就能得到。
small, remainder, (a, b, c, d) = levels[0]
fourth = 4 * small + remainder - a - b - c
print("one block: ¦ 一个块：", a[20, 20], b[20, 20], c[20, 20], "?  -> ", fourth[20, 20], " true: ¦  真值：", d[20, 20])
print("right everywhere: ¦ 处处正确：", np.array_equal(fourth, d))

# %% Guess the other three from the thumbnail ¦ 其余三个从缩略图猜
# > Each guess also uses the pixels of the block already decoded. All blocks work in parallel. A formula replaces the network here. ¦ 每次猜测还会用到块内已解码的像素。所有块并行处理。这里用公式代替网络。
def guesses(small, remainder, a, b):
    p = np.pad(small, 1, mode="edge").astype(float)
    dx, dy = (p[1:-1, 2:] - p[1:-1, :-2]) / 8, (p[2:, 1:-1] - p[:-2, 1:-1]) / 8        # slopes of the thumbnail ¦ 缩略图的坡度
    mean = small + remainder / 4
    guess_a = mean - dx - dy
    guess_b = (4 * mean - a) / 3 + 2 * dx / 3 - 2 * dy / 3                             # the remaining pixels average this ¦ 剩余像素的平均
    guess_c = (4 * mean - a - b) / 2 - dx
    return guess_a, guess_b, guess_c

ga, gb, gc = guesses(small, remainder, a, b)
show.images([("miss, pixel 1 ¦ 误差，像素 1", a - ga), ("miss, pixel 2 ¦ 误差，像素 2", b - gb), ("miss, pixel 3 ¦ 误差，像素 3", c - gc)], signed=True)

# %% Add up all levels ¦ 把所有层加起来
# > The smallest thumbnail is stored raw. ¦ 最小的缩略图按原始像素存储。
def entropy_bits(values):
    _, n = np.unique(np.round(values), return_counts=True)
    return -(n * np.log2(n / n.sum())).sum()

rows, total = [], 0
for small, remainder, (a, b, c, d) in levels:
    misses = sum(entropy_bits(x - g) for x, g in zip((a, b, c), guesses(small, remainder, a, b)))
    rows.append([f"{2 * len(small)}×{2 * len(small)}", misses, 2 * small.size])
    total += misses + 2 * small.size
raw = levels[-1][0].size * 8
rows.append(["8×8 raw ¦ 8×8 原始", raw, 0])
show.table(["level ¦ 层", "bits for pixels ¦ 像素比特", "bits for remainders ¦ 余数比特"], rows)
print("total: ¦ 合计：", round((total + raw) / 4096, 2), "bits per pixel, lossless ¦ 比特/像素，无损")
