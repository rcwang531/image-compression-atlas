# %% Data with one hidden cause ¦ 只有一个隐藏原因的数据
# > Each x is a pair of neighboring pixels. They rise and fall together, as if one hidden number z (the brightness) produced both. ¦ 每个 x 是一对相邻像素。它们同涨同落，就像由一个隐藏的数 z（亮度）产生的。
import numpy as np
import show

rng = np.random.default_rng(0)
brightness = rng.normal(0, 1, 500)
x = np.stack([1.5 * brightness, 1.2 * brightness], axis=1) + rng.normal(0, 0.3, (500, 2))
show.table(["pixel 1 ¦ 像素 1", "pixel 2 ¦ 像素 2"], x[:5].tolist(), title="First five examples ¦ 前五个样本")

# %% Encoder, decoder and the −ELBO ¦ 编码器、解码器与 −ELBO
# > The encoder guesses z as a bell curve (center μ, width σ). The decoder turns z back into x. −ELBO = bits to fix x given z, plus the net bits for z. Real networks have many layers; here each is one line. ¦ 编码器把 z 猜成一条钟形曲线（中心 μ、宽度 σ）。解码器把 z 变回 x。−ELBO = 已知 z 后确定 x 的比特 + z 的净比特。真正的网络有很多层，这里各只有一行。
def losses(params, noise):
    e1, e2, log_s, d1, d2, log_noise = params
    mu = e1 * x[:, 0] + e2 * x[:, 1]                        # encoder ¦ 编码器
    s = np.exp(log_s)
    z = mu + s * noise                                      # sample z (reparameterization) ¦ 采样 z（重参数化）
    decoded = np.stack([d1 * z, d2 * z], axis=1)            # decoder ¦ 解码器
    v = np.exp(2 * log_noise)
    D = 0.5 * (((x - decoded) ** 2).sum(axis=1) / v + 2 * np.log(2 * np.pi * v))   # -log p(x|z)
    R = 0.5 * (mu**2 + s**2 - 1) - log_s                                            # KL(q(z|x) || p(z))
    return D.mean() / np.log(2), R.mean() / np.log(2)       # in bits ¦ 以比特计

params = np.array([0.1, 0.1, 0.0, 0.1, 0.1, 0.0])
print("before training: D, R = ¦ 训练前：D、R =", [round(float(v), 2) for v in losses(params, rng.normal(size=500))])

# %% Train: lower D + R ¦ 训练：降低 D + R
# > The gradient is measured by nudging each parameter a little. Real code computes it by backpropagation. ¦ 这里的梯度是把每个参数轻推一下量出来的；真正的代码用反向传播计算。
curve_D, curve_R = [], []
for step in range(2400):
    noise = rng.normal(size=500)
    gradient = np.zeros(6)
    for k in range(6):
        nudge = np.eye(6)[k] * 1e-4
        gradient[k] = (sum(losses(params + nudge, noise)) - sum(losses(params - nudge, noise))) / 2e-4
    params -= 0.03 * 0.998**step * np.clip(gradient, -5, 5)      # smaller steps later ¦ 后期步子变小
    if step % 80 == 0:
        D, R = losses(params, noise)
        curve_D.append(D); curve_R.append(R)
show.line([80 * i for i in range(30)], {"D: bits for x given z ¦ D：已知 z 后 x 的比特": curve_D, "R: bits for z ¦ R：z 的比特": curve_R}, title="Training ¦ 训练过程", xlabel="step ¦ 步数")

# %% How good is it? ¦ 效果如何？
# > For this simple data the best possible average is known: the true −log₂ p(x). The −ELBO cannot beat it. (Densities can give small or negative bits; only the comparison matters.) ¦ 对这份简单数据，最好的平均值是已知的：真实的 −log₂ p(x)。−ELBO 不可能更低。（用密度算出的比特可以很小甚至为负，重要的是相互比较。）
D, R = np.mean([losses(params, rng.normal(size=500)) for _ in range(1000)], axis=0)
cov = x.T @ x / 500
best = 0.5 * np.log2((2 * np.pi * np.e) ** 2 * np.linalg.det(cov))
show.bars([D, R, D + R, best], labels=["D", "R", "−ELBO = D + R", "best possible ¦ 理论最佳"], title="Bits per example ¦ 每个样本的比特数")
print("decoder weights ¦ 解码器权重", params[3:5].round(2), " true causes ¦  真实系数", [1.5, 1.2], "(the sign may flip) ¦ （正负号可能相反）")
