# %% Nine frames of the same place ¦ 同一地点的九帧
# > A bright patch passes through. We want the background without it. ¦ 一块亮斑从画面里经过。我们要的是没有它的背景。
import numpy as np
import show

rng = np.random.default_rng(3)
scene = np.array(show.photo(32), float) * 0.6
frames = np.stack([scene + rng.normal(0, 2, scene.shape) for _ in range(9)])
for t in range(9):
    x = 3 * t
    frames[t, 10:20, x:x + 8] = 235
show.images([(f"frame {t + 1} ¦ 第 {t + 1} 帧", frames[t]) for t in (0, 4, 8)])

# %% Read one number per block: its average ¦ 每块只读一个数：平均值
# > In a DCT stream this is the DC coefficient divided by 8. Here we average directly. ¦ 在 DCT 码流里，它就是 DC 系数除以 8。这里直接求平均。
blocks = frames.reshape(9, 4, 8, 4, 8).swapaxes(2, 3)      # frame, row, column, 8, 8 ¦ 帧、行、列、8、8
means = blocks.mean(axis=(3, 4))
show.bars(means[:, 1, 1], labels=range(1, 10), title="One block's average in each frame ¦ 同一块在每帧里的平均值")

# %% Copy the block from the frame in the middle ¦ 从居中的那一帧复制整块
# > Only this one frame's detail is needed for the block. ¦ 这一块只需要这一帧的细节。
order = np.argsort(means, axis=0)
chosen = order[4]                                           # position of the median ¦ 中位数的位置
show.grid(chosen + 1, title="Which frame each block comes from ¦ 每块来自第几帧")
picked = np.take_along_axis(blocks, chosen[None, :, :, None, None], axis=0)[0]
background = picked.swapaxes(1, 2).reshape(32, 32)

# %% Compare with the pixel-by-pixel median ¦ 与逐像素中位数比较
# > Close, but not the same thing: every block is a real observation from one frame. ¦ 很接近，但不是一回事：每一块都是某一帧的真实观测。
pixel_median = np.median(frames, axis=0)
show.images([("one frame per block ¦ 每块取一帧", background), ("pixel median ¦ 逐像素中位数", pixel_median), ("true scene ¦ 真实场景", scene)])
print("mean error, block choice ¦ 平均误差，按块选", abs(background - scene).mean().round(2))
print("mean error, pixel median ¦ 平均误差，逐像素中位数", abs(pixel_median - scene).mean().round(2))
print("detail read ¦ 读取的细节", "1 / 9")
