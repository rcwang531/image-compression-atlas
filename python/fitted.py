# %% A general model, trained on other images ¦ 在其他图像上训练的通用模型
# > It predicts a pixel from 6 decoded neighbors. The weights are built into the decoder, so they cost nothing. ¦ 它用 6 个已解码的邻居预测像素。权重内置在解码器里，不花比特。
import numpy as np
import show

rng = np.random.default_rng(0)
offsets = [(0, -1), (-1, 0), (-1, -1), (-1, 1), (0, -2), (-2, 0)]

def examples(image):
    p = np.pad(image, ((2, 0), (2, 2)), mode="edge").astype(float)
    n = len(image)
    clues = np.stack([p[2 + r:2 + r + n, 2 + c:2 + c + n].ravel() for r, c in offsets], axis=1)
    return clues, image.ravel().astype(float)

def fit(images):
    clues, target = map(np.concatenate, zip(*[examples(im) for im in images]))
    return np.linalg.lstsq(clues, target, rcond=None)[0]

i, j = np.mgrid[:64, :64]
others = [np.round(128 + 60 * np.sin(i / a) + 40 * np.cos(j / b) + rng.normal(0, 4, (64, 64))) for a, b in [(9, 14), (20, 7), (12, 30)]]
general = fit(others)
show.images([(f"training {k} ¦ 训练图 {k}", o) for k, o in enumerate(others)])
show.bars(general, labels=["W", "N", "NW", "NE", "WW", "NN"], title="General weights ¦ 通用权重")

# %% The image to compress looks different ¦ 要压缩的图不太一样
# > It has diagonal stripes, which the general model has never seen. ¦ 它有斜条纹，通用模型从没见过。
photo = np.round(128 + 70 * np.sin((i - j) / 1.6) + rng.normal(0, 4, (64, 64)))
show.images([("this image ¦ 这张图", photo)])

def pixel_bits(weights, image=photo):
    clues, target = examples(image)
    error = np.round(target - np.round(clues @ weights))
    _, n = np.unique(error, return_counts=True)
    return -(n * np.log2(n / n.sum())).sum()

print("general model: ¦ 通用模型：", round(pixel_bits(general) / 4096, 2), "bits per pixel ¦ 比特/像素")

# %% Fit a correction for this image and send it ¦ 为这张图拟合修正量并发送
# > Final weights = general weights + correction. The correction must go into the file, so it is quantized. ¦ 最终权重 = 通用权重 + 修正量。修正量要写进文件，所以要量化。
own = fit([photo])
rows = []
for bits in [2, 4, 6, 8, 12, 16]:
    step = 4 / 2**bits                                       # corrections lie between -2 and 2 ¦ 修正量在 -2 到 2 之间
    correction = np.round((own - general) / step) * step
    model_cost = 6 * bits
    rows.append([bits, model_cost, pixel_bits(general + correction), model_cost + pixel_bits(general + correction)])
show.table(["bits per weight ¦ 每权重比特", "model ¦ 模型", "pixels ¦ 像素", "total ¦ 合计"], rows, title="Bits in the file ¦ 文件里的比特")
best = min(rows, key=lambda r: r[3])
show.bars([pixel_bits(general) / 4096, best[3] / 4096], labels=["general only ¦ 只用通用", "with correction ¦ 加修正"], title="Bits per pixel, model included ¦ 每像素比特数（含模型）")

# %% Total = model + pixels ¦ 总量 = 模型 + 像素
# > A correction pays off only if the image is big enough to earn it back. Try crops of different sizes. ¦ 只有图像够大，修正量才能回本。试试不同大小的裁剪。
rows = []
for size in [4, 8, 16, 32, 64]:
    crop = photo[:size, :size]
    without = pixel_bits(general, crop)
    correction = np.round((fit([crop]) - general) / (4 / 256)) * (4 / 256)
    rows.append([f"{size}×{size}", without, 48 + pixel_bits(general + correction, crop)])
show.table(["crop ¦ 裁剪", "general only, bits ¦ 只用通用（比特）", "with correction, bits ¦ 加修正（比特）"], rows)
