# %% Many bands of the same scene ¦ 同一场景的许多波段
# > Three simulated bands. Each is roughly a scaled copy of the one before. ¦ 三个模拟波段，每个大致是前一个的缩放版。
import numpy as np
import show

scene = np.array(show.photo(48), dtype=float)
rng = np.random.default_rng(0)
bands = [np.round(scene * gain + offset + rng.normal(0, 1, scene.shape)) for gain, offset in [(1.0, 0), (0.8, 30), (0.6, 70)]]
show.images([(f"band {i} ¦ 波段 {i}", b) for i, b in enumerate(bands)])

# %% Predict from the local average and the earlier bands ¦ 用局部平均和前面的波段来预测
# > The earlier bands say how far this spot differs from its own surroundings. The weights say how much to trust each. ¦ 前面的波段告诉我们，这个点与自己的周围相差多少。权重表示各自可信的程度。
def local_mean(b, i, j):
    return (b[i, j-1] + b[i-1, j-1] + b[i-1, j] + b[i-1, j+1]) / 4

def predict_band(z, learning_rate):
    weights = np.zeros(z)                                 # one per earlier band; start knowing nothing ¦ 每个先前波段一个；开始时一无所知
    misses, history = [], []
    for i in range(1, 48):
        for j in range(1, 47):
            hints = np.array([bands[k][i, j] - local_mean(bands[k], i, j) for k in range(z)])
            guess = local_mean(bands[z], i, j) + weights @ hints
            miss = bands[z][i, j] - round(guess)
            weights = weights + learning_rate * np.sign(miss) * hints    # nudge toward a better guess ¦ 朝更好的猜测推一点
            misses.append(miss)
            history.append(weights.copy())
    return np.array(misses), np.array(history)

misses, history = predict_band(2, 0.0002)
show.line(range(0, len(history), 40), {"weight of band 0 ¦ 波段 0 的权重": history[::40, 0], "weight of band 1 ¦ 波段 1 的权重": history[::40, 1]},
          title="The weights settle while coding ¦ 权重边编码边稳定", xlabel="samples coded ¦ 已编码样本")

# %% Smaller misses, fewer bits ¦ 误差更小，比特更少
# > The decoder repeats the same nudges, so the weights are never sent. ¦ 解码器做同样的微调，所以权重从不需要传送。
def rice_bits(misses):
    m = np.where(misses >= 0, 2 * misses, -2 * misses - 1).astype(int)
    total = 0
    for block in np.split(m, range(16, len(m), 16)):
        total += 3 + min(int((block >> k).sum()) + len(block) * (1 + k) for k in range(12))
    return total / len(m)

alone, _ = predict_band(2, 0)                             # weights stay 0: this band only ¦ 权重保持 0：只用本波段
show.bars([8, rice_bits(alone), rice_bits(misses)], labels=["raw ¦ 原始", "band alone ¦ 只用本波段", "with earlier bands ¦ 加上先前波段"], title="Bits per sample ¦ 每样本比特数")
as_image = lambda m: m.reshape(47, 46)
show.images([("band alone ¦ 只用本波段", abs(as_image(alone)) * 8), ("with earlier bands ¦ 加上先前波段", abs(as_image(misses)) * 8)], title="Size of the misses ¦ 误差大小")
