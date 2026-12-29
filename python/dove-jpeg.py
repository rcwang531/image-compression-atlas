# %% A 12-bit picture with deep shadows ¦ 一张带深阴影的 12 比特图像
# > A simulated scene, 0 to 4095. The left half is dim. Planet's exact gamma curve and JPEG settings are not public, so the numbers here are only examples. ¦ 模拟场景，0 到 4095，左半边很暗。Planet 没有公开确切的伽马曲线和 JPEG 设置，这里的数字只是示例。
import numpy as np
import show

rng = np.random.default_rng(1)
SIZE = 64
photo = np.array(show.photo(SIZE), dtype=float)
light = np.where(np.arange(SIZE) < SIZE // 2, 0.06, 0.9)
scene = np.round(photo / 255 * 4095 * light)
show.images([("scene ¦ 场景", scene / 16)])

# %% Gamma: 4096 levels into 256 ¦ 伽马编码：4096 级变成 256 级
# > Plain division gives every brightness the same step of 16. A gamma curve gives dark areas finer steps and bright areas coarser ones. ¦ 直接相除，每种亮度的步长都是 16。伽马曲线让暗处的步长更细，亮处更粗。
GAMMA = 2.0
plain = lambda x: np.round(x / 4095 * 255) * 4095 / 255
to_byte = lambda x: np.round((x / 4095) ** (1 / GAMMA) * 255)
from_byte = lambda b: (b / 255) ** GAMMA * 4095
dark, bright = np.s_[:, :SIZE // 2], np.s_[:, SIZE // 2:]
rmse = lambda y, part: float(np.sqrt(((y - scene)[part] ** 2).mean()))
curved = from_byte(to_byte(scene))
show.table(["8 bits ¦ 8 比特", "error in the dark ¦ 暗处误差", "error in the light ¦ 亮处误差"],
           [["plain division ¦ 直接相除", rmse(plain(scene), dark), rmse(plain(scene), bright)],
            ["gamma ¦ 伽马", rmse(curved, dark), rmse(curved, bright)]])

# %% One color component, one JPEG ¦ 一个颜色分量，一份 JPEG
# > The heart of JPEG: 8×8 blocks, cosine transform, rounding. The bits are a rough estimate from the entropy of the rounded numbers, on the low side for so small a picture. ¦ JPEG 的核心：8×8 块、余弦变换、取整。比特数按取整后数字的熵粗略估计；图这么小，估计会偏低。
k = np.arange(8)
C = np.sqrt(2 / 8) * np.cos((2 * k[None, :] + 1) * k[:, None] * np.pi / 16)
C[0] /= np.sqrt(2)

def entropy(values):
    _, n = np.unique(values, return_counts=True)
    return float(-(n * np.log2(n / n.sum())).sum() / n.sum())

def jpeg_core(plane, step):
    blocks = (plane - 128).reshape(SIZE // 8, 8, SIZE // 8, 8).swapaxes(1, 2)
    sent = np.round(C @ blocks @ C.T / step)
    back = (C.T @ (sent * step) @ C).swapaxes(1, 2).reshape(SIZE, SIZE) + 128
    bits = np.mean([entropy(sent[:, :, i, j]) for i in range(8) for j in range(8)])
    return np.clip(back, 0, 255), float(bits)

decoded, bits = jpeg_core(to_byte(scene), step=8)
show.images([("8-bit, after gamma ¦ 伽马后的 8 比特", to_byte(scene)), ("after JPEG core ¦ JPEG 核心之后", decoded)])

# %% The two savings multiply ¦ 两种节省相乘
# > Gamma saves a fixed third. The transform saves the rest, and how much depends on the picture. ¦ 伽马固定省下三分之一，其余靠变换，省多少取决于图像。
show.bars([12, 8, bits], labels=["camera ¦ 相机", "after gamma ¦ 伽马后", "after JPEG core ¦ JPEG 核心后"], title="Bits per sample ¦ 每样本比特数")
