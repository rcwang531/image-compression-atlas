# %% Start with a small image ¦ 从一张小图开始
# > Every number is one pixel, from 0 (black) to 255 (white). ¦ 每个数字是一个像素，从 0（黑）到 255（白）。
import math
from collections import Counter
import show

image = [[100, 102, 104, 107, 110, 112],
         [101, 103, 106, 108, 111, 114],
         [103, 105, 107, 110, 160, 162],
         [104, 106, 109, 158, 163, 165]]
show.grid(image, title="Original ¦ 原图")

# %% Decorrelate and quantize ¦ 去相关与量化
# > Guess each pixel from the one to its left and keep only the miss, rounded to a multiple of step. The guess uses decoded pixels, because that is all the decoder will have. ¦ 用左边的像素猜当前像素，只留下猜错的部分，并取整到 step 的倍数。猜测用的是解码后的像素，因为解码器手里只有这些。
step = 3                              # 1 = lossless ¦ 1 = 无损

def encode(image, step):
    codes = []
    for row in image:
        left, row_codes = 128, []
        for pixel in row:
            residual = pixel - left              # decorrelate ¦ 去相关
            q = round(residual / step)           # quantize ¦ 量化
            left = left + q * step               # what the decoder will see ¦ 解码器将看到的值
            row_codes.append(q)
        codes.append(row_codes)
    return codes

codes = encode(image, step)
show.grid(codes, title="Quantized residuals: mostly small ¦ 量化后的残差：大多很小", signed=True)

# %% Model: how often does each value occur? ¦ 建模：每个值出现多少次？
# > A probability model is just a table saying which values are likely. ¦ 概率模型就是一张表，说明哪些值更可能出现。
values = [q for row in codes for q in row]
counts = Counter(values)
symbols = sorted(counts)
show.bars([counts[s] for s in symbols], labels=symbols, title="Counts of each residual ¦ 每个残差值的次数")

# %% Entropy-code: likely values get fewer bits ¦ 熵编码：常见的值花更少比特
# > An ideal coder spends −log₂(probability) bits on each value. ¦ 理想的编码器为每个值花 −log₂(概率) 比特。
bits = sum(-math.log2(counts[q] / len(values)) for q in values)
print("raw: ¦ 原始：", len(values) * 8, "bits ¦ 比特")
print("coded: ¦ 编码后：", round(bits), "bits, without the table itself ¦ 比特，未计入概率表本身")

# %% Decode: run it backwards ¦ 解码：反过来做一遍
# > Add each residual back to the pixel on the left. ¦ 把每个残差加回到左边的像素上。
decoded = []
for row in codes:
    left, out = 128, []
    for q in row:
        left = left + q * step
        out.append(left)
    decoded.append(out)
errors = [[d - p for d, p in zip(drow, prow)] for drow, prow in zip(decoded, image)]
show.grid(decoded, title="Decoded ¦ 解码结果")
show.grid(errors, title="Error: never more than 1 when step = 3 ¦ 误差：step = 3 时不超过 1", signed=True)
