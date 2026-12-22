# %% The image as a function of position ¦ 把图像看作位置的函数
# > Input: a pixel's coordinates. Output: its brightness. ¦ 输入：像素坐标。输出：它的亮度。
import numpy as np
import show

SIZE = 24
photo = np.array(show.photo(SIZE)) / 127.5 - 1
i, j = np.mgrid[:SIZE, :SIZE]
positions = np.stack([i.ravel(), j.ravel()], axis=1) / (SIZE - 1) * 2 - 1       # -1 to 1
colors = photo.ravel()
show.images([("the only training image ¦ 唯一的训练图像", (photo + 1) * 127.5)])
show.table(["y", "x", "brightness ¦ 亮度"], [[*positions[k], colors[k]] for k in (0, 1, 300)])

# %% A very small sine network ¦ 一个很小的正弦网络
# > Two hidden layers of 16 units. Its weights will be the file. ¦ 两个 16 单元的隐藏层。它的权重就是文件。
rng = np.random.default_rng(0)
WIDTH = 16
weights = [rng.uniform(-0.5, 0.5, (2, WIDTH)) * 12, rng.uniform(-np.pi, np.pi, WIDTH),           # layer 1 ¦ 第 1 层
           rng.uniform(-1, 1, (WIDTH, WIDTH)) * np.sqrt(6 / WIDTH), rng.uniform(-np.pi, np.pi, WIDTH),   # layer 2 ¦ 第 2 层
           rng.uniform(-0.3, 0.3, WIDTH), np.zeros(1)]                                            # output ¦ 输出层

def network(weights, positions):
    W1, b1, W2, b2, W3, b3 = weights
    pre1 = positions @ W1 + b1
    pre2 = np.sin(pre1) @ W2 + b2
    return pre1, pre2, np.sin(pre2) @ W3 + b3

parameters = sum(w.size for w in weights)
print("parameters: ¦ 参数个数：", parameters)

# %% Encoding is training ¦ 编码就是训练
# > Backpropagation carries the error from the output to every weight. Adam then takes a small step. ¦ 反向传播把误差从输出传回每个权重，再由 Adam 走一小步。
def gradients(weights):
    W1, b1, W2, b2, W3, b3 = weights
    pre1, pre2, out = network(weights, positions)
    error = 2 * (out - colors) / len(colors)
    back2 = np.outer(error, W3) * np.cos(pre2)
    back1 = back2 @ W2.T * np.cos(pre1)
    return [positions.T @ back1, back1.sum(0), np.sin(pre1).T @ back2, back2.sum(0), np.sin(pre2).T @ error, np.array([error.sum()])]

def psnr(weights):
    mse = np.mean((np.clip(network(weights, positions)[2], -1, 1) - colors) ** 2) * 127.5**2
    return 10 * np.log10(255**2 / mse)

m, s = [0] * 6, [0] * 6
curve, pictures = [], []
for step in range(1, 3001):
    for k, g in enumerate(gradients(weights)):
        m[k] = 0.9 * m[k] + 0.1 * g
        s[k] = 0.999 * s[k] + 0.001 * g**2
        weights[k] = weights[k] - 0.005 * (m[k] / (1 - 0.9**step)) / (np.sqrt(s[k] / (1 - 0.999**step)) + 1e-8)
    if step % 100 == 0:
        curve.append(psnr(weights))
    if step in (30, 300, 3000):
        pictures.append((f"step {step} ¦ 第 {step} 步", (network(weights, positions)[2].reshape(SIZE, SIZE) + 1) * 127.5))
show.images(pictures)
show.line(range(100, 3001, 100), {"PSNR": curve}, title="Quality while encoding, dB ¦ 编码过程中的质量（dB）", xlabel="step ¦ 步数")

# %% Quantize the weights: that is the bitstream ¦ 量化权重：这就是码流
# > Rate = parameters × bits per parameter ÷ pixels. On this tiny image the rate is absurdly high; the paper's images have about 390,000 pixels. ¦ 码率 = 参数个数 × 每个参数的比特 ÷ 像素数。图这么小，码率高得离谱；论文里的图约有 39 万像素。
rows = []
for bits in [16, 12, 8, 6, 4]:
    small = []
    for w in weights:
        step_size = 2 * abs(w).max() / (2**bits - 1)
        small.append(np.round(w / step_size) * step_size)
    rows.append([bits, parameters * bits, parameters * bits / SIZE**2, parameters * bits / (768 * 512), psnr(small)])
show.table(["bits per weight ¦ 每权重比特", "file, bits ¦ 文件比特", "bpp here ¦ 此图 bpp", "bpp at 768×512", "PSNR"], rows)

# %% Decode at any size ¦ 以任意尺寸解码
# > A function can be asked about positions between the pixels. ¦ 函数可以在像素之间的位置求值。
i, j = np.mgrid[:72, :72]
fine = np.stack([i.ravel(), j.ravel()], axis=1) / 71 * 2 - 1
show.images([("24×24", (photo + 1) * 127.5), ("decoded at 72×72 ¦ 按 72×72 解码", (network(weights, fine)[2].reshape(72, 72) + 1) * 127.5)])
