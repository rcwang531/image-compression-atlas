# %% A whole-number wavelet ¦ 纯整数的小波
# > Two levels: a small blurry copy in the corner and layers of detail around it. ¦ 两层：角上是一张模糊的小图，周围是一层层细节。
import math
import numpy as np
import show

def split(x):
    d = x[..., 1::2] - x[..., 0::2]
    return np.concatenate([x[..., 0::2] + (d >> 1), d], axis=-1)

def join(y):
    n = y.shape[-1] // 2
    even = y[..., :n] - (y[..., n:] >> 1)
    return np.stack([even, even + y[..., n:]], axis=-1).reshape(y.shape)

photo = np.array(show.photo(64))
w = photo - 128
for size in (64, 32):
    w[:size, :size] = split(split(w[:size, :size]).T).T
show.images([("photo ¦ 照片", photo), ("two levels ¦ 两层小波", w * 2 + 128)])

# %% Guess each bit from its neighborhood ¦ 根据周围情况猜每个比特
# > The context counts neighbors that are already known to be nonzero. Each context learns how often its bit is 1. ¦ 上下文就是周围已知非零的个数。每种上下文自己学习比特为 1 的频率。
class BitModel:
    def __init__(self):
        self.ones, self.total = 1, 2                      # start at 50/50 ¦ 从五五开起步

    def cost(self, bit):
        """Bits an arithmetic coder spends on this bit; then learn from it."""
        p = self.ones / self.total if bit else 1 - self.ones / self.total
        self.ones += bit
        self.total += 1
        return -math.log2(p)

demo = BitModel()
show.bars([demo.cost(b) for b in [0, 0, 0, 0, 0, 0, 0, 1]], labels=list("00000001"), title="Cost of each bit as the model learns ¦ 模型边学边编码时每个比特的代价")

# %% Send plane after plane ¦ 一个平面接一个平面地发送
# > After each plane we record the bits spent so far and what the decoder would show. ¦ 每发完一个平面，就记下已花的比特，以及解码器此时能显示的画面。
def decode(w, plane):
    size = abs(w) >> plane
    c = np.where(size > 0, np.sign(w) * ((size << plane) + ((1 << plane) >> 1)), 0)
    for n in (32, 64):
        c[:n, :n] = join(join(c[:n, :n].T).T)
    return c + 128

size, known = abs(w), np.zeros((66, 66), int)             # a border of zeros avoids special cases ¦ 外圈补 0，省去边界特判
models, spent, log = {}, 0, []
for plane in range(7, -1, -1):
    for i in range(64):
        for j in range(64):
            bit = int(size[i, j] >> plane & 1)
            if known[i+1, j+1]:
                context = "refine"
            else:
                context = int(known[i:i+3, j:j+3].sum())
            spent += models.setdefault(context, BitModel()).cost(bit)
            if bit and not known[i+1, j+1]:
                spent += 1                                # the sign ¦ 符号
                known[i+1, j+1] = 1
    log.append((plane, spent, decode(w, plane)))
show.table(["planes sent ¦ 已发平面", "bits per pixel ¦ 比特/像素", "MSE"], [[8 - p, s / 4096, np.mean((d - photo) ** 2)] for p, s, d in log])

# %% Stop at the budget ¦ 到预算就停
# > A rover sets a byte budget per picture. Send every plane and the picture is exact. ¦ 火星车给每张图设定字节预算。把所有平面都发完，图像就完全精确。
show.images([(f"{s / 4096:.2f} bpp", d) for p, s, d in log if p in (5, 4, 2, 0)])
print("exact at the last plane: ¦ 最后一个平面后完全精确：", np.array_equal(log[-1][2], photo))

# %% What the contexts learned ¦ 上下文学到了什么
# > With no nonzero neighbors a 1 is very unlikely, so those bits are nearly free. ¦ 周围没有非零值时，出现 1 的可能性很小，所以这些比特几乎不花钱。
keys = [k for k in range(9) if k in models]
show.bars([models[k].ones / models[k].total for k in keys], labels=keys, title="Chance of a 1, by number of nonzero neighbors ¦ 按非零邻居个数统计的 1 的概率")
