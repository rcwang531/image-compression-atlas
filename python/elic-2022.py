# %% Latents with channels ¦ 带通道的潜变量
# > Simulated: 8 channels that share a pattern, with most of the energy in the first ones. ¦ 模拟数据：8 个通道共享同一图案，能量集中在前几个通道。
import math
import numpy as np
import show

rng = np.random.default_rng(0)
i, j = np.mgrid[:16, :16]
shared = np.sin(i / 3) * np.cos(j / 2.5)
energy = [14, 9, 5, 3, 2, 1.5, 1, 0.7]
y = np.stack([np.round(e * (shared * rng.choice([-1, 1]) + 0.25 * rng.normal(size=(16, 16)))) for e in energy])
show.bars([abs(c).mean() for c in y], labels=range(8), title="Average size per channel ¦ 各通道的平均大小")

# %% Uneven groups: small ones first ¦ 不均匀分组：先小后大
# > The energetic channels get their own group and then help all later ones. ELIC splits 320 channels into 16, 16, 32, 64 and 192. ¦ 能量大的通道单独成组，之后帮助所有后面的通道。ELIC 把 320 个通道分成 16、16、32、64、192。
groups = [[0], [1], [2, 3], [4, 5, 6, 7]]
checker = (i + j) % 2 == 0
show.grid(checker[:6, :6] * 255, title="Checkerboard: white (anchors) first, then black ¦ 棋盘格：先白格（锚点），后黑格")

# %% Decode in passes ¦ 分遍解码
# > In every pass, all its positions are predicted at once from what is already decoded: earlier channels, and for the second half also the four neighbors. ¦ 每一遍里，所有位置都根据已解码的内容同时预测：前面的通道；后一半位置还能看到四个邻居。
def neighbor_mean(c):
    p = np.pad(c, 1)
    return (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:]) / 4

def code(target, clues):
    """Predict target from the clues (least squares stands in for the network); return bits per value."""
    X = np.stack(clues + [np.ones(target.shape)], axis=-1)
    weights, *_ = np.linalg.lstsq(X, target, rcond=None)
    error = target - X @ weights
    sigma = max(error.std(), 0.2)
    cdf = lambda v: 0.5 * (1 + math.erf(v / (sigma * math.sqrt(2))))
    return -np.mean([math.log2(max(cdf(e + 0.5) - cdf(e - 0.5), 1e-9)) for e in error])

rows, passes = [], 0
total = {"alone ¦ 单独": 0, "channels ¦ 通道": 0, "channels + checkerboard ¦ 通道 + 棋盘格": 0}
for g, members in enumerate(groups):
    earlier = [c for group in groups[:g] for c in group]
    for c in members:
        for half in (checker, ~checker):
            clues = [y[e][half] for e in earlier]
            alone, channels = code(y[c][half], []), code(y[c][half], clues)
            is_anchor = half is checker
            both = channels if is_anchor else code(y[c][half], clues + [neighbor_mean(y[c])[half]])
            for name, bits in zip(total, (alone, channels, both)):
                total[name] += bits / 16
    passes += 2
    rows.append([g + 1, str(members), str(earlier), passes])
show.table(["group ¦ 组", "channels ¦ 通道", "helped by ¦ 参考", "passes so far ¦ 累计遍数"], rows)

# %% Bits and speed ¦ 比特与速度
# > Both hints save bits, and the number of passes does not depend on the image size. ¦ 两种线索都省比特，而且遍数与图像大小无关。
show.bars(total.values(), labels=total, title="Bits per latent ¦ 每个潜变量的比特数")
show.table(["context ¦ 上下文", "passes for a 100×100 grid ¦ 100×100 网格需要的遍数"], [["one position at a time ¦ 逐个位置", 100 * 100], ["checkerboard, 4 groups ¦ 棋盘格，4 组", passes]])
