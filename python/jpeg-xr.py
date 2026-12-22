# %% A tiny reversible transform ¦ 一个小巧的可逆变换
# > Four numbers become one average and three differences, using whole numbers only. JPEG XR's real transform also contains small rotations; this one keeps just the sums and differences. ¦ 四个数变成一个平均和三个差，只用整数。JPEG XR 真正的变换还包含小角度旋转；这里只保留和与差。
import numpy as np
import show

def pair(a, b):
    d = a - b
    return b + (d >> 1), d             # rounded average, difference ¦ 取整的平均，差

def unpair(s, d):
    b = s - (d >> 1)
    return b + d, b

def four(v):
    a, c = pair(v[0], v[3])
    b, d = pair(v[1], v[2])
    return np.array([*pair(a, b), c, d])

def unfour(v):
    a, b = unpair(v[0], v[1])
    x0, x3 = unpair(a, v[2])
    x1, x2 = unpair(b, v[3])
    return np.array([x0, x1, x2, x3])

print(four(np.array([52, 55, 61, 66])), "->", unfour(four(np.array([52, 55, 61, 66]))))

# %% Stage 1: every 4×4 block ¦ 第一级：每个 4×4 块
# > Apply it to the rows and columns of each block. The top-left number of each block is its average (DC). ¦ 对每个块的行和列各做一遍。每块左上角的数就是它的平均值（DC）。
def block_transform(block, f):
    return np.apply_along_axis(f, 1, np.apply_along_axis(f, 0, block))

macroblock = np.array(show.photo(64))[36:52, 16:32]
stage1 = macroblock.copy()
for r in range(0, 16, 4):
    for c in range(0, 16, 4):
        stage1[r:r+4, c:c+4] = block_transform(macroblock[r:r+4, c:c+4], four)
show.grid(macroblock, title="One 16×16 macroblock ¦ 一个 16×16 宏块")
dc = stage1[::4, ::4].copy()
show.grid(dc, title="The 16 block averages ¦ 16 个块的平均值")

# %% Stage 2: transform the averages again ¦ 第二级：对平均值再变换一次
# > Now there are three layers: 1 DC, 15 low-pass and 240 high-pass numbers. ¦ 于是有了三层：1 个 DC、15 个低通、240 个高通。
stage2 = stage1.copy()
stage2[::4, ::4] = block_transform(dc, four)
show.grid(stage2[::4, ::4], title="DC (top left) and low-pass ¦ DC（左上角）与低通", signed=True)
high = np.ones((16, 16), bool)
high[::4, ::4] = False
print("average size, low-pass: ¦ 低通平均大小：", round(abs(stage2[::4, ::4]).ravel()[1:].mean(), 1), "  high-pass: ¦   高通：", round(abs(stage2[high]).mean(), 1))

# %% Decode as much as you want ¦ 想解多少就解多少
# > DC alone gives one gray level, DC + LP a 4×4 thumbnail, all three the exact pixels. ¦ 只用 DC 得到一个灰度，DC + LP 得到 4×4 缩略图，三层都用就得到精确像素。
def decode(coefficients):
    out = coefficients.copy()
    # Undo the axes in reverse order. ¦ 按相反的顺序还原两个方向。
    undo = lambda b: np.apply_along_axis(unfour, 0, np.apply_along_axis(unfour, 1, b))
    out[::4, ::4] = undo(out[::4, ::4])
    for r in range(0, 16, 4):
        for c in range(0, 16, 4):
            out[r:r+4, c:c+4] = undo(out[r:r+4, c:c+4])
    return out

only_dc = np.zeros_like(stage2); only_dc[0, 0] = stage2[0, 0]
dc_lp = np.where(high, 0, stage2)
show.images([("DC", decode(only_dc)), ("DC + LP", decode(dc_lp)), ("DC + LP + HP", decode(stage2))])
print("exact: ¦ 精确还原：", np.array_equal(decode(stage2), macroblock))
