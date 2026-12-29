# %% Five numbers, twenty bytes ¦ 五个数，二十个字节
# > The example from the HDF Group's own report. Each 32-bit number takes 4 bytes, and only the last byte changes. ¦ HDF Group 报告里的例子。每个 32 位数占 4 个字节，只有最后一个字节在变。
import zlib
import numpy as np
import show

numbers = np.array([1, 23, 43, 56, 35], dtype=">u4")    # big-endian: highest byte first ¦ 大端：最高位字节在前
as_bytes = np.frombuffer(numbers.tobytes(), np.uint8).reshape(-1, 4)
show.table(["number ¦ 数", "byte 1 ¦ 字节 1", "byte 2 ¦ 字节 2", "byte 3 ¦ 字节 3", "byte 4 ¦ 字节 4"], [[int(n), *map(int, b)] for n, b in zip(numbers, as_bytes)])

# %% Shuffle: write the table column by column ¦ shuffle：按列写这张表
# > The same twenty bytes in a new order. Undoing it gives back exactly the same numbers. ¦ 还是那二十个字节，只是换了顺序。反过来做一次，就得到一模一样的数。
def shuffle(array):
    size = array.itemsize
    return np.frombuffer(array.tobytes(), np.uint8).reshape(-1, size).T.tobytes()

def unshuffle(data, dtype):
    size = np.dtype(dtype).itemsize
    return np.frombuffer(np.frombuffer(data, np.uint8).reshape(size, -1).T.tobytes(), dtype)

print("before: ¦ 之前：", *numbers.tobytes())
print("after: ¦ 之后：", *shuffle(numbers))
print("exact round trip: ¦ 精确还原：", bool((unshuffle(shuffle(numbers), ">u4") == numbers).all()))

# %% A smooth map of floats ¦ 一张平缓的浮点数地图
# > A made-up temperature map, 128×128, with a little sensor noise. ¦ 一张虚构的 128×128 温度图，带一点传感器噪声。
rng = np.random.default_rng(1)
y, x = np.mgrid[0:128, 0:128] / 128
smooth = 285 + 8 * np.sin(3 * x + 1) * np.cos(2 * y)
field = (smooth + rng.normal(0, 0.02, smooth.shape)).astype("<f4")
show.images([("temperature ¦ 温度", np.interp(field, [field.min(), field.max()], [0, 255]))])
print(f"{field.min():.2f} … {field.max():.2f} K")

# %% gzip with and without shuffle ¦ 用和不用 shuffle 的 gzip
# > The same lossless compressor both times. Only the byte order differs. ¦ 两次用的是同一个无损压缩器，只有字节顺序不同。
def percent(data):
    return 100 * len(zlib.compress(data, 6)) / len(data)

show.bars([100, percent(field.tobytes()), percent(shuffle(field))], labels=["raw ¦ 原始", "gzip", "shuffle + gzip"], title="Size, % of the original ¦ 大小（占原始的 %）", mark=[2])

# %% Which bytes compress? ¦ 哪些字节压得动？
# > After shuffling, each byte position is one block. The high bytes nearly vanish; the lowest are noise. ¦ 重排后，每个字节位置各成一段。高位字节几乎不占空间，最低位的是噪声。
planes = np.frombuffer(shuffle(field), np.uint8).reshape(4, -1)[::-1]     # highest first ¦ 高位在前
show.bars([percent(p.tobytes()) for p in planes], labels=["highest ¦ 最高位", "2nd ¦ 第 2", "3rd ¦ 第 3", "lowest ¦ 最低位"], title="Compressed size of each byte plane, % ¦ 每个字节位置压缩后的大小（%）")

# %% Shorten the mantissa first, as NISAR does ¦ 像 NISAR 那样先截短尾数
# > Rounding away the last 13 of 23 mantissa bits is lossy, but the low bytes stop being noise. ¦ 去掉 23 位尾数里的最后 13 位是有损的，但低位字节不再是噪声。
def keep_bits(array, keep):
    drop = 23 - keep
    bits = array.view("<u4").astype(np.uint64) + (1 << (drop - 1))      # round to nearest ¦ 四舍五入
    return (bits >> drop << drop).astype("<u4").view("<f4")

short = keep_bits(field, 10)
rows = [["full floats ¦ 完整浮点数", percent(field.tobytes()), percent(shuffle(field)), 0],
        ["10 mantissa bits ¦ 10 位尾数", percent(short.tobytes()), percent(shuffle(short)), float(abs(short - field).max())]]
show.table(["data ¦ 数据", "gzip, %", "shuffle + gzip, %", "largest error, K ¦ 最大误差（K）"], rows)
