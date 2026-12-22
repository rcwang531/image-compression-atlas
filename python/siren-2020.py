# %% A signal with fine detail ¦ 带细节的信号
# > One row of an image, as a function from position (−1 to 1) to brightness. ¦ 图像的一行，看作从位置（−1 到 1）到亮度的函数。
import numpy as np
import show

rng = np.random.default_rng(0)
v = np.linspace(-1, 1, 200)[:, None]
target = 0.5 * np.sin(3 * v[:, 0]) + 0.3 * np.sin(25 * v[:, 0]) + 0.15 * np.sign(np.sin(9 * v[:, 0]))
show.line(v[:, 0], {"target ¦ 目标": target}, title="Signal ¦ 信号", xlabel="position ¦ 位置")

# %% The same small network, two activations ¦ 同一个小网络，两种激活函数
# > One hidden layer of 64 units, trained by gradient descent (Adam). ω₀ = 30 stretches the input of the sine, as in SIREN. ¦ 一个 64 单元的隐藏层，用梯度下降（Adam）训练。ω₀ = 30 把正弦的输入拉伸，和 SIREN 一样。
def train(activation, slope, first_scale, steps=1500, rate=2e-3):
    W, b = rng.uniform(-first_scale, first_scale, (1, 64)), rng.uniform(-first_scale, first_scale, 64)
    out = rng.normal(0, 0.1, 64)
    params, m, s = [W, b, out], [0, 0, 0], [0, 0, 0]
    curve = []
    for step in range(1, steps + 1):
        pre = v @ W + b
        hidden = activation(pre)
        error = hidden @ out - target
        back = np.outer(error, out) * slope(pre)
        gradients = [2 * v.T @ back / 200, 2 * back.mean(axis=0), 2 * hidden.T @ error / 200]
        for k in range(3):                                     # Adam: gradient descent with averaged steps ¦ Adam：对步子做平均的梯度下降
            m[k] = 0.9 * m[k] + 0.1 * gradients[k]
            s[k] = 0.999 * s[k] + 0.001 * gradients[k] ** 2
            params[k] -= rate * (m[k] / (1 - 0.9**step)) / (np.sqrt(s[k] / (1 - 0.999**step)) + 1e-8)
        if step % 100 == 0:
            curve.append(np.mean(error**2))
    return activation(v @ W + b) @ out, curve

relu_fit, relu_curve = train(lambda a: np.maximum(a, 0), lambda a: (a > 0) * 1.0, 1)
sine_fit, sine_curve = train(np.sin, np.cos, 30)
show.line(v[:, 0], {"target ¦ 目标": target, "ReLU": relu_fit, "sine ¦ 正弦": sine_fit}, title="After 1500 steps ¦ 1500 步之后", xlabel="position ¦ 位置")
show.line(range(100, 1600, 100), {"ReLU": relu_curve, "sine ¦ 正弦": sine_curve}, title="Mean squared error ¦ 均方误差", xlabel="step ¦ 步数")

# %% The other fix: Fourier features ¦ 另一种办法：傅里叶特征
# > Leave the network alone and feed it cos and sin of the position at random frequencies. σ sets how high they go. Trained on every 4th point, tested on the rest. ¦ 不改网络，而是把位置的随机频率 cos、sin 喂给它。σ 决定频率有多高。只用每 4 个点中的 1 个训练，在其余点上测试。
train_points = np.arange(200) % 4 == 0
rows = []
for sigma in [0.2, 1, 3, 10, 40]:
    B = rng.normal(0, sigma, (1, 32))
    features = np.concatenate([np.cos(2 * np.pi * v @ B), np.sin(2 * np.pi * v @ B)], axis=1)
    F, T = features[train_points], target[train_points]
    weights = np.linalg.solve(F.T @ F + 1e-3 * np.eye(64), F.T @ T)      # a linear output layer, solved directly ¦ 线性输出层，直接求解
    fit = features @ weights
    rows.append([sigma, np.mean((fit - target)[train_points] ** 2), np.mean((fit - target)[~train_points] ** 2)])
show.table(["σ", "error on training points ¦ 训练点误差", "error in between ¦ 中间点误差"], rows)
print("Too small a σ blurs; too large a σ fits the points and is wrong in between. ¦ σ 太小会模糊；σ 太大能拟合训练点，但中间是错的。")
