# %% Two clues: where things are, and what they are ¦ 两条线索：东西在哪里，以及是什么
# > The image has a flat sky over a textured ground. The textures are made up for this example. ¦ 图像上方是平坦的天空，下方是有纹理的地面。纹理是为这个例子编造的。
import math
import zlib
import numpy as np
import show

rng = np.random.default_rng(0)

def texture(kind, shape):
    """What the generator learned in training: how each material usually looks."""
    if kind == "grass": return rng.normal(0, 22, shape)
    if kind == "brick": return np.where((np.arange(shape[0])[:, None] % 6 == 0), -45, 8) + rng.normal(0, 4, shape)
    return np.zeros(shape)

def paint(tone, ground):
    """tone: smooth brightness, 64×64. The lower part gets the texture named by the caption."""
    out = tone.copy()
    out[28:] += texture(ground, (36, 64))
    return out

tone = np.where(np.arange(64)[:, None] < 28, 205 - np.arange(64)[:, None], 105 + 0.4 * np.arange(64)[None, :])
photo = paint(tone, "brick")
show.images([("original ¦ 原图", photo)])

# %% Local clue: vector quantization ¦ 局部线索：向量量化
# > Average the image on an 8×8 grid, take pairs of neighbors as vectors, and replace each by the nearest of 8 codebook entries. Only the index is sent. ¦ 把图像平均成 8×8 网格，相邻两格组成一个向量，换成 8 个码本条目里最接近的一个。只发送编号。
small = photo.reshape(8, 8, 8, 8).mean(axis=(1, 3))
vectors = small.reshape(-1, 2)
codebook = vectors[rng.choice(32, 8, replace=False)]
for _ in range(10):                                             # k-means: assign, then move to the average ¦ k-means：先归类，再移到平均处
    index = ((vectors[:, None] - codebook[None]) ** 2).sum(axis=2).argmin(axis=1)
    codebook = np.array([vectors[index == k].mean(axis=0) if (index == k).any() else codebook[k] for k in range(8)])
index = ((vectors[:, None] - codebook[None]) ** 2).sum(axis=2).argmin(axis=1)
show.grid(index.reshape(8, 4) * 30, title="Indices × 30: this is all that is sent about the layout ¦ 编号 × 30：关于布局只发送这些")
local_bits = 32 * 3

# %% Global clue: a caption ¦ 全局线索：一句描述
# > A captioning network writes it in the paper. It is compressed without loss by zlib. ¦ 论文里由图像描述网络来写，再用 zlib 无损压缩。
caption = "a brick wall under a clear sky"
global_bits = 8 * len(zlib.compress(caption.encode(), 9))
show.table(["clue ¦ 线索", "bits ¦ 比特", "bpp here ¦ 此图 bpp", "bpp at 512×512"], [["local ¦ 局部", local_bits, local_bits / 4096, "-"], ["caption ¦ 描述", global_bits, global_bits / 4096, global_bits / 512**2]])

# %% Decode: draw something that fits both clues ¦ 解码：画出符合两条线索的图
# > PerCo uses a large diffusion model for this. Our stand-in enlarges the tones and adds the texture the caption names. ¦ PerCo 用大型扩散模型来完成。这里的替身先放大明暗，再加上描述里提到的纹理。
def decode(index, caption):
    tones = codebook[index].reshape(8, 8)
    big = tones.repeat(8, axis=0).repeat(8, axis=1)
    kind = next((k for k in ("grass", "brick") if k in caption), "none")
    return paint(big, kind)

show.images([("original ¦ 原图", photo), ("local only ¦ 只有局部线索", decode(index, "")), ("both clues ¦ 两条线索", decode(index, caption)), ("wrong caption ¦ 描述写错", decode(index, "grass under a clear sky"))])

# %% Realistic, not identical ¦ 真实，但不相同
# > Decoding twice gives two different images, both plausible. The grain is drawn, not transmitted. ¦ 解码两次得到两张不同的图，都说得通。颗粒是画出来的，不是传过来的。
first, second = decode(index, caption), decode(index, caption)
print("average difference between two decodings: ¦ 两次解码的平均差异：", round(abs(first - second).mean(), 1))
print("bits per pixel: ¦ 每像素比特数：", round((local_bits + global_bits) / 4096, 3))
