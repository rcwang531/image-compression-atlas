# %% The scene on board ¦ 星上的图像
# > Two different jobs start from the same picture: sending the science data, and making a thumbnail for browsing. ¦ 同一张图要完成两件不同的事：传回科学数据，以及制作供浏览的缩略图。
import numpy as np
import show

scene = np.array(show.photo(64))
raw_bits = scene.size * 8
show.images([("scene ¦ 场景", scene)])

# %% Job 1: lossless for the downlink ¦ 任务一：下行用无损压缩
# > Predict each pixel from the one on its left, fold the sign, and write each block of 16 with the best Rice setting k. ¦ 用左边的像素预测，把正负号折叠掉，再让每 16 个一组选最合适的 Rice 参数 k。
left = np.concatenate([np.full((64, 1), 128), scene[:, :-1]], axis=1)
residual = (scene - left).ravel()
m = np.where(residual >= 0, 2 * residual, -2 * residual - 1)     # 0, -1, 1, -2 -> 0, 1, 2, 3

lossless_bits, chosen = 0, []
for i in range(0, len(m), 16):
    costs = [int((m[i:i+16] >> k).sum()) + 16 * (1 + k) for k in range(8)]
    chosen.append(int(np.argmin(costs)))
    lossless_bits += 3 + min(costs)                               # 3 bits to say which k ¦ 3 比特说明用了哪个 k
show.images([("chosen k: brighter = busier ¦ 选中的 k：越亮越复杂", np.array(chosen).reshape(64, 4).repeat(16, axis=1) * 40)])
print(f"ratio {raw_bits / lossless_bits:.2f}:1, every pixel exact ¦ 压缩比 {raw_bits / lossless_bits:.2f}:1，每个像素都精确")

# %% Job 2: a thumbnail for browsing ¦ 任务二：供浏览的缩略图
# > Average 4×4 blocks, then round to 16 gray levels. ¦ 对 4×4 的块取平均，再取整到 16 级灰度。
small = scene.reshape(16, 4, 16, 4).mean(axis=(1, 3))
codes = np.round(small / 17).astype(int)
thumb = codes * 17
show.images([("thumbnail, 16×16 ¦ 缩略图，16×16", thumb)])

# %% Compare the two ¦ 对比两者
# > One is for measuring, the other is for finding. ¦ 一个用来测量，一个用来查找。
enlarged = thumb.repeat(4, axis=0).repeat(4, axis=1)
show.table(["", "bits ¦ 比特", "ratio ¦ 压缩比", "largest error ¦ 最大误差"],
           [["downlink ¦ 下行", lossless_bits, raw_bits / lossless_bits, 0],
            ["thumbnail ¦ 缩略图", codes.size * 4, raw_bits / (codes.size * 4), abs(enlarged - scene).max()]])
