# %% A quantizer with a guarantee ¦ 带保证的量化器
# > With step 2δ+1, every value is at most δ away from the center of its bin. ¦ 步长取 2δ+1，每个值离所在格子的中心最多 δ。
import math
from collections import Counter
import show

delta = 2

def quantize(r, delta):
    sign = 1 if r >= 0 else -1
    return sign * ((abs(r) + delta) // (2 * delta + 1))

rows = [[r, quantize(r, delta), quantize(r, delta) * (2 * delta + 1)] for r in range(-7, 8)]
show.table(["residual ¦ 残差", "code ¦ 编号", "restored ¦ 恢复值"], rows)

# %% Wrong: predict from the original pixels ¦ 错误做法：用原始像素预测
# > The decoder does not have the originals, so its small errors pile up. ¦ 解码器没有原始像素，小误差会越积越多。
pixels = [100 + 3 * i for i in range(20)]
step = 2 * delta + 1

codes = [quantize(b - a, delta) for a, b in zip(pixels, pixels[1:])]
drifting = [pixels[0]]
for q in codes:
    drifting.append(drifting[-1] + q * step)
show.table(["pixel ¦ 像素", *range(0, 20, 4)], [["original ¦ 原值", *pixels[::4]], ["decoded ¦ 解码", *drifting[::4]]])

# %% Right: predict from the decoded pixels ¦ 正确做法：用解码后的像素预测
# > The encoder tracks what the decoder will have. Each new residual then also corrects the last error. ¦ 编码器跟踪解码器手里的值，于是每个新残差也会修正上一次的误差。
decoded = [pixels[0]]
for p in pixels[1:]:
    q = quantize(p - decoded[-1], delta)
    decoded.append(decoded[-1] + q * step)

show.line(range(20), {"open loop (wrong) ¦ 开环（错误）": [abs(a - b) for a, b in zip(drifting, pixels)], "closed loop ¦ 闭环": [abs(a - b) for a, b in zip(decoded, pixels)]},
          title="Absolute error along the row ¦ 沿这一行的绝对误差", xlabel="pixel ¦ 像素")
print("largest closed-loop error: ¦ 闭环最大误差：", max(abs(a - b) for a, b in zip(decoded, pixels)), "  δ =", delta)

# %% What the tolerance buys ¦ 容忍误差能换来什么
# > Code a whole test image for several δ. ¦ 用不同的 δ 编码整张测试图。
photo = show.photo(64)

def encode(image, delta):
    codes, worst = [], 0
    for row in image:
        left = 128
        for p in row:
            q = quantize(p - left, delta)
            left += q * (2 * delta + 1)
            worst = max(worst, abs(left - p))
            codes.append(q)
    n = len(codes)
    return sum(c / n * -math.log2(c / n) for c in Counter(codes).values()), worst

results = [encode(photo, d) for d in range(5)]
show.bars([bits for bits, _ in results], labels=[f"δ={d}" for d in range(5)], title="Bits per pixel ¦ 每像素比特数")
print("largest error for each δ: ¦ 各 δ 的最大误差：", [worst for _, worst in results])
