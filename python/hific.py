# %% Fine texture that few bits cannot describe ¦ 少量比特描述不了的细纹理
# > The bitstream holds only the average of each 8×8 block. Many different textures fit the same average. ¦ 码流里只有每个 8×8 块的平均值。许多不同的纹理都对应同一个平均值。
import numpy as np
import show

rng = np.random.default_rng(0)

def real_image():
    base = 120 + 50 * np.sin(np.arange(32) / 9)[:, None] + 20 * np.cos(np.arange(32) / 7)
    return base + rng.normal(0, 18, (32, 32))

x = real_image()
y = np.round(x.reshape(4, 8, 4, 8).mean(axis=(1, 3)) / 8) * 8            # the bitstream ¦ 码流
show.images([("original x ¦ 原图 x", x), ("what is sent: y ¦ 实际发送：y", y)])

# %% Two decoders ¦ 两个解码器
# > The first gives the safest answer. The second also draws texture of the usual strength; it cannot know the true grains. ¦ 第一个给出最稳妥的答案。第二个还会画上常见强度的纹理，但它不可能知道真实的颗粒。
def upscale(y):
    centers = np.arange(4) * 8 + 3.5
    rows = np.stack([np.interp(np.arange(32), centers, y[:, c]) for c in range(4)], axis=1)
    return np.stack([np.interp(np.arange(32), centers, r) for r in rows])

def mse_decoder(y):
    return upscale(y)

def generator(y, texture=18):
    return upscale(y) + rng.normal(0, texture, (32, 32))

show.images([("original ¦ 原图", x), ("MSE decoder ¦ MSE 解码器", mse_decoder(y)), ("generator ¦ 生成器", generator(y))])

# %% A referee that asks "real or decoded?" ¦ 一个裁判：“真的还是解码的？”
# > It looks at one number, how grainy the image is, and learns a cut-off from examples. HiFiC's discriminator is a network that finds such clues by itself. ¦ 它只看一个数：图像有多少颗粒感，并从样本里学出分界线。HiFiC 的判别器是一个网络，会自己找到这类线索。
def grain(image):
    return abs(np.diff(image, axis=1)).mean()

real = [grain(real_image()) for _ in range(50)]
blurry = [grain(mse_decoder(y)) for _ in range(50)]
cutoff = (np.mean(real) + np.mean(blurry)) / 2

def looks_real(image):
    return 1 / (1 + np.exp(-(grain(image) - cutoff)))
show.bars([looks_real(x), looks_real(mse_decoder(y)), looks_real(generator(y))], labels=["original ¦ 原图", "MSE decoder ¦ MSE 解码器", "generator ¦ 生成器"], title="Referee's belief that it is real ¦ 裁判认为是真图的概率")

# %% The trade: realism costs distortion ¦ 取舍：真实感要用失真来换
# > Turn up the drawn texture. The referee is fooled more and more, while the error against the original grows. ¦ 逐渐加强画上去的纹理：裁判越来越容易被骗，而与原图的误差越来越大。
rows = []
for texture in [0, 6, 12, 18]:
    out = generator(y, texture)
    rows.append([texture, np.mean((out - x) ** 2), looks_real(out)])
show.table(["texture drawn ¦ 画的纹理强度", "MSE", "looks real ¦ 像真图"], rows)
