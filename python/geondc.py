# %% A small data cube with gaps ¦ 有缺口的小数据立方体
# > One strip of 24 pixels on 40 dates; clouds hide a third of it. ¦ 一条 24 个像素的线，40 个日期；三分之一被云遮住。
import numpy as np
import show

rng = np.random.default_rng(10)
place, date = np.meshgrid(np.linspace(0, 1, 24), np.linspace(0, 1, 40))
cube = 0.4 + 0.25 * np.sin(2 * np.pi * date) * (0.5 + place) + 0.1 * np.cos(3 * np.pi * place)
seen = rng.random(cube.shape) > 0.33
show.images([("dates × place ¦ 日期 × 位置", np.where(seen, cube * 300, 255)), ("without clouds ¦ 没有云", cube * 300)])

# %% Store a function, not the pixels ¦ 存一个函数，不存像素
# > The paper trains a neural network that takes place and time. Here a weighted sum of fixed waves plays that part; only its weights are stored. ¦ 论文训练一个输入位置和时间的神经网络。这里用固定波形的加权和代替，只存权重。
def waves(x, t):
    space = [np.cos(np.pi * k * x) for k in range(5)]
    time = [np.ones_like(t), t] + [f(2 * np.pi * k * t) for k in (1, 2) for f in (np.sin, np.cos)]
    return np.stack([s * w for s in space for w in time], axis=-1)

features = waves(place, date)
A, y = features[seen], cube[seen]
weights = np.linalg.solve(A.T @ A + 1e-3 * np.eye(A.shape[1]), A.T @ y).astype(np.float32)
print("numbers stored ¦ 存的数", weights.size, " instead of ¦ 而不是", cube.size)

# %% Ask for any place and any time ¦ 询问任意位置、任意时间
# > Even a cloudy pixel, or a date between two images, has an answer. It is an estimate, not a measurement. ¦ 有云的像素，或两张图之间的日期，也有答案。它是估计，不是观测。
rebuilt = features @ weights
print("error where seen ¦ 看得到处的误差", abs(rebuilt - cube)[seen].mean().round(4))
print("error under clouds ¦ 云下的误差", abs(rebuilt - cube)[~seen].mean().round(4))
print("place 0.5, time 0.333 ¦ 位置 0.5，时间 0.333", (waves(np.array(0.5), np.array(0.333)) @ weights).round(3))

# %% What it smooths away ¦ 它会抹掉什么
# > Add a flood that lasts one date, and fit again. ¦ 加一场只出现在一个日期的洪水，再拟合一次。
flood = cube.copy()
flood[20, 6:14] = 0.05
w2 = np.linalg.solve(A.T @ A + 1e-3 * np.eye(A.shape[1]), A.T @ flood[seen])
print("true value in the flood ¦ 洪水处的真实值", 0.05, " answer ¦ 答案", (features @ w2)[20, 6:14].mean().round(3))
