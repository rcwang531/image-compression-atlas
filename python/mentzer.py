# %% A lossy base plus what is missing ¦ 有损底图加上缺失的部分
# > A coarse DCT codec stands in for BPG. ¦ 用一个粗糙的 DCT 编码器代替 BPG。
import numpy as np
import show

photo = np.array(show.photo(64))
k, n = np.arange(8)[:, None], np.arange(8)[None, :]
C = np.sqrt(2 / 8) * np.cos(np.pi * (2 * n + 1) * k / 16)
C[0] = np.sqrt(1 / 8)

def entropy_bits(v):
    _, count = np.unique(v, return_counts=True)
    return -(count * np.log2(count / count.sum())).sum()

def make_base(step):
    blocks = photo.reshape(8, 8, 8, 8).transpose(0, 2, 1, 3) - 128.0
    q = np.round(C @ blocks @ C.T / step)
    decoded = (C.T @ (q * step) @ C + 128).transpose(0, 2, 1, 3).reshape(64, 64)
    return np.clip(np.round(decoded), 0, 255).astype(int), entropy_bits(q)

base, base_bits = make_base(20)
r = photo - base
show.images([("original ¦ 原图", photo), ("base b ¦ 底图 b", base)])
show.images([("residual r ¦ 残差 r", r)], signed=True)

# %% The base tells where the residual will be large ¦ 底图能告诉我们哪里残差大
# > Busy places in the base mean busy residuals. One formula plays the network's part: activity in, width out. ¦ 底图里热闹的地方，残差也热闹。这里用一个公式扮演网络：输入活跃度，输出宽度。
p = np.pad(base, 2, mode="edge").astype(float)
windows = np.lib.stride_tricks.sliding_window_view(p, (5, 5))
activity = windows.std(axis=(2, 3))
groups = np.digitize(activity, np.quantile(activity, [0.2, 0.4, 0.6, 0.8]))
width = np.array([abs(r[groups == g]).mean() for g in range(5)])
show.bars(width, labels=["calm ¦ 平静", "2", "3", "4", "busy ¦ 热闹"], title="Average |r|, by activity of the base ¦ 按底图活跃度分组的平均 |r|")

# %% Give every pixel its own distribution, all at once ¦ 一次给每个像素一个自己的分布
# > The whole base is known before any residual is decoded, so nothing has to wait. ¦ 解码任何残差之前，整张底图都已知，所以谁也不用等。
def laplace_bits(r, scale):
    cdf = lambda v: np.where(v < 0, 0.5 * np.exp(v / scale), 1 - 0.5 * np.exp(-v / scale))
    return -np.log2(np.maximum(cdf(r + 0.5) - cdf(r - 0.5), 1e-9))

scale = np.maximum(width, 0.3)[groups]
cost = laplace_bits(r, scale)
show.images([("predicted width ¦ 预测的宽度", scale * 25), ("bits spent ¦ 花的比特", cost * 25)])

# %% How good should the base be? ¦ 底图应该多好？
# > The encoder picks the base quality with the smallest total; in the paper a small classifier guesses it. ¦ 编码器选总量最小的底图质量；论文里由一个小分类器来猜。
rows = []
for step in [0.7, 1.5, 3, 6, 12, 25]:
    base, base_bits = make_base(step)
    r = photo - base
    windows = np.lib.stride_tricks.sliding_window_view(np.pad(base, 2, mode="edge").astype(float), (5, 5))
    activity = windows.std(axis=(2, 3))
    groups = np.digitize(activity, np.quantile(activity, [0.2, 0.4, 0.6, 0.8]))
    width = np.array([max(abs(r[groups == g]).mean(), 0.3) if (groups == g).any() else 1 for g in range(5)])
    residual_bits = laplace_bits(r, width[groups]).sum()
    rows.append([step, base_bits / 4096, residual_bits / 4096, (base_bits + residual_bits) / 4096])
show.table(["base step ¦ 底图步长", "base ¦ 底图", "residual ¦ 残差", "total ¦ 合计"], rows, title="Bits per pixel ¦ 每像素比特数")
print("base + residual = original: ¦ 底图 + 残差 = 原图：", np.array_equal(base + r, photo))
