# %% Four noisy pictures of one scene ¦ 同一场景的四张带噪声的图
# > We want their average picture, which has less noise. ¦ 我们想要它们的平均图，噪声会更小。
import numpy as np
import show

rng = np.random.default_rng(0)
scene = np.array(show.photo(32), float)
pictures = [np.clip(scene + rng.normal(0, 20, scene.shape), 0, 255) for _ in range(4)]
show.images([("picture 1 ¦ 图 1", pictures[0]), ("picture 2 ¦ 图 2", pictures[1])], title="Two of the four ¦ 四张中的两张")

# %% Compress each one separately, JPEG style ¦ 像 JPEG 那样各自压缩
# > Split into 8×8 blocks, apply the DCT, divide by one shared step, round. Only integers remain. ¦ 切成 8×8 小块，做 DCT，除以共用的步长，取整。只剩下整数。
k = np.arange(8)
C = np.cos(np.pi * (2 * k + 1) * k[:, None] / 16) / 2
C[0] /= np.sqrt(2)

def blocks(a):
    return a.reshape(4, 8, 4, 8).swapaxes(1, 2)

def compress(picture, step):
    return np.round(C @ blocks(picture - 128) @ C.T / step).astype(int)

def decode(coefficients):
    return (C.T @ coefficients @ C).swapaxes(1, 2).reshape(32, 32) + 128

step = 16
q = [compress(p, step) for p in pictures]
show.grid(q[0][0, 0], title="Integers of the first block ¦ 第一块的整数", signed=True)

# %% Add the integers, decode once ¦ 整数相加，只解码一次
# > No picture is decoded on its own. ¦ 没有任何一张图被单独解码。
total = sum(q)
mean_image = decode(total * step / 4)
show.images([("true mean ¦ 真实均值", np.mean(pictures, axis=0)), ("from the sum ¦ 由整数和得到", mean_image)], title="Mean image ¦ 均值图")

# %% The same as decoding all four ¦ 和逐张解码的结果一样
# > The two routes agree up to floating-point rounding. ¦ 两条路的结果一致，只差浮点舍入。
slow = np.mean([decode(a * step) for a in q], axis=0)
print("same picture ¦ 图像相同", np.allclose(slow, mean_image))

# %% Different steps need care ¦ 步长不同就要小心
# > If each file has its own step, scale before adding. Adding the bare integers goes wrong. ¦ 如果每个文件的步长不同，要先乘各自的步长再相加。直接加整数会出错。
steps = [6, 12, 24, 48]
q = [compress(p, s) for p, s in zip(pictures, steps)]
right = decode(sum(a * s for a, s in zip(q, steps)) / 4)
wrong = decode(sum(q) * np.mean(steps) / 4)
truth = np.mean(pictures, axis=0)
show.bars([abs(right - truth).mean(), abs(wrong - truth).mean()], labels=["scaled first ¦ 先乘步长", "bare integers ¦ 直接相加"], title="Average error, gray levels ¦ 平均误差（灰度级）")
