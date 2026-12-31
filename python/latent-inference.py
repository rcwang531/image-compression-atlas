# %% Two kinds of field ¦ 两种地块
# > Ploughed rows, or a smooth meadow. The task is to tell them apart. ¦ 有垄沟的耕地，或平滑的草地。任务是把它们分开。
import numpy as np
import show

rng = np.random.default_rng(4)
def field(rows):
    y = np.arange(16)[:, None]
    base = 120 + rng.normal(0, 12) + rng.normal(0, 5, (16, 16))
    return base + (22 * np.sin(np.pi * y / 2 + rng.uniform(0, 6)) if rows else 0)

labels = rng.integers(0, 2, 200)
fields = np.stack([field(r) for r in labels])
show.images([("ploughed ¦ 耕地", fields[labels == 1][0]), ("meadow ¦ 草地", fields[labels == 0][0])])

# %% A stand-in encoder ¦ 代替网络的编码器
# > The paper uses a trained autoencoder. Here a 4×4 linear transform plays that part: each patch becomes 4 rounded numbers. ¦ 论文用训练好的自编码器。这里用 4×4 的线性变换代替：每个小块变成 4 个取整后的数。
c = np.array([[np.cos((2 * i + 1) * k * np.pi / 8) for i in range(4)] for k in range(4)])
c = c / np.linalg.norm(c, axis=1, keepdims=True)
patches = fields.reshape(200, 4, 4, 4, 4).swapaxes(2, 3)
coefficients = c @ patches @ c.T
latent = np.round(coefficients[..., :, 0] / 16)               # 4 numbers per patch ¦ 每块 4 个数
print("numbers per image ¦ 每张图的数", 256, "→", latent[0].size)

# %% Classify straight from the latents ¦ 直接用 latent 分类
# > The size of the vertical-detail numbers already shows the furrows. No decoder is run. ¦ 表示竖直变化的那几个数有多大，就能看出有没有垄沟。没有运行解码器。
score = abs(latent[..., 1:]).mean(axis=(1, 2, 3))
cut = (score[:100][labels[:100] == 1].mean() + score[:100][labels[:100] == 0].mean()) / 2   # learn on the first half ¦ 用前一半学
correct = ((score[100:] > cut) == labels[100:]).mean()
show.bars([score[labels == 0].mean(), score[labels == 1].mean()], labels=["meadow ¦ 草地", "ploughed ¦ 耕地"], title="Average size of the detail numbers ¦ 细节数的平均大小")
print("correct on the other half ¦ 另一半的正确率", f"{correct:.0%}")

# %% The paper's joint loss, term by term ¦ 论文的联合 loss，逐项计算
# > Restore the pictures, count the bits, score the answers, then add up. γ, β and the target are the paper's values for 0.635 bits per pixel. ¦ 还原图像、数比特、给答案打分，再加起来。γ、β 和目标熵用论文在 0.635 比特每像素时的值。
kept = np.zeros_like(coefficients)
kept[..., :, 0] = latent * 16
restored = c.T @ kept @ c                                     # the decoder ¦ 解码器
mse = ((restored - patches) ** 2).mean()
p = np.unique(latent, return_counts=True)[1] / latent.size    # histogram ¦ 直方图
entropy = -(p * np.log2(p)).sum()
chance = 1 / (1 + np.exp(-20 * (score - cut)))                # chance of "ploughed" ¦ 判为耕地的概率
cross_entropy = -np.log(np.where(labels == 1, chance, 1 - chance)).mean()

gamma, beta, target = 0.001, 150, 1.265
rate = beta * max(entropy - target, 0)
loss = gamma * (mse + rate) + cross_entropy
show.table(["term ¦ 项", "value ¦ 值"], [["MSE", mse], ["entropy H ¦ 熵 H", entropy], ["β · max(H − target, 0) ¦ β · max(H − 目标, 0)", rate],
           ["cross-entropy ¦ 交叉熵", cross_entropy], ["joint loss ¦ 联合 loss", loss]])
