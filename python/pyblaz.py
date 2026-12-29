# %% Two pictures ¦ 两张图
# > The second is the first one flipped, so their mean is easy to recognise. ¦ 第二张是第一张左右翻转，所以均值图很好认。
import numpy as np
import show

a = np.array(show.photo(32), float)
b = a[:, ::-1]
show.images([("a", a), ("b", b)])

# %% Compress: block DCT, then bins ¦ 压缩：分块 DCT，再分箱
# > Each 4×4 block keeps its largest coefficient N and 16 small integers F. ¦ 每个 4×4 块存最大系数 N 和 16 个小整数 F。
k = np.arange(4)
C = np.cos(np.pi * (2 * k + 1) * k[:, None] / 8) / np.sqrt(2)
C[0] /= np.sqrt(2)
R = 127                                                   # largest 8-bit integer ¦ 最大的 8 位整数

def bin_up(coefficients):
    N = abs(coefficients).max(axis=(2, 3), keepdims=True)
    return N, np.round(coefficients / N * R).astype(int)

def compress(x):
    return bin_up(C @ x.reshape(8, 4, 8, 4).swapaxes(1, 2) @ C.T)

def decode(N, F):
    return (C.T @ (N * F / R) @ C).swapaxes(1, 2).reshape(32, 32)

A, B = compress(a), compress(b)
show.grid(A[1][5, 1], title="F of one block ¦ 一个块的 F", signed=True)

# %% Mean image without decompressing ¦ 不解压求均值图
# > Add the coefficients and bin again. Then halve N; F does not change. ¦ 系数相加，重新分箱。然后把 N 减半，F 不变。
N, F = bin_up(A[0] * A[1] / R + B[0] * B[1] / R)
N = N / 2
show.images([("true mean ¦ 真实均值", (a + b) / 2), ("from compressed ¦ 由压缩数据得到", decode(N, F))])

# %% The mean of one array is a different thing ¦ 一个数组的均值是另一回事
# > Each block's first coefficient is 4 times its mean, so one number for the whole array needs only those. ¦ 每块的第一个系数是块均值的 4 倍，所以整个数组的平均数只需要这些系数。
first = (A[0][:, :, 0, 0] * A[1][:, :, 0, 0] / R)
print("from first coefficients ¦ 由第一个系数得到", (first.mean() / 4).round(2))
print("true ¦ 真实值", a.mean().round(2))

# %% Where does the error come from? ¦ 误差从哪里来？
# > Binning again after adding costs a little extra. ¦ 相加后重新分箱会多出一点误差。
exact_sum = (decode(*A) + decode(*B)) / 2
show.bars([abs(exact_sum - (a + b) / 2).mean(), abs(decode(N, F) - (a + b) / 2).mean()], labels=["compression ¦ 压缩本身", "plus new bins ¦ 加上重新分箱"], title="Average error, gray levels ¦ 平均误差（灰度级）")
