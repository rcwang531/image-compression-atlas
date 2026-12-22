# %% A repeating texture with a hole ¦ 有洞的重复纹理
# > Can the missing pixel be guessed from its surroundings? ¦ 能根据周围猜出缺失的像素吗？
import numpy as np
import show

rng = np.random.default_rng(0)
i, j = np.mgrid[:16, :16]
tile = rng.integers(40, 220, (5, 5))
texture = tile[i % 5, j % 5] + rng.normal(0, 4, (16, 16))
hole = (8, 9)
shown = texture.copy(); shown[hole] = 0
show.images([("texture; the black pixel is missing ¦ 纹理；黑色像素缺失", shown)])

# %% Convolution: a fixed mix of near pixels ¦ 卷积：固定混合附近的像素
# > Good for smooth areas and edges, but this texture changes from pixel to pixel. ¦ 适合平滑区域和边缘，但这种纹理逐像素变化。
def around(image, r, c):
    """The 8 pixels around a position."""
    patch = image[r-1:r+2, c-1:c+2].ravel()
    return np.delete(patch, 4)

def convolution(image, r, c):
    return around(image, r, c).mean()

print("true ¦ 真值", round(texture[hole]), "  convolution ¦   卷积", round(convolution(shown, *hole)))

# %% Attention: copy from places that look alike ¦ 注意力：从相似的地方借
# > Compare the surroundings of every position in the window with ours. Similar places get large weights, and the weights sum to 1. ¦ 把窗口里每个位置的周围与我们的周围作比较。越相似权重越大，权重之和为 1。
def attention(image, r, c, window):
    top, left = r // window * window, c // window * window
    places = [(a, b) for a in range(max(1, top), min(15, top + window)) for b in range(max(1, left), min(15, left + window))
              if abs(a - r) > 1 or abs(b - c) > 1]                          # skip places that contain the hole ¦ 跳过包含洞的位置
    query = around(image, r, c)
    similarity = np.array([-np.mean((around(image, *p) - query) ** 2) / 100 for p in places])
    weights = np.exp(similarity - similarity.max())
    weights /= weights.sum()                                                # softmax
    weight_map = np.zeros((16, 16))
    for p, w in zip(places, weights):
        weight_map[p] = w
    return sum(w * image[p] for p, w in zip(places, weights)), weight_map

guess, weight_map = attention(shown, *hole, window=16)
show.images([("texture ¦ 纹理", shown), ("attention weights ¦ 注意力权重", weight_map / weight_map.max() * 255)])
print("attention guess ¦ 注意力的猜测", round(guess), "  true ¦   真值", round(texture[hole]))

# %% Windows keep the cost down ¦ 用窗口控制计算量
# > Comparing everything with everything grows with the square of the pixels. Windows of fixed size grow only in proportion. ¦ 全部两两比较，计算量随像素数的平方增长；固定大小的窗口只按比例增长。
rows = [[f"{n}×{n}", (n * n) ** 2, n * n * 64] for n in (16, 32, 64, 128)]
show.table(["latent grid ¦ 潜变量网格", "whole image ¦ 整图比较次数", "8×8 windows ¦ 8×8 窗口"], rows)

# %% Use both, side by side ¦ 两者并用
# > TCM sends half of the channels through each and lets training decide the mix. Here one number does the mixing, on a smooth image and on the texture. ¦ TCM 让一半通道走卷积、一半走注意力，由训练决定如何混合。这里用一个数来混合，分别在平滑图和纹理上测试。
smooth = 100 + 6.0 * i + 3 * j + rng.normal(0, 4, (16, 16))
rows = []
for name, image in {"smooth ¦ 平滑": smooth, "texture ¦ 纹理": texture}.items():
    spots = [(r, c) for r in range(2, 14) for c in range(2, 14)]
    true = np.array([image[p] for p in spots])
    conv = np.array([convolution(image, *p) for p in spots])
    attn = np.array([attention(image, *p, 16)[0] for p in spots])
    mixes = np.linspace(0, 1, 21)
    errors = [np.mean((m * conv + (1 - m) * attn - true) ** 2) for m in mixes]
    rows.append([name, np.mean((conv - true) ** 2), np.mean((attn - true) ** 2), min(errors), f"{mixes[np.argmin(errors)]:.0%}"])
show.table(["image ¦ 图像", "conv error ¦ 卷积误差", "attention error ¦ 注意力误差", "best mix ¦ 最佳混合", "share of conv ¦ 卷积占比"], rows)
