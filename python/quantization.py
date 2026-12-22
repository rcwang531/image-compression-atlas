# %% Round to a coarse grid ¦ 取整到粗网格
# > Divide by the step and round: that is what gets sent. Multiply back: that is what the decoder sees. ¦ 除以步长再取整，这就是要传的数；乘回来，就是解码器看到的值。
import numpy as np
import show

values = np.array([-37, -12, -4, 0, 3, 9, 14, 52])
step = 10
codes = np.round(values / step).astype(int)
restored = codes * step
show.table(["value ¦ 原值", "code ¦ 编号", "restored ¦ 恢复值", "error ¦ 误差"], np.stack([values, codes, restored, restored - values], axis=1).tolist())

# %% The error stays within half a step ¦ 误差不超过半个步长
# > Rounding produces a sawtooth error. ¦ 取整产生锯齿形的误差。
x = np.linspace(-20, 20, 161)
show.line(x, {"error ¦ 误差": np.round(x / step) * step - x}, title="Error for step 10 ¦ 步长为 10 时的误差", xlabel="value ¦ 原值")

# %% Bigger step: fewer bits, more error ¦ 步长越大：比特越少，误差越大
# > Entropy measures the bits; mean squared error (MSE) measures the damage. ¦ 用熵衡量比特数，用均方误差（MSE）衡量损失。
rng = np.random.default_rng(0)
data = rng.laplace(0, 12, 20000)            # residuals often look like this ¦ 残差常常长这样

def entropy(codes):
    _, counts = np.unique(codes, return_counts=True)
    p = counts / counts.sum()
    return -(p * np.log2(p)).sum()

steps = [2, 4, 8, 16, 32, 64]
rate, mse = [], []
for s in steps:
    q = np.round(data / s)
    rate.append(entropy(q))
    mse.append(np.mean((data - q * s) ** 2))
show.table(["step ¦ 步长", "bits ¦ 比特", "MSE", "step²/12"], [[s, r, m, s * s / 12] for s, r, m in zip(steps, rate, mse)])

# %% The rate–distortion curve ¦ 率失真曲线
# > Every step size is one point. A codec's quality setting walks along this curve. ¦ 每个步长是一个点。编码器的质量设置就是沿着这条曲线移动。
show.line(rate[::-1], {"MSE": mse[::-1]}, title="Error against bits ¦ 误差与比特数", xlabel="bits per value ¦ 每个值的比特数")
