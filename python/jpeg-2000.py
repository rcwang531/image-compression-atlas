# %% Wavelet subbands, cut into code blocks ¦ 小波子带，切成码块
# > One reversible Haar level stands in for the 5/3 wavelet. Each 16×16 code block is then coded on its own. ¦ 这里用一层可逆 Haar 代替 5/3 小波。之后每个 16×16 码块各自独立编码。
import numpy as np
import show

def haar(x):
    d = x[..., 1::2] - x[..., 0::2]
    return np.concatenate([x[..., 0::2] + (d >> 1), d], axis=-1)

def unhaar(y):
    n = y.shape[-1] // 2
    even = y[..., :n] - (y[..., n:] >> 1)
    return np.stack([even, even + y[..., n:]], axis=-1).reshape(y.shape)

photo = np.array(show.photo(64))
bands = haar(haar(photo - 128).T).T
blocks = {(r, c): bands[r:r+16, c:c+16] for r in range(0, 64, 16) for c in range(0, 64, 16)}
show.images([("photo ¦ 照片", photo), ("subbands ¦ 子带", bands * 2 + 128)])
print("code blocks: ¦ 码块数：", len(blocks))

# %% Bit planes: most important bits first ¦ 位平面：重要的比特先发
# > Look at one row of a block in binary. Reading column by column sends the big values early. ¦ 用二进制看码块中的一行。逐列读取，就会先发出大数值的信息。
row = abs(blocks[(16, 0)][8, :8])
show.table(["value ¦ 数值", "64", "32", "16", "8", "4", "2", "1"], [[int(v), *format(int(v), "07b")] for v in row])

def keep_planes(block, dropped):
    """What the decoder has if the lowest planes are cut off."""
    size = abs(block) >> dropped
    middle = (1 << dropped) >> 1
    return np.where(size > 0, np.sign(block) * ((size << dropped) + middle), 0)

def plane_bits(block, plane):
    """Entropy of one plane, split by a simple context: is the number already nonzero?"""
    size = abs(block)
    bit, known = (size >> plane) & 1, (size >> (plane + 1)) > 0
    total = float((bit[~known] == 1).sum())                       # one sign bit per new value ¦ 每个新出现的值一个符号比特
    for group in (bit[known], bit[~known]):
        if len(group) and 0 < group.mean() < 1:
            p = group.mean()
            total += len(group) * -(p * np.log2(p) + (1 - p) * np.log2(1 - p))
    return total

# %% Every block offers cut points ¦ 每个码块提供若干截断点
# > For each possible cut, note the bits spent (estimated by entropy) and the squared error left. ¦ 对每个可能的截断点，记下花的比特（用熵估算）和剩下的平方误差。
def cut_points(block):
    points, bits = [(0.0, float((block**2).sum()), 8)], 0
    for plane in range(7, -1, -1):
        bits += plane_bits(block, plane)
        points.append((bits, float(((block - keep_planes(block, plane))**2).sum()), plane))
    return points

options = {key: cut_points(block) for key, block in blocks.items()}
points = options[(16, 0)]
show.line([p[0] for p in points], {"squared error ¦ 平方误差": [p[1] for p in points]}, title="Cut points of one block ¦ 一个码块的截断点", xlabel="bits ¦ 比特")

# %% Choose the cuts: minimize error + λ × bits ¦ 选截断点：最小化 误差 + λ × 比特
# > The same λ for every block spends bits where they help most. One coded stream gives every quality. ¦ 所有码块用同一个 λ，就会把比特花在最有用的地方。编码一次，各种质量都有了。
pictures, rows = [], []
for lam in [3000, 100, 4, 0.01]:
    out, total = np.zeros_like(bands), 0
    for (r, c), block in blocks.items():
        bits, error, plane = min(options[(r, c)], key=lambda p: p[1] + lam * p[0])
        out[r:r+16, c:c+16] = keep_planes(block, plane)
        total += bits
    decoded = unhaar(unhaar(out.T).T) + 128
    pictures.append((f"{total / 4096:.2f} bpp", decoded))
    rows.append([lam, total / 4096, np.mean((decoded - photo) ** 2)])
show.images(pictures)
show.table(["λ", "bits per pixel ¦ 比特/像素", "MSE"], rows)
