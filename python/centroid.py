# %% A set of similar pictures ¦ 一组相似的图
# > Six pictures of one scene with small differences. ¦ 同一场景的六张图，差别很小。
import numpy as np
import show

rng = np.random.default_rng(0)
scene = np.array(show.photo(32))
texture = rng.integers(-40, 41, scene.shape)              # shared detail ¦ 共同的细节
similar = [np.clip(scene + texture + rng.integers(-3, 4, scene.shape), 0, 255) for _ in range(6)]
show.images([("picture 1 ¦ 图 1", similar[0]), ("picture 2 ¦ 图 2", similar[1])])

# %% Store the average and the differences ¦ 存平均图和差图
# > Round the average first, and take differences from the rounded one. ¦ 先把平均图取整，再用取整后的图来求差。
def centroid(pictures):
    average = np.round(np.mean(pictures, axis=0)).astype(int)
    return average, [p - average for p in pictures]

average, differences = centroid(similar)
show.images([("difference 1 ¦ 差图 1", differences[0]), ("difference 2 ¦ 差图 2", differences[1])], signed=True)
print("exact again ¦ 精确还原", all(np.array_equal(average + d, p) for d, p in zip(differences, similar)))

# %% The mean is one read away ¦ 均值一读就有
# > The stored average is off by at most half a gray level. ¦ 存下的平均图最多差半个灰度级。
show.images([("stored average ¦ 存下的平均图", average)])
print("largest error ¦ 最大误差", abs(average - np.mean(similar, axis=0)).max().round(2))

# %% Does it save bits? ¦ 省比特吗？
# > Estimate the bits with the entropy of left-neighbor differences. It helps only when the pictures are alike. ¦ 用“减去左邻居”之后的熵来估计比特数。只有图片相似时才划算。
def bits(a):
    a = np.diff(a, axis=1, prepend=0)
    p = np.unique(a, return_counts=True)[1] / a.size
    return float(-(p * np.log2(p)).sum())

def compare(pictures):
    average, differences = centroid(pictures)
    return sum(map(bits, pictures)) / 6, (bits(average) + sum(map(bits, differences))) / 6

different = [np.roll(np.rot90(scene, i), 5 * i, axis=0) for i in range(6)]
show.table(["set ¦ 图组", "each alone ¦ 各自压缩", "average + differences ¦ 平均图 + 差图"], [["similar ¦ 相似", *compare(similar)], ["different ¦ 不相似", *compare(different)]], title="Bits per pixel ¦ 每像素比特数")
