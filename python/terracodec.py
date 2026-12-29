# %% Four seasons, four bands ¦ 四个季节，四个波段
# > Simulated farmland. The fields stay in place while their brightness changes with the season, differently in each band. ¦ 模拟的农田：田块位置不变，亮度随季节变化，每个波段变化不同。
import numpy as np
import show

BANDS, DATES, SIZE, P = 4, 4, 64, 4
SCALE = np.array([200, 300, 350, 1500.0])                   # near-infrared numbers are much larger ¦ 近红外的数值大得多

def place(seed):
    rng = np.random.default_rng(seed)
    kind = rng.integers(0, 3, (8, 8)).repeat(8, 0).repeat(8, 1)         # crop type of each field ¦ 每块田的作物类型
    soil = rng.normal(0, 0.4, (16, 16)).repeat(4, 0).repeat(4, 1)       # fixed soil pattern ¦ 固定的土壤纹理
    green = np.array([[0.1, 0.9, 0.6, 0.2], [0.5, 0.6, 0.5, 0.5], [0.1, 0.3, 1.0, 0.3]])
    mix = np.array([-0.3, 0.2, -1.0, 1.6])
    return np.array([[(1 + soil + m * green[kind, t] + rng.normal(0, 0.05, (SIZE, SIZE))) * s for m, s in zip(mix, SCALE)] for t in range(DATES)])

test = place(99)
show.images([(f"near-infrared, date {t} ¦ 近红外，日期 {t}", test[t, 3] / 20) for t in range(DATES)])

# %% Learn a transform from other places ¦ 用其他地点学出变换
# > First put every band on the same scale. Then learn the best linear patterns for 4×4 patches of all bands together. This small stand-in for the network is PCA, trained on 30 other places. ¦ 先把每个波段放到同一尺度，再为“所有波段的 4×4 小块”学出最好的线性图样。这里用 PCA 代替网络，用另外 30 个地点训练。
train = np.array([place(s) for s in range(30)])
mean, std = train.mean(axis=(0, 1, 3, 4)), train.std(axis=(0, 1, 3, 4))
def patches(x):                                             # (..., bands, H, W) -> (..., places, numbers) ¦ 变成（…，位置，数值）
    x = (x - mean[:, None, None]) / std[:, None, None]
    x = x.reshape(*x.shape[:-3], BANDS, SIZE // P, P, SIZE // P, P)
    return np.moveaxis(x, [-4, -2], [-5, -4]).reshape(*x.shape[:-5], (SIZE // P) ** 2, BANDS * P * P)

data = patches(train)
energy, basis = np.linalg.eigh(np.cov(data.reshape(-1, data.shape[-1]).T))
energy, basis = energy[::-1], basis[:, ::-1]
latent = lambda x: patches(x) @ basis                       # z, one vector per 4×4 patch ¦ z：每个 4×4 小块一个向量
print("share of energy in the first 2 of 64 patterns: ¦ 64 个图样中前 2 个所占的能量：", round(float(energy[:2].sum() / energy.sum()), 3))

# %% Price the latents, with and without the past ¦ 给潜变量定价：看或不看过去
# > Probabilities come from bell curves. "With the past" first predicts each latent from the same patch on earlier dates, with weights learned from the training places. ¦ 概率来自钟形曲线。“看过去”时，先用同一小块较早日期的潜变量来预测，权重从训练地点学来。
STEP = 0.5
q = lambda z: np.round(z / STEP) * STEP
def cost(miss, spread):                                     # bits under a bell curve of that width ¦ 在该宽度的钟形曲线下的比特数
    return np.maximum(0.5 * np.log2(2 * np.pi * spread**2) + miss**2 / (2 * spread**2) * np.log2(np.e) - np.log2(STEP), 0.01)

z_train, z_test = q(latent(train)), q(latent(test))
alone, past = [], []
for t in range(DATES):
    spread = np.sqrt(z_train[:, t].reshape(-1, 64).var(axis=0) + STEP**2 / 12)
    centre = z_train[:, t].reshape(-1, 64).mean(axis=0)
    alone.append(cost(z_test[t] - centre, spread).sum())
    if t == 0:
        past.append(alone[0])
        continue
    before = lambda z: np.concatenate([z[..., s, :, :] for s in range(max(0, t - 2), t)] + [np.ones(z.shape[:-3] + (z.shape[-2], 1))], axis=-1)
    X, Y = before(z_train).reshape(-1, before(z_test).shape[-1]), z_train[:, t].reshape(-1, 64)
    W = np.linalg.solve(X.T @ X + np.eye(X.shape[1]), X.T @ Y)
    spread = np.sqrt((Y - X @ W).var(axis=0) + STEP**2 / 12)
    past.append(cost(z_test[t] - before(z_test) @ W, spread).sum())
samples = BANDS * SIZE * SIZE
show.table(["date ¦ 日期", "bits/sample, alone ¦ 每样本比特，单独", "bits/sample, with the past ¦ 每样本比特，看过去"],
           [[t, a / samples, b / samples] for t, (a, b) in enumerate(zip(alone, past))])

# %% The picture is the same either way ¦ 两种做法得到的图像相同
# > Only the price changed, not the latents, so both decode to this. The error is shown per band, in each band's own units. ¦ 变的只是价格，不是潜变量，所以两者解码结果相同。误差按波段给出，用各波段自己的单位。
back = (z_test @ basis.T).reshape(DATES, SIZE // P, SIZE // P, BANDS, P, P)
back = np.moveaxis(back, 3, 1).swapaxes(3, 4).reshape(DATES, BANDS, SIZE, SIZE) * std[:, None, None] + mean[:, None, None]
show.images([("original ¦ 原图", test[2, 3] / 20), ("decoded ¦ 解码后", back[2, 3] / 20)])
show.table(["band ¦ 波段", "average error ¦ 平均误差", "% of the band's spread ¦ 占该波段标准差的 %"],
           [[b, float(np.sqrt(((back - test)[:, b] ** 2).mean())), float(100 * np.sqrt(((back - test)[:, b] ** 2).mean()) / std[b])] for b in range(BANDS)])
