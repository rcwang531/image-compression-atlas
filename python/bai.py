# %% The residual after a lossy base ¦ 有损底图之后的残差
# > Averages of 2×2 blocks play the part of the learned lossy base. ¦ 用 2×2 块的平均扮演学习型有损底图。
import numpy as np
import show

photo = np.array(show.photo(64))
base = np.round(photo.reshape(32, 2, 32, 2).mean(axis=(1, 3))).repeat(2, axis=0).repeat(2, axis=1).astype(int)
r = photo - base
show.images([("base ¦ 底图", base)])
show.images([("residual r ¦ 残差 r", r)], signed=True)

# %% A probability model for δ = 0 ¦ δ = 0 时的概率模型
# > For the lossless case, a table gives the probability of every residual value. (In the paper a network computes it for each pixel.) ¦ 无损情形下，一张表给出每个残差值的概率。（论文里由网络为每个像素计算。）
values = np.arange(-120, 121)
p = np.array([(r == v).sum() for v in values]) + 0.01
p = p / p.sum()
near = slice(110, 131)
show.bars(p[near], labels=values[near], title="p(r) for δ = 0 ¦ δ = 0 时的 p(r)")

# %% Merge bins: the model for any δ, for free ¦ 合并格子：任意 δ 的模型白送
# > Rounding with step 2δ+1 sends 2δ+1 neighboring values to one code, so their probabilities simply add up. ¦ 以步长 2δ+1 取整，会把 2δ+1 个相邻值归到同一编号，所以它们的概率直接相加。
def quantize(r, delta):
    return np.sign(r) * ((abs(r) + delta) // (2 * delta + 1))

def merged(delta):
    codes = quantize(values, delta)
    return {int(c): p[codes == c].sum() for c in np.unique(codes)}

table = merged(1)
show.bars([table[c] for c in range(-6, 7)], labels=range(-6, 7), title="p(code) for δ = 1: each bar is three old bars ¦ δ = 1 时的 p(编号)：每根柱子由三根合成")

# %% One model, many error bounds ¦ 一个模型，多种误差上限
# > Bits fall as δ grows, and no pixel ever breaks the bound. The paper also corrects a small drift: with δ > 0, the already decoded residuals the network looks at are themselves rounded. ¦ δ 越大比特越少，而且没有像素超出上限。论文还修正了一个小偏差：δ > 0 时，网络所参考的已解码残差本身也是取整过的。
rows = []
for delta in range(6):
    codes = quantize(r, delta)
    table = merged(delta)
    bits = -sum(np.log2(table[int(c)]) for c in codes.ravel()) / r.size
    decoded = base + codes * (2 * delta + 1)
    rows.append([delta, bits, abs(decoded - photo).max()])
show.table(["δ", "bits per pixel for the residual ¦ 残差的比特/像素", "largest error ¦ 最大误差"], rows)
