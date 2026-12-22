# %% Soft rounding: a staircase with sloping steps ¦ 软取整：带斜坡的阶梯
# > The temperature T sets the slope. High T is almost a straight line; low T is almost true rounding. ¦ 温度 T 决定坡度。T 高时几乎是直线，T 低时几乎就是真取整。
import numpy as np
import show

def soft_round(y, T):
    middle = np.floor(y) + 0.5
    return middle + 0.5 * np.tanh((y - middle) / T) / np.tanh(0.5 / T)

def slope(y, T):
    middle = np.floor(y) + 0.5
    return 0.5 / T / np.cosh((y - middle) / T) ** 2 / np.tanh(0.5 / T)

y = np.linspace(-1.5, 1.5, 121)
show.line(y, {f"T = {T}": soft_round(y, T) for T in (1, 0.3, 0.1)}, title="soft_round(y) ¦ 软取整(y)", xlabel="y")

# %% The problem: fit latents that will be rounded ¦ 问题：拟合将被取整的潜变量
# > Two neighboring latents overlap in what they draw, so rounding each one to the nearest integer is not the best choice. ¦ 相邻的潜变量画出的内容有重叠，所以各自取最近的整数并不是最好的选择。
rng = np.random.default_rng(0)
n = 60
mix = np.eye(n) + 0.7 * np.eye(n, k=1) + 0.7 * np.eye(n, k=-1)               # each latent also touches its neighbors ¦ 每个潜变量也影响邻居
target = mix @ rng.normal(0, 2, n) + rng.normal(0, 0.3, n)

def error(latents):
    return np.mean((mix @ np.round(latents) - target) ** 2)

exact = np.linalg.solve(mix.T @ mix + 1e-3 * np.eye(n), mix.T @ target)
print("best real numbers, then rounded: MSE ¦ 先求最佳实数再取整：MSE", round(error(exact), 3))

# %% Straight-through: pretend rounding has slope 1 ¦ 直通估计：假装取整的斜率是 1
# > This is what COOL-CHIC does. The gradient is only roughly right. ¦ 这是 COOL-CHIC 的做法。梯度只是大致正确。
def straight_through(steps=2000, rate=0.02):
    y, curve = np.zeros(n), []
    for step in range(steps):
        y -= rate * mix.T @ (mix @ np.round(y) - target)
        curve.append(error(y))
    return y, curve

print("straight-through: MSE ¦ 直通估计：MSE", round(error(straight_through()[0]), 3))

# %% C3: anneal from soft to hard ¦ C3：从软到硬逐渐退火
# > Start with gentle slopes and some noise, so the search can move freely; end with nearly true rounding. C3 also shapes the noise (Kumaraswamy); plain uniform noise is used here. ¦ 一开始坡度平缓并带噪声，搜索可以自由移动；最后几乎就是真取整。C3 还会调整噪声的形状（Kumaraswamy 分布）；这里用普通均匀噪声。
def annealed(steps=2000, rate=0.02):
    y, curve = np.zeros(n), []
    for step in range(steps):
        progress = step / steps
        T = 0.5 * (1 - progress) + 0.1 * progress
        noise = rng.uniform(-0.5, 0.5, n) * (1 - progress)
        inner = soft_round(y, T) + noise
        out = soft_round(inner, T)
        gradient = mix.T @ (mix @ out - target) * slope(inner, T) * slope(y, T)
        y -= rate * (1 - 0.9 * progress) * np.clip(gradient, -5, 5)
        curve.append(error(y))
    return y, curve

y1, curve1 = straight_through()
y2, curve2 = annealed()
show.line(range(0, 2000, 50), {"straight-through ¦ 直通": curve1[::50], "annealed ¦ 退火": curve2[::50]}, title="Error with true rounding ¦ 使用真取整时的误差", xlabel="step ¦ 步数")

# %% Compare over several problems ¦ 在多个问题上比较
# > One run can be lucky, so repeat with new targets. The decoder is the same in all cases: only the encoder's training changed. ¦ 单次结果可能靠运气，所以换新目标多试几次。各种情况下解码器都一样，变的只是编码器的训练方式。
results = []
for trial in range(8):
    target = mix @ rng.normal(0, 2, n) + rng.normal(0, 0.3, n)
    exact = np.linalg.solve(mix.T @ mix + 1e-3 * np.eye(n), mix.T @ target)
    results.append([error(exact), error(straight_through()[0]), error(annealed()[0])])
show.bars(np.mean(results, axis=0), labels=["round at the end ¦ 最后才取整", "straight-through ¦ 直通", "annealed ¦ 退火"], title="Average MSE over 8 problems ¦ 8 个问题的平均 MSE")
