# %% Lifting with a fixed predictor ¦ 使用固定预测器的提升
# > Split each row into even and odd samples; predict the odd ones. The 5/3 wavelet uses the average of the two neighbors. ¦ 把每行拆成偶数位和奇数位，再预测奇数位。5/3 小波用两个邻居的平均。
import numpy as np
import show

photo = np.array(show.photo(64))
even, odd = photo[:, 0::2], photo[:, 1::2]

def neighbors(even):
    """Six even samples around each odd one: two on each side in the row, one above, one below."""
    p = np.pad(even, ((1, 1), (1, 2)), mode="edge").astype(float)
    return np.stack([p[1:-1, 0:-3], p[1:-1, 1:-2], p[1:-1, 2:-1], p[1:-1, 3:], p[:-2, 1:-2], p[2:, 1:-2]], axis=-1)

def fixed_predict(even):
    n = neighbors(even)
    return np.floor((n[..., 1] + n[..., 2]) / 2).astype(int)

d_fixed = odd - fixed_predict(even)
show.images([("even ¦ 偶数位", even), ("odd ¦ 奇数位", odd)])
show.images([("detail, 5/3 ¦ 细节，5/3", d_fixed)], signed=True)

# %% Swap in a learned predictor ¦ 换上学习到的预测器
# > A small network sees six neighbors and learns the correction to the average. Its hidden layer is random and only the output is fitted, to keep the training to one line. ¦ 小网络看六个邻居，学习对平均值的修正。隐藏层取随机值，只拟合输出层，这样训练只要一行。
rng = np.random.default_rng(0)
W, b = rng.normal(0, 1, (6, 64)), rng.normal(0, 1, 64)

def features(even):
    n = neighbors(even).reshape(-1, 6)
    center = n[:, 1:3].mean(axis=1, keepdims=True)
    hidden = np.tanh((n - center) / 20 @ W + b)
    return np.concatenate([n - center, hidden], axis=1)

F = features(even)
correction = (odd - fixed_predict(even)).ravel()
out = np.linalg.solve(F.T @ F + 10 * np.eye(F.shape[1]), F.T @ correction)       # the training ¦ 训练

def learned_predict(even):
    return fixed_predict(even) + np.round(features(even) @ out).astype(int).reshape(even.shape)

d_learned = odd - learned_predict(even)
show.images([("detail, 5/3 ¦ 细节，5/3", d_fixed), ("detail, learned ¦ 细节，学习型", d_learned)], signed=True)

# %% Fewer bits for the details ¦ 细节花更少比特
# > Trained and tested on the same image, so this is the optimistic case. The real networks are trained on many photos. ¦ 训练和测试用的是同一张图，所以这是乐观情形。真正的网络在大量照片上训练。
def entropy(v):
    _, n = np.unique(v, return_counts=True)
    return -(n / n.sum() * np.log2(n / n.sum())).sum()

show.bars([entropy(odd), entropy(d_fixed), entropy(d_learned)], labels=["odd samples ¦ 奇数位", "5/3", "learned ¦ 学习型"], title="Bits per detail sample ¦ 每个细节样本的比特数")

# %% Still exactly reversible ¦ 仍然精确可逆
# > The decoder has the even samples (after undoing the update step), runs the same network and adds the details back. ¦ 解码器（撤销更新步骤之后）手里有偶数位，运行同一个网络，再加回细节。
def update(d):
    return (np.pad(d, ((0, 0), (1, 0)), mode="edge")[:, :-1] + d + 2) // 4

s = even + update(d_learned)                              # low band: a smooth thumbnail ¦ 低频：平滑的缩略图
even_back = s - update(d_learned)
odd_back = d_learned + learned_predict(even_back)
print("lossless: ¦ 无损：", np.array_equal(even_back, even) and np.array_equal(odd_back, odd))

# %% Lossy mode: divide by a step ¦ 有损模式：除以步长
# > One transform serves both modes. A larger step saves bits and adds error. ¦ 同一个变换两种模式通用。步长越大越省比特，误差也越大。
rows = []
for step in [1, 4, 8, 16]:
    qs, qd = np.round(s / step), np.round(d_learned / step)
    d2 = (qd * step).astype(int)
    e2 = (qs * step).astype(int) - update(d2)
    o2 = d2 + learned_predict(e2)
    decoded = np.stack([e2, o2], axis=-1).reshape(64, 64)
    rows.append([step, (entropy(qs) + entropy(qd)) / 2, np.mean((decoded - photo) ** 2)])
show.table(["step ¦ 步长", "bits per pixel ¦ 比特/像素", "MSE"], rows)
