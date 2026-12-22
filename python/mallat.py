# %% Two filters: average and difference ¦ 两个滤波器：平均与差
# > Run both along a row and keep every second result. ¦ 两个滤波器都沿着一行走一遍，每隔一个结果留一个。
import numpy as np
import show

def split(x):
    """Split along the last axis into a smooth half and a detail half."""
    low = (x[..., 0::2] + x[..., 1::2]) / 2
    high = (x[..., 0::2] - x[..., 1::2]) / 2
    return low, high

row = np.array([10., 12, 14, 14, 80, 82, 20, 18])
low, high = split(row)
show.table(["", 0, 1, 2, 3], [["average ¦ 平均", *low], ["difference ¦ 差", *high]])

# %% Rows, then columns: four subbands ¦ 先行后列：四个子带
# > LL is the thumbnail. The other three hold changes along the rows, along the columns, and along both. ¦ LL 是缩略图。另外三个分别记录沿行、沿列以及两个方向上的变化。
def split_2d(image):
    L, H = split(image)
    LL, LH = (b.T for b in split(L.T))
    HL, HH = (b.T for b in split(H.T))
    return LL, HL, LH, HH

photo = np.array(show.photo(64), dtype=float)
LL, HL, LH, HH = split_2d(photo)
show.images([("LL ¦ LL（缩略图）", LL)])
show.images([("HL", HL), ("LH", LH), ("HH", HH)], signed=True)

# %% Repeat on LL: a pyramid ¦ 在 LL 上重复：金字塔
# > Only the thumbnail is split again, so the work shrinks fourfold per level. ¦ 只继续拆缩略图，所以每一层的工作量减为四分之一。
levels, current = [], photo
for _ in range(3):
    current, *details = split_2d(current)
    levels.append(details)
    print("thumbnail ¦ 缩略图", current.shape, " average detail size ¦  细节平均大小", round(np.mean([abs(d).mean() for d in details]), 2))

# %% Rebuild from coarse to fine ¦ 从粗到细重建
# > Average plus difference gives one pixel, average minus difference the other. Each level of details doubles the size. ¦ 平均加差得到一个像素，平均减差得到另一个。每加入一层细节，尺寸翻倍。
def merge(low, high):
    x = np.empty(low.shape[:-1] + (2 * low.shape[-1],))
    x[..., 0::2], x[..., 1::2] = low + high, low - high
    return x

pictures = [(f"{current.shape[0]}×{current.shape[0]}", current)]
for HL, LH, HH in reversed(levels):
    L = merge(current.T, LH.T).T
    H = merge(HL.T, HH.T).T
    current = merge(L, H)
    pictures.append((f"{current.shape[0]}×{current.shape[0]}", current))
show.images(pictures)
print("restored: ¦ 还原：", np.allclose(current, photo))
