# %% An encoder that outputs only +1 and −1 ¦ 只输出 +1 和 −1 的编码器
# > The patches are 4×4 pixels. The paper trains recurrent networks; here the patterns come from the data in one step (principal components), so you can see the loop itself. ¦ 图块大小 4×4。论文训练循环神经网络；这里的图样直接从数据一步算出（主成分），以便看清循环本身。
import numpy as np
import show

photo = np.array(show.photo(64)) / 127.5 - 1
patches = photo.reshape(16, 4, 16, 4).transpose(0, 2, 1, 3).reshape(256, 16)
BITS = 4                                                     # bits per patch and pass ¦ 每个图块每一遍的比特数

def fit(residual):
    """The BITS patterns that describe this residual best."""
    _, _, patterns = np.linalg.svd(residual, full_matrices=False)
    return patterns[:BITS]

def binarize(numbers):
    return np.where(numbers >= 0, 1, -1)

patterns = fit(patches)
bits = binarize(patches @ patterns.T)
show.grid(bits[:4], title="Bits of the first four patches ¦ 前四个图块的比特", signed=True)

# %% One pass: encode, decode, subtract ¦ 一遍：编码、解码、相减
# > The decoder scales each pattern by its usual strength. What is still wrong is the residual. ¦ 解码器按每个图样的常见强度来缩放。还没说对的部分就是残差。
def one_pass(residual):
    patterns = fit(residual)
    numbers = residual @ patterns.T
    bits = binarize(numbers)
    strength = abs(numbers).mean(axis=0)
    return bits, (bits * strength) @ patterns

_, first = one_pass(patches)
def picture(p):
    return (p.reshape(16, 16, 4, 4).transpose(0, 2, 1, 3).reshape(64, 64) + 1) * 127.5
show.images([("original ¦ 原图", picture(patches)), ("after 1 pass ¦ 1 遍之后", picture(first)), ("residual + gray ¦ 残差 + 灰", picture(patches - first))])

# %% Loop: feed the residual back in ¦ 循环：把残差再送进去
# > Each pass describes only what the earlier ones got wrong. Stop whenever the file is big enough. ¦ 每一遍只描述前面还没说对的部分。文件够大了就随时停。
residual, total = patches.copy(), np.zeros_like(patches)
mse, pictures = [], []
for step in range(1, 13):
    bits, piece = one_pass(residual)
    total += piece
    residual = patches - total
    mse.append(np.mean((residual * 127.5) ** 2))
    if step in (1, 3, 6, 12):
        pictures.append((f"{step * BITS / 16:.2f} bpp", picture(total)))
show.images(pictures)
show.line(range(1, 13), {"MSE": mse}, title="Error after each pass ¦ 每一遍之后的误差", xlabel="pass ¦ 遍数")
