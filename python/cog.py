# %% An image and its overviews ¦ 一张图和它的概览图
# > Halve the image until it fits in one tile. Each halving averages 2×2 pixels. ¦ 把图不断缩小一半，直到一个图块装得下。每次把 2×2 个像素平均成一个。
import zlib
import numpy as np
import show

TILE = 32                                        # real files often use 512 ¦ 真实文件常用 512
image = np.array(show.photo(256), dtype=np.uint8)
levels = [image]
while levels[-1].shape[0] > TILE:
    a = levels[-1].astype(float)
    levels.append(np.round((a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4).astype(np.uint8))
show.images([(f"{a.shape[1]}×{a.shape[0]}", a) for a in levels])

# %% The price: a third more pixels ¦ 代价：多出三分之一的像素
# > Each overview has a quarter of the pixels of the one before: 1/4 + 1/16 + 1/64 + … is nearly 1/3. ¦ 每级概览图的像素是上一级的四分之一：1/4 + 1/16 + 1/64 + … 接近 1/3。
extra = sum(a.size for a in levels[1:])
show.table(["image ¦ 图像", "pixels ¦ 像素", "tiles ¦ 图块"], [[f"{a.shape[1]}×{a.shape[0]}", a.size, a.size // TILE**2] for a in levels])
print("extra pixels: ¦ 多出的像素：", f"{extra / image.size:.1%}")

# %% Write the file: directory, small copies, full image ¦ 写文件：目录、小图、原图
# > Every tile is compressed on its own, and the directory records where it starts and how long it is. ¦ 每个图块单独压缩，目录记下它从哪里开始、有多长。
def pack(level):
    a = levels[level]
    for r in range(0, a.shape[0], TILE):
        for c in range(0, a.shape[1], TILE):
            yield (level, r // TILE, c // TILE), zlib.compress(a[r:r + TILE, c:c + TILE].tobytes(), 9)

directory, body = {}, b""
for level in reversed(range(len(levels))):       # smallest first ¦ 从最小的开始
    for key, data in pack(level):
        directory[key] = (len(body), len(data))
        body += data
HEADER = 8 * len(directory)                      # 4 bytes for the start, 4 for the length ¦ 起点 4 字节，长度 4 字节
print("tiles: ¦ 图块数：", len(directory))
print("file size, bytes: ¦ 文件大小（字节）：", HEADER + len(body))

# %% Read only what you need ¦ 只读需要的部分
# > `fetch` stands in for an HTTP range request: it returns some bytes and counts them. ¦ `fetch` 模拟一次 HTTP 范围请求：返回一段字节，并记下取了多少。
def read(level, rows, cols):
    fetched, out = HEADER, []
    def fetch(start, length):
        nonlocal fetched
        fetched += length
        return body[start:start + length]
    for r in rows:
        out.append(np.hstack([np.frombuffer(zlib.decompress(fetch(*directory[level, r, c])), np.uint8).reshape(TILE, TILE) for c in cols]))
    return np.vstack(out), fetched

thumbnail, small = read(len(levels) - 1, [0], [0])
corner, part = read(0, [4, 5], [2, 3])
show.images([("thumbnail ¦ 缩略图", thumbnail), ("4 full-size tiles ¦ 4 个原图图块", corner)])
print("the area is exact: ¦ 这一块精确无误：", bool((corner == image[128:192, 64:128]).all()))

# %% Compare the downloads ¦ 比较下载量
# > Tiny here; for a scene of hundreds of megabytes the same trick saves most of the download. ¦ 这里的图很小；换成几百兆字节的一景影像，同样的办法能省掉大部分下载。
show.bars([HEADER + len(body), part, small], labels=["whole file ¦ 整个文件", "one area ¦ 一小块", "thumbnail ¦ 缩略图"], title="Bytes fetched ¦ 取回的字节数", mark=[1, 2])
