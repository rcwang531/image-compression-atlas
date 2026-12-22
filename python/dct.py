# %% The eight cosine patterns ¦ 八个余弦图样
# > Each row is one pattern, from flat to rapidly alternating. ¦ 每一行是一个图样，从平坦到快速交替。
import numpy as np
import show

N = 8
C = np.zeros((N, N))
for k in range(N):
    scale = np.sqrt(1 / N) if k == 0 else np.sqrt(2 / N)
    for n in range(N):
        C[k, n] = scale * np.cos(np.pi * (2 * n + 1) * k / (2 * N))
show.grid(C.round(2), title="Rows: patterns k = 0 to 7 ¦ 各行：图样 k = 0 到 7", signed=True)

# %% Transform one row of pixels ¦ 变换一行像素
# > Multiply the pixels by each pattern and add up: that measures how much of the pattern is present. ¦ 把像素与每个图样相乘再求和，就量出这个图样占多少。
row = np.array([52, 55, 61, 66, 70, 75, 79, 82])
weights = C @ row
show.bars(row, title="Pixels: eight similar numbers ¦ 像素：八个差不多的数")
show.bars(weights, title="DCT weights: two big, the rest near 0 ¦ DCT 权重：两个大，其余接近 0")

# %% Rebuild the row from a few weights ¦ 只用几个权重重建
# > Adding the patterns back, each times its weight, gives the pixels. Two or three are nearly enough. ¦ 把图样乘上权重再加起来就得到像素。两三个就差不多够了。
rows = []
for keep in [1, 2, 3, 8]:
    kept = np.where(np.arange(N) < keep, weights, 0)
    rebuilt = C.T @ kept
    rows.append([keep, " ".join(f"{v:.0f}" for v in rebuilt), abs(rebuilt - row).max()])
show.table(["weights kept ¦ 保留个数", "pixels ¦ 像素", "largest error ¦ 最大误差"], rows)

# %% Two dimensions: rows, then columns ¦ 二维：先行后列
# > The big weights of a smooth 8×8 block gather in the top-left corner. ¦ 平滑的 8×8 块，大权重集中在左上角。
block = np.array(show.photo(64))[8:16, 16:24] - 128
coefficients = C @ block @ C.T
show.grid(block, title="Pixels minus 128 ¦ 像素减 128", signed=True)
show.grid(coefficients.round(1), title="2-D DCT weights ¦ 二维 DCT 权重", signed=True)
energy = np.sort((coefficients**2).ravel())[::-1]
print("share of energy in the largest 3 of 64 weights: ¦ 64 个权重中最大 3 个的能量占比：", f"{energy[:3].sum() / energy.sum():.4%}")
print("exactly reversible: ¦ 可以还原：", np.allclose(C.T @ coefficients @ C, block))
