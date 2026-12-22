# %% Sent: a coarse code. Wanted: a realistic signal ¦ 发送：粗略编码。想要：真实的信号
# > Each example is a short row of 16 pixels with one sharp edge. Only two rounded averages are sent. ¦ 每个样本是一行 16 个像素，有一条清晰的边缘。只发送两个取整后的平均值。
import numpy as np
import show

rng = np.random.default_rng(0)

def real_rows(n):
    """An edge at a random place, between a random dark and a random bright level."""
    edge, dark, bright = rng.integers(2, 14, n), rng.uniform(-1, -0.4, n), rng.uniform(0.4, 1, n)
    return np.where(np.arange(16) < edge[:, None], dark[:, None], bright[:, None])

def code(rows):
    return np.round(rows.reshape(-1, 2, 8).mean(axis=2) * 4) / 4

training = real_rows(4000)
x0 = np.where(np.arange(16) < 11, -0.7, 0.8)
z = code(x0[None])[0]
show.bars(x0, title="Original ¦ 原信号")
print("sent: ¦ 发送：", z)

# %% Adding noise is easy ¦ 加噪声很容易
# > Mix the signal with more and more noise. At level 1 nothing of it is left. The noise is the thing to undo. ¦ 把信号与越来越多的噪声混合；到强度 1 时什么都不剩。要撤销的就是这些噪声。
def add_noise(x, level, noise):
    return np.sqrt(1 - level) * x + np.sqrt(level) * noise

noise = rng.normal(size=16)
show.line(range(16), {f"level {v} ¦ 强度 {v}": add_noise(x0, v, noise) for v in (0.05, 0.5, 0.95)}, title="The same row, noisier and noisier ¦ 同一行，噪声越来越大", xlabel="pixel ¦ 像素")

# %% The denoiser: what clean row fits? ¦ 去噪器：什么样的干净信号说得通？
# > A trained network answers this. With so few examples we can compute the answer directly: average the training rows with the same code z, weighted by how well each explains the noisy row. ¦ 真正的做法是训练网络来回答。样本不多时可以直接算：取编码 z 相同的训练样本，按它们解释含噪信号的程度加权平均。
matching = training[(code(training) == z).all(axis=1)]
print("training rows with this code: ¦ 编码相同的训练样本：", len(matching))

def denoise(noisy, level):
    distance = ((noisy - np.sqrt(1 - level) * matching) ** 2).sum(axis=1) / (2 * level)
    weights = np.exp(-(distance - distance.min()))
    return weights @ matching / weights.sum()                 # the predicted clean row ("X-prediction") ¦ 预测的干净信号（X-预测）

# %% Decode: start from noise, clean up step by step ¦ 解码：从噪声出发，一步步清理
# > Each step guesses the clean row, then moves to a slightly lower noise level. ¦ 每一步先猜出干净信号，再走到稍低的噪声强度。
def sample(start, steps=17):
    x, levels, history = start, np.linspace(0.999, 0.001, steps), []
    for now, following in zip(levels, levels[1:]):
        clean = denoise(x, now)
        noise = (x - np.sqrt(1 - now) * clean) / np.sqrt(now)
        x = add_noise(clean, following, noise)
        history.append(x)
    return denoise(x, levels[-1]), history

result, history = sample(rng.normal(size=16))
show.images([("one line per step, top = noise ¦ 每行一步，最上面是噪声", np.array([*history, result]) * 100 + 128)])

# %% Average or realistic? ¦ 取平均，还是求真实？
# > The average of all fitting rows has the lowest expected error but a blurry edge. Every diffusion sample has a sharp edge, though perhaps in a slightly wrong place. ¦ 所有说得通的信号取平均，期望误差最小，但边缘模糊。扩散采样的每个结果边缘都清晰，只是位置可能略有偏差。
samples = [sample(rng.normal(size=16))[0] for _ in range(20)]
average = matching.mean(axis=0)
show.line(range(16), {"original ¦ 原信号": x0, "average ¦ 平均": average, "diffusion ¦ 扩散": samples[0]}, title="Two ways to decode the same bits ¦ 同样的比特，两种解码方式", xlabel="pixel ¦ 像素")
edge = lambda row: abs(np.diff(row)).max()
show.table(["", "sharpest jump ¦ 最大跳变", "MSE"], [["original ¦ 原信号", edge(x0), 0], ["average ¦ 平均", edge(average), np.mean((average - x0) ** 2)],
           ["diffusion, 20 samples ¦ 扩散，20 次采样", np.mean([edge(s) for s in samples]), np.mean([(s - x0) ** 2 for s in samples])]])
