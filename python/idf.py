# %% Shift one half by a rounded function of the other ¦ 用一半算出整数，去平移另一半
# > t() can be anything, even a random network. The inverse computes the same integer and takes it away. ¦ t() 可以是任何东西，甚至随机网络。逆变换算出同一个整数再减掉。
import numpy as np
import show

rng = np.random.default_rng(0)
random_weights = rng.normal(0, 1, 3)

def t(a):
    return np.tanh(a @ random_weights / 100) * 50              # a "network" with random weights ¦ 权重随机的“网络”

def couple(a, b):
    return a, b - np.round(t(a)).astype(int)

def uncouple(a, b):
    return a, b + np.round(t(a)).astype(int)

a, b = np.array([52, 55, 61]), 66
print("in: ¦ 输入：", a, b, "  out: ¦   输出：", *couple(a, b), "  back: ¦   还原：", *uncouple(*couple(a, b)))

# %% Now learn t, so the outputs land near 0 ¦ 现在学习 t，让输出靠近 0
# > Each 2×2 patch has 4 pixels: 3 are kept and predict the 4th (the 75% / 25% split of the paper). Least squares stands in for training a deep network. ¦ 每个 2×2 小块有 4 个像素：保留 3 个去预测第 4 个（论文的 75% / 25% 划分）。用最小二乘代替训练深度网络。
photo = np.array(show.photo(64))
x = np.stack([photo[0::2, 0::2], photo[0::2, 1::2], photo[1::2, 0::2], photo[1::2, 1::2]], axis=-1).reshape(-1, 4)

def fit_layer(x, target):
    others = [k for k in range(4) if k != target]
    features = lambda v: np.concatenate([v[:, others], np.ones((len(v), 1))], axis=1)
    weights, *_ = np.linalg.lstsq(features(x), x[:, target], rcond=None)
    return target, lambda v: np.round(features(v) @ weights).astype(int)

_, shift = fit_layer(x, 3)
show.table(["kept ¦ 保留", "4th pixel ¦ 第 4 个像素", "shift ¦ 平移量", "output ¦ 输出"], [[str(x[k, :3].tolist()), x[k, 3], shift(x)[k], x[k, 3] - shift(x)[k]] for k in (0, 300, 700, 900)])

# %% Stack layers, changing the split each time ¦ 叠很多层，每次换一种划分
# > After each layer one more channel has turned into small integers. ¦ 每过一层，就又有一个通道变成了小整数。
def entropy(v):
    _, n = np.unique(v, return_counts=True)
    return -(n / n.sum() * np.log2(n / n.sum())).sum()

layers, y, track = [], x.copy(), []
track.append(np.mean([entropy(y[:, k]) for k in range(4)]))
for target in (3, 2, 1):
    layer = fit_layer(y, target)
    layers.append(layer)
    y[:, target] -= layer[1](y)
    track.append(np.mean([entropy(y[:, k]) for k in range(4)]))
show.bars(track, labels=["input ¦ 输入", "layer 1 ¦ 第 1 层", "layer 2 ¦ 第 2 层", "layer 3 ¦ 第 3 层"], title="Bits per pixel ¦ 每像素比特数")
show.images([(f"channel {k} ¦ 通道 {k}", y[:, k].reshape(32, 32)) for k in (0, 1, 2, 3)], signed=True)

# %% Undo the layers in reverse ¦ 倒序撤销各层
# > Every channel a layer reads is still unchanged by it, so each shift can be recomputed. ¦ 每一层读取的通道都没有被它自己改动，所以每次平移量都能重新算出。
back = y.copy()
for target, shift in reversed(layers):
    back[:, target] += shift(back)
print("restored exactly: ¦ 精确还原：", np.array_equal(back, x))
