# %% Two visits to one place ¦ 同一地点拍了两次
# > The second picture is the first one with small changes. ¦ 第二张图就是第一张加上一点小变化。
import numpy as np
import show

rng = np.random.default_rng(3)
scene = np.array(show.photo(32)) // 2 + 40
old = scene + rng.integers(-15, 16, scene.shape)            # detail that both share ¦ 两张图共有的细节
new = old + rng.integers(-3, 4, old.shape)                  # changes of at most 3 ¦ 变化最多为 3
show.images([("last week ¦ 上周", old), ("this week ¦ 这周", new)])

# %% Both sides hold the reference ¦ 两端都有参考
# > Compare guessing from the left neighbor with guessing from last week's picture. Entropy estimates the bits. ¦ 比较两种猜法：用左边的邻居猜，和用上周的图猜。用熵来估计比特数。
def bits(a):
    p = np.unique(a, return_counts=True)[1] / a.size
    return float(-(p * np.log2(p)).sum())

from_neighbor = np.diff(new, axis=1, prepend=128)
from_reference = new - old
show.bars([bits(new), bits(from_neighbor), bits(from_reference)], labels=["raw values ¦ 原始数值", "from neighbor ¦ 用邻居猜", "from reference ¦ 用参考猜"], title="Bits per pixel ¦ 每像素比特数")
print("exact again ¦ 精确还原", np.array_equal(old + from_reference, new))

# %% Only the decoder holds the reference ¦ 只有解码端有参考
# > The encoder sends a remainder and never sees the old picture. The decoder picks the closest value with that remainder. ¦ 编码端只发余数，从没看过旧图。解码端在余数相同的数里，挑离参考最近的一个。
def encode(x, groups):
    return x % groups

def decode(remainder, groups, reference):
    step = (remainder - reference) % groups
    return reference + np.where(step > groups / 2, step - groups, step)

rows = []
for groups in [2, 4, 8, 16]:
    decoded = decode(encode(new, groups), groups, old)
    rows.append([groups, np.log2(groups), f"{(decoded != new).mean():.0%}"])
show.table(["groups ¦ 组数", "bits per pixel ¦ 每像素比特数", "wrong pixels ¦ 解错的像素"], rows)

# %% When the reference stops being similar ¦ 参考不再相似时
# > A cloud covers one corner. With the reference on both sides, bits go up. With it only at the decoder, pixels go wrong. ¦ 一片云盖住了一角。两端都有参考时，比特变多；只有解码端有时，像素会解错。
cloudy = new.copy()
cloudy[4:16, 4:18] = rng.integers(215, 246, (12, 14))
decoded = decode(encode(cloudy, 8), 8, old)
print("both sides, bits per pixel ¦ 两端都有，每像素比特数", round(bits(from_reference), 2), "->", round(bits(cloudy - old), 2))
print("decoder only, wrong pixels ¦ 只有解码端有，解错的像素", f"{(decoded != cloudy).mean():.0%}")
show.images([("true picture ¦ 真实的图", cloudy), ("decoded with 8 groups ¦ 用 8 组解码", decoded)])

# %% Send only the tiles that changed ¦ 只发变化的图块
# > The idea of Earth+: compare tile by tile and skip those that look the same. Skipped tiles come from the old picture, so this is lossy. ¦ Earth+ 的思路：逐块比较，看着一样的就不发。不发的图块直接用旧图，所以是有损的。
tiles = lambda a: a.reshape(4, 8, 4, 8).swapaxes(1, 2)       # 4×4 tiles of 8×8 pixels ¦ 4×4 个图块，每块 8×8 像素
change = abs(tiles(cloudy) - tiles(old)).mean(axis=(2, 3))
send = change > 5
shown = np.where(send.repeat(8, axis=0).repeat(8, axis=1), cloudy, old)
show.grid(change.round(1), title="Average change of each tile ¦ 每个图块的平均变化", mark=[tuple(t) for t in np.argwhere(send)])
print("tiles sent ¦ 发送的图块", int(send.sum()), "/ 16")
print("largest error in skipped tiles ¦ 没发的图块里最大的误差", abs(shown - cloudy).max())
