# %% One blob: 8 numbers in the paper, 6 here ¦ 一个光斑：论文里 8 个数，这里 6 个
# > Two for the center, three for the ellipse's shape, and one gray value instead of three colors. ¦ 两个数表示中心，三个表示椭圆形状，再加一个灰度（论文里是三个颜色值）。
import numpy as np
import show

SIZE = 32
yy, xx = np.mgrid[:SIZE, :SIZE]
pixels = np.stack([yy.ravel(), xx.ravel()], axis=1).astype(float)

def blobs(center, shape):
    """Brightness of every blob at every pixel, from 0 to 1."""
    d = pixels[:, None, :] - center[None]                       # pixel minus center ¦ 像素减中心
    u = shape[:, 0] * d[..., 0]                                 # stretch and tilt ¦ 拉伸与倾斜
    v = shape[:, 1] * d[..., 0] + shape[:, 2] * d[..., 1]
    return np.exp(-0.5 * (u**2 + v**2)), d, u, v

one, *_ = blobs(np.array([[12.0, 16.0]]), np.array([[0.25, 0.12, 0.15]]))
show.images([("one tilted blob ¦ 一个倾斜的光斑", one.reshape(SIZE, SIZE) * 255)])

# %% Rendering is a sum ¦ 渲染就是求和
# > Each pixel adds up color × brightness over all blobs. No sorting, no network. ¦ 每个像素把所有光斑的 颜色 × 亮度 加起来。不用排序，也不用网络。
rng = np.random.default_rng(0)
N = 50
photo = np.array(show.photo(SIZE)) / 255.0
target = photo.ravel()
params = [rng.uniform(0, SIZE, (N, 2)), np.tile([0.3, 0.0, 0.3], (N, 1)), np.full(N, 0.3)]     # centers, shapes, colors ¦ 中心、形状、颜色

def render(params):
    return blobs(params[0], params[1])[0] @ params[2]

show.images([("target ¦ 目标", photo * 255), ("random start ¦ 随机起点", render(params).reshape(SIZE, SIZE) * 255)])

# %% Fit all blobs by gradient descent ¦ 用梯度下降拟合所有光斑
# > Ask for each number: would a small change lower the error? Then move all of them a little (Adam). ¦ 对每个数都问：稍微改一点，误差会变小吗？然后把所有数都挪一小步（Adam）。
def gradients(params):
    center, shape, color = params
    g, d, u, v = blobs(center, shape)
    error = 2 * (g @ color - target) / len(target)
    pull = error[:, None] * g * color                             # how much each blob matters at each pixel ¦ 每个光斑在每个像素上的影响
    grad_center = np.stack([(pull * (u * shape[:, 0] + v * shape[:, 1])).sum(0), (pull * v * shape[:, 2]).sum(0)], axis=1)
    grad_shape = -np.stack([(pull * u * d[..., 0]).sum(0), (pull * v * d[..., 0]).sum(0), (pull * v * d[..., 1]).sum(0)], axis=1)
    return [grad_center, grad_shape, g.T @ error]

def psnr(params):
    return -10 * np.log10(np.mean((np.clip(render(params), 0, 1) - target) ** 2))

rates, m, s = [0.1, 0.01, 0.01], [0, 0, 0], [0, 0, 0]
curve, pictures = [], []
for step in range(1, 601):
    for k, g in enumerate(gradients(params)):
        m[k] = 0.9 * m[k] + 0.1 * g
        s[k] = 0.999 * s[k] + 0.001 * g**2
        params[k] = params[k] - rates[k] * (m[k] / (1 - 0.9**step)) / (np.sqrt(s[k] / (1 - 0.999**step)) + 1e-10)
    if step % 20 == 0:
        curve.append(psnr(params))
    if step in (20, 100, 600):
        pictures.append((f"step {step} ¦ 第 {step} 步", render(params).reshape(SIZE, SIZE) * 255))
show.images(pictures)
show.line(range(20, 601, 20), {"PSNR": curve}, title="Quality, dB ¦ 质量（dB）", xlabel="step ¦ 步数")

# %% Quantize the numbers and count bits ¦ 量化这些数并计算比特
# > Positions need more precision than shapes and colors. The image is tiny, so bits per pixel look high. ¦ 位置需要的精度比形状和颜色高。图很小，所以每像素比特数看起来偏高。
def quantize(values, bits):
    low, high = values.min(), values.max()
    levels = 2**bits - 1
    return np.round((values - low) / (high - low) * levels) / levels * (high - low) + low

rows = []
for bits in [(16, 16, 16), (10, 6, 8), (8, 6, 6), (6, 4, 4)]:
    small = [quantize(p, b) for p, b in zip(params, bits)]
    total = N * (2 * bits[0] + 3 * bits[1] + bits[2])
    rows.append([str(bits), total, total / SIZE**2, psnr(small)])
show.table(["bits: position, shape, color ¦ 比特：位置、形状、颜色", "file, bits ¦ 文件比特", "bpp", "PSNR"], rows)
