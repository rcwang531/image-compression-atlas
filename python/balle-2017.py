# %% Why rounding breaks training ¦ 取整为什么让训练失效
# > The staircase is flat almost everywhere, so its slope is 0 and gives no direction. ¦ 阶梯函数几乎处处水平，斜率为 0，给不出方向。
import math
import numpy as np
import show

y = np.linspace(-2, 2, 81)
show.line(y, {"round(y) ¦ 取整(y)": np.round(y), "y": y}, title="Rounding is a staircase ¦ 取整是一个阶梯", xlabel="y")

# %% Uniform noise behaves like rounding ¦ 均匀噪声的表现和取整差不多
# > Both errors lie between −½ and +½ and have the same average size. ¦ 两种误差都在 −½ 到 +½ 之间，平均大小也相同。
rng = np.random.default_rng(0)
latents = rng.laplace(0, 3, 10000)
rounding_error = np.round(latents) - latents
noise = rng.uniform(-0.5, 0.5, 10000)
bins = np.linspace(-0.5, 0.5, 11)
show.bars(np.histogram(rounding_error, bins)[0] / 10000, labels=[f"{b:.1f}" for b in bins[:-1]], title="Rounding error ¦ 取整误差的分布")
print("mean square, rounding: ¦ 均方，取整：", round(np.mean(rounding_error**2), 4), "  noise: ¦   噪声：", round(np.mean(noise**2), 4), "  1/12 =", round(1 / 12, 4))

# %% The loss: rate + λ × distortion ¦ 损失：码率 + λ × 失真
# > This toy codec has one parameter: the gain g that stretches the data before rounding. A real one has millions, trained the same way. ¦ 这个玩具编码器只有一个参数：取整前把数据放大的增益 g。真正的模型有上百万个参数，训练方法一样。
x = rng.laplace(0, 1, 5000)                                 # what we want to compress ¦ 要压缩的数据

def laplace_cdf(v):
    return np.where(v < 0, 0.5 * np.exp(v), 1 - 0.5 * np.exp(-v))

def loss(log_g, lam, noise):
    g = np.exp(log_g)
    y = g * x + noise                                       # noise stands in for rounding ¦ 用噪声代替取整
    p = laplace_cdf((y + 0.5) / g) - laplace_cdf((y - 0.5) / g)
    rate = -np.log2(p + 1e-9).mean()
    distortion = np.mean((y / g - x) ** 2)
    return rate + lam * distortion, rate, distortion

log_g, lam, path = 0.0, 100, []
for step in range(200):
    noise = rng.uniform(-0.5, 0.5, x.shape)
    slope = (loss(log_g + 1e-3, lam, noise)[0] - loss(log_g - 1e-3, lam, noise)[0]) / 2e-3
    log_g -= 0.01 * np.clip(slope, -5, 5)
    path.append(loss(log_g, lam, noise)[0])
show.line(range(0, 200, 5), {"loss ¦ 损失": path[::5]}, title="Training with noise, λ = 100 ¦ 用噪声训练，λ = 100", xlabel="step ¦ 步数")

# %% Test with real rounding, for several λ ¦ 换回真正的取整，试几个 λ
# > Larger λ cares more about quality: the gain grows, and so do the bits. Each λ is one trained model. ¦ λ 越大越看重质量：增益变大，比特也变多。每个 λ 对应一个训练好的模型。
rows = []
for lam in [3, 10, 30, 100, 300]:
    log_g = 0.0
    for step in range(400):
        noise = rng.uniform(-0.5, 0.5, x.shape)
        slope = (loss(log_g + 1e-3, lam, noise)[0] - loss(log_g - 1e-3, lam, noise)[0]) / 2e-3
        log_g -= 0.01 * np.clip(slope, -5, 5)
    g = math.exp(log_g)
    q = np.round(g * x)
    p = laplace_cdf((q + 0.5) / g) - laplace_cdf((q - 0.5) / g)
    rows.append([lam, g, -np.log2(p).mean(), np.mean((q / g - x) ** 2)])
show.table(["λ", "gain ¦ 增益", "bits ¦ 比特", "MSE"], rows)
