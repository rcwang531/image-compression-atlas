# %% A picture as JPEG sees it ¦ JPEG 眼中的图
# > 64×64 pixels, cut into 8×8 blocks, each turned into 64 DCT coefficients and rounded. ¦ 64×64 像素，切成 8×8 小块，每块变成 64 个 DCT 系数并取整。
import numpy as np
import show

picture = np.array(show.photo(64), float)
k = np.arange(8)
C = np.cos(np.pi * (2 * k + 1) * k[:, None] / 16) / 2
C[0] /= np.sqrt(2)
blocks = (picture - 128).reshape(8, 8, 8, 8).swapaxes(1, 2)
step = 16
q = np.round(C @ blocks @ C.T / step).astype(int)
show.grid(q[4, 1], title="Integers of one block; the first is DC ¦ 一个块的整数，第一个是 DC", mark=[(0, 0)], signed=True)

# %% Read only the first number ¦ 只读第一个数
# > DC times its step, divided by 8, plus 128, is the block's mean. No inverse DCT. ¦ DC 乘以步长，除以 8，再加 128，就是这一块的均值。不做反 DCT。
small = q[:, :, 0, 0] * step / 8 + 128
true_means = blocks.mean(axis=(2, 3)) + 128
show.images([("original, 64×64 ¦ 原图 64×64", picture), ("DC image, 8×8 ¦ DC 图 8×8", small)], title="One pixel per block ¦ 每块一个像素")

# %% How exact is it? ¦ 有多准？
# > Rounding moves DC by at most half a step, so a mean is off by at most step / 16. ¦ 取整最多让 DC 偏半个步长，所以均值最多差 步长 / 16。
print("largest error ¦ 最大误差", abs(small - true_means).max().round(3))
print("limit ¦ 上限", step / 16)
print("mean of the whole picture ¦ 整幅图的均值", picture.mean().round(2))
print("mean from DC only ¦ 只用 DC 得到的均值", small.mean().round(2))

# %% How much was read? ¦ 读了多少？
# > Only 1 coefficient in 64 is used. ¦ 64 个系数里只用到 1 个。
show.bars([64, 1], labels=["full decode ¦ 完整解码", "DC only ¦ 只读 DC"], title="Coefficients used per block ¦ 每块用到的系数", mark=[1])
