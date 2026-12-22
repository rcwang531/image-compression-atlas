# %% Distill the image into smaller and smaller features ¦ 把图像提炼成越来越小的特征
# > Each level halves the size and keeps only 25 possible values. The paper learns these features; here they are local averages. ¦ 每一层尺寸减半，每个值只有 25 种可能。论文里特征是学出来的；这里用局部平均代替。
import math
import numpy as np
import show

photo = np.array(show.photo(64)).astype(float)
STEP = 255 / 24                                            # 25 levels ¦ 25 级

def shrink(x):
    n = len(x) // 2
    return np.round(x.reshape(n, 2, n, 2).mean(axis=(1, 3)) / STEP) * STEP

z1 = shrink(photo)
z2 = shrink(z1)
z3 = shrink(z2)
show.images([("image ¦ 图像", photo), ("z1", z1), ("z2", z2), ("z3", z3)])

# %% Predict a whole level at once ¦ 一次预测整整一层
# > From the smaller level, every position gets a center and a width. No position waits for another. ¦ 由更小的一层，给每个位置算出中心和宽度。谁也不用等谁。
def predict(z):
    """Center: enlarged z. Width: how much z changes nearby."""
    padded = np.pad(z, 1, mode="edge")
    center = (2 * padded[1:-1, 1:-1] + padded[:-2, 1:-1] + padded[2:, 1:-1] + padded[1:-1, :-2] + padded[1:-1, 2:]) / 6
    change = abs(padded[2:, 1:-1] - padded[:-2, 1:-1]) + abs(padded[1:-1, 2:] - padded[1:-1, :-2])
    big = lambda m: m.repeat(2, axis=0).repeat(2, axis=1)
    return big(center), big(1 + 0.1 * change)

center, width = predict(z1)
show.images([("center ¦ 中心", center), ("width × 8 ¦ 宽度 × 8", width * 8)])

# %% Count the bits of each level ¦ 数每一层的比特
# > The smallest level has no helper, so it is written with equal probabilities. ¦ 最小的一层没有帮手，所以按等概率写入。
def bits(x, center, width, step):
    def cdf(v):                                              # logistic curve, as in the paper ¦ 与论文一样用 logistic 曲线
        return 1 / (1 + np.exp(-np.clip((v - center) / width, -40, 40)))
    p = cdf(x + step / 2) - cdf(x - step / 2)
    return -np.log2(np.maximum(p, 1e-9))

parts = {"z3": z3.size * math.log2(25),
         "z2": bits(z2, *predict(z3), STEP).sum(),
         "z1": bits(z1, *predict(z2), STEP).sum(),
         "pixels ¦ 像素": bits(photo, center, width, 1).sum()}
show.bars([b / 4096 for b in parts.values()], labels=parts, title="Bits per pixel by level ¦ 各层占的每像素比特数")
print("total: ¦ 合计：", round(sum(parts.values()) / 4096, 2), "bits per pixel, lossless ¦ 比特/像素，无损")

# %% Steps the decoder must do one after another ¦ 解码器必须依次完成的步数
# > This is the point of the design: a chain over pixels needs one step per pixel. ¦ 这正是设计的目的：逐像素的链条每个像素都要一步。
show.table(["model ¦ 模型", "steps in a row ¦ 依次步数"], [["pixel by pixel ¦ 逐像素", photo.size], ["level by level ¦ 逐层", 4]])
