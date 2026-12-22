# %% A color image: three numbers per pixel ¦ 彩色图像：每个像素三个数
# > Red, green and blue rise and fall together, because brightness changes all three. ¦ 红、绿、蓝同涨同落，因为亮度变化会同时影响三者。
import numpy as np
import show

base = np.array(show.photo(32))
rng = np.random.default_rng(0)
tint = lambda offset: np.clip(base + offset + rng.integers(0, 2, base.shape), 0, 255)
R, G, B = tint(10), tint(0), tint(-25)
show.images([("R", R), ("G", G), ("B", B)])

def entropy(values):
    _, n = np.unique(values, return_counts=True)
    return -(n / n.sum() * np.log2(n / n.sum())).sum()

# %% Subtract green ¦ 减去绿色
# > Red minus green and blue minus green are nearly constant. ¦ 红减绿、蓝减绿几乎是常数。
R2, B2 = (R - G) % 256, (B - G) % 256
show.table(["", "R", "G", "B"], [["before ¦ 之前", entropy(R), entropy(G), entropy(B)], ["after ¦ 之后", entropy(R2), entropy(G), entropy(B2)]], title="Entropy, bits ¦ 熵（比特）")

# %% Each block picks its own predictor ¦ 每个块自己挑预测器
# > WebP offers 14; four are enough to show the idea. The encoder tries them all on each 8×8 block. ¦ WebP 有 14 种，这里用四种说明思路。编码器在每个 8×8 块上全部试一遍。
padded = np.pad(G, ((1, 0), (1, 0)), mode="edge").astype(int)
W, N, NW = padded[1:, :-1], padded[:-1, 1:], padded[:-1, :-1]
predictors = {"left ¦ 左": W, "up ¦ 上": N, "average ¦ 平均": (W + N) // 2, "W+N-NW": np.clip(W + N - NW, 0, 255)}
names, choice, residual = list(predictors), np.zeros((4, 4), int), np.zeros_like(G)
for r in range(4):
    for c in range(4):
        area = np.s_[8*r:8*r+8, 8*c:8*c+8]
        errors = [abs(G[area] - predictors[n][area]).sum() for n in names]
        choice[r, c] = np.argmin(errors)
        residual[area] = G[area] - predictors[names[choice[r, c]]][area]
show.table(["", 0, 1, 2, 3], [[r, *[names[k] for k in row]] for r, row in enumerate(choice)], title="Predictor chosen by each block ¦ 每个块选中的预测器")
show.images([("residual ¦ 残差", residual)], signed=True)
print("green: ¦ 绿色：", round(entropy(G), 2), "->", round(entropy(residual), 2), "bits ¦ 比特")

# %% LZ77 on whole pixels, with 2-D distances ¦ 以整像素为单位的 LZ77，距离是二维的
# > In a drawing or screenshot, "same as directly above" is the most common match, so near offsets get short codes. ¦ 在图画或截图里，“和正上方一样”是最常见的匹配，所以近处的偏移用短码。
width = 12
icon = (["....RRRR...."] * 2 + ["..RRRRRRRR.."] * 2 + ["..GGGGGGGG.."] * 3)
pixels = "".join(icon)
tokens, pos = [], 0
while pos < len(pixels):
    best = (0, 0)
    for distance in range(1, pos + 1):
        length = 0
        while pos + length < len(pixels) and pixels[pos + length] == pixels[pos + length - distance]:
            length += 1
        best = max(best, (length, -distance))
    length, distance = best[0], -best[1]
    if length >= 3:
        rows_up, left = divmod(distance, width)
        tokens.append([pos, f"copy {length} ¦ 复制 {length}", f"{rows_up} up, {left} left ¦ 上 {rows_up}，左 {left}"])
        pos += length
    else:
        tokens.append([pos, f"pixel {pixels[pos]} ¦ 像素 {pixels[pos]}", ""])
        pos += 1
print("\n".join(icon))
show.table(["position ¦ 位置", "token ¦ 记号", "from ¦ 来源"], tokens)
