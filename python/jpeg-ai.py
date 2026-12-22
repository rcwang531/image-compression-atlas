# %% Latents, a prediction, and a width ¦ 潜变量、预测与宽度
# > Simulated numbers. The side information yields a width σ for each latent; the prediction μ comes from decoded neighbors. ¦ 模拟的数值。边信息为每个潜变量给出宽度 σ；预测 μ 来自已解码的邻居。
import math
import numpy as np
import show

rng = np.random.default_rng(0)
i, j = np.mgrid[:16, :16]
sigma = np.where(j < 8, 0.6, 2.5)
y = 10 * np.sin(i / 4) * np.cos(j / 5) + rng.normal(0, sigma)
show.images([("latents y ¦ 潜变量 y", y)], signed=True)
show.images([("width σ: narrow left, wide right ¦ 宽度 σ：左窄右宽", sigma * 80)])

# %% Encode: subtract the prediction, round the residual ¦ 编码：减去预测，对残差取整
# > The prediction uses decoded values, exactly as the decoder will. ¦ 预测使用解码后的值，与解码器完全一致。
def predict(decoded, r, c):
    left = decoded[r, c-1] if c else None
    up = decoded[r-1, c] if r else None
    known = [v for v in (left, up) if v is not None]
    return sum(known) / len(known) if known else 0.0

def encode(y, gain):
    """gain > 1 makes finer steps: one model, many rates."""
    residual, decoded = np.zeros(y.shape, int), np.zeros(y.shape)
    for r in range(16):
        for c in range(16):
            mu = predict(decoded, r, c)
            residual[r, c] = round((y[r, c] - mu) * gain)
            decoded[r, c] = mu + residual[r, c] / gain
    return residual, decoded

residual, decoded = encode(y, 1)
show.grid(residual[:8], title="Residuals that go into the file (first 8 rows) ¦ 写进文件的残差（前 8 行）", signed=True)

# %% Decode stage 1: read all residuals ¦ 解码第一阶段：读出所有残差
# > Entropy decoding needs only σ, never μ. It can run at full speed without waiting for the prediction, and with integer arithmetic every device reads the same symbols. ¦ 熵解码只需要 σ，从不需要 μ。它可以全速运行，不必等待预测；用整数运算，每台设备读出的符号都一样。
def bits(k, s):
    cdf = lambda v: 0.5 * (1 + math.erf(v / (s * math.sqrt(2))))
    return -math.log2(max(cdf(k + 0.5) - cdf(k - 0.5), 1e-9))

cost = np.array([[bits(residual[r, c], 1.2 * sigma[r, c]) for c in range(16)] for r in range(16)])
show.images([("bits per latent × 40 ¦ 每个潜变量的比特 × 40", cost * 40)])
print("stream: ¦ 码流：", round(cost.sum()), "bits ¦ 比特")

# %% Decode stage 2: add the predictions back ¦ 解码第二阶段：加回预测
# > This part may be slow or fast, depending on the device; it cannot corrupt the reading of the file. ¦ 这一步可快可慢，取决于设备；它不会影响文件的读取。
rebuilt = np.zeros((16, 16))
for r in range(16):
    for c in range(16):
        rebuilt[r, c] = predict(rebuilt, r, c) + residual[r, c]
print("same as the encoder's copy: ¦ 与编码器手里的一致：", np.array_equal(rebuilt, decoded), "  largest error ¦   最大误差", round(abs(rebuilt - y).max(), 2))

# %% One model, many qualities ¦ 一个模型，多种质量
# > The gain scales the residuals before rounding. It can differ by region, to give a face more bits than the background. ¦ 增益在取整之前放大残差。不同区域可以不同，例如给人脸比背景更多的比特。
rows = []
for gain in [0.25, 0.5, 1, 2, 4]:
    residual, decoded = encode(y, gain)
    total = sum(bits(residual[r, c], 1.2 * max(sigma[r, c] * gain, 0.3)) for r in range(16) for c in range(16))
    rows.append([gain, total / 256, np.mean((decoded - y) ** 2)])
show.table(["gain ¦ 增益", "bits per latent ¦ 比特/潜变量", "MSE"], rows)
