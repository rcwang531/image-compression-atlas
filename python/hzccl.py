# %% Eight pictures, one error limit ¦ 八张图，同一个误差上限
# > The same scene; the noise starts at a different height in every other picture. Every pixel may be off by at most 2. ¦ 同一场景，相邻两张图的噪声从不同高度开始。每个像素最多允许差 2。
import numpy as np
import show

rng = np.random.default_rng(0)
scene = np.array(show.photo(32), float)
scene[:20] = 200                                          # flat sky ¦ 平坦的天空
top = [8, 14] * 4                                         # first noisy row ¦ 从第几行开始有噪声
pictures = [scene + np.where(np.arange(32)[:, None] < r, 0, rng.normal(0, 12, scene.shape)) for r in top]
eps = 2
show.images([("picture 1 ¦ 图 1", pictures[0]), ("picture 2 ¦ 图 2", pictures[1])])

# %% Compress each one ¦ 各自压缩
# > Round to integers, then keep the first integer and the neighbour differences, in blocks of 8. ¦ 取整，再存第一个整数和相邻差，每 8 个一块。
def compress(picture):
    q = np.round(picture.ravel() / (2 * eps)).astype(int)
    return q[0], np.diff(q, prepend=q[0]).reshape(-1, 8)

def decode(first, diffs):
    return (first + np.cumsum(diffs)).reshape(32, 32) * 2 * eps

packed = [compress(p) for p in pictures]
show.grid(packed[0][1][60:64], title="Differences in four blocks ¦ 四个块的差值", signed=True)

# %% Add block by block ¦ 逐块相加
# > Two constant blocks: just a marker. One constant block: copy the other. Otherwise add integers. ¦ 两块都不变：只记标记。一块不变：复制另一块。否则才做整数相加。
used = {"marker": 0, "copy": 0, "add": 0}

def add(a, b):
    out = np.zeros_like(a[1])
    for i, (x, y) in enumerate(zip(a[1], b[1])):
        if not x.any() and not y.any():
            used["marker"] += 1
        elif not x.any() or not y.any():
            out[i] = x if x.any() else y
            used["copy"] += 1
        else:
            out[i] = x + y
            used["add"] += 1
    return a[0] + b[0], out

total = packed[0]
for p in packed[1:]:
    total = add(total, p)
show.bars(list(used.values()), labels=["marker ¦ 标记", "copy ¦ 复制", "add ¦ 相加"], title="How blocks were added ¦ 各块的相加方式")

# %% Decode once ¦ 只解码一次
# > The sum may be off by 8 × eps, but dividing by 8 brings the mean back within eps. ¦ 总和的误差最多 8 × eps，除以 8 之后，均值的误差又回到 eps 以内。
mean_image = decode(*total) / 8
truth = np.mean(pictures, axis=0)
show.images([("true mean ¦ 真实均值", truth), ("decoded once ¦ 解码一次", mean_image)])
print("largest error ¦ 最大误差", abs(mean_image - truth).max().round(3), " eps", eps)
print("same as decoding all 8 ¦ 与逐张解码相同", np.allclose(mean_image, np.mean([decode(*p) for p in packed], axis=0)))
