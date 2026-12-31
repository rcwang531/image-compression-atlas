# %% Three cars, three partial views ¦ 三辆车，各看到一部分
# > Each car sees part of the same map, with noise. White areas are hidden from it. ¦ 每辆车看到同一张地图的一部分，带噪声。白色区域是它看不到的。
import numpy as np
import show

rng = np.random.default_rng(8)
road = np.zeros((16, 16))
road[4:7, 3:6] = road[9:12, 9:13] = road[2:4, 11:14] = 1     # objects ¦ 物体
visible = np.zeros((3, 16, 16), bool)
visible[0, :, :9], visible[1, :9, 5:], visible[2, 6:, 6:] = True, True, True
views = np.where(visible, road + rng.normal(0, 0.15, (3, 16, 16)), 0)
show.images([(f"car {i + 1} ¦ 车 {i + 1}", np.where(visible[i], views[i] * 160 + 40, 255)) for i in range(3)])

# %% Each car compresses its own features ¦ 每辆车各自压缩自己的特征
# > The paper trains a network with a hyperprior. Here averaging 2×2 patches and rounding stand in for it. No car knows what the others send. ¦ 论文用带超先验的网络。这里用 2×2 平均加取整代替。每辆车都不知道别人发了什么。
pool = lambda x: x.reshape(16 // 2, 2, 8, 2).mean(axis=(1, 3))
messages = [np.round(pool(v) * 4).astype(int) for v in views]
confidence = [pool(m.astype(float)) for m in visible]
def entropy(q):
    p = np.unique(q, return_counts=True)[1] / q.size
    return -(p * np.log2(p)).sum()
print("bits per car ¦ 每辆车的比特", [round(entropy(m) * m.size) for m in messages], " raw 8-bit ¦ 原始 8 比特", 16 * 16 * 8)

# %% Merge whatever arrives ¦ 收到几份就合并几份
# > A weighted mean works for any number of senders in any order. ¦ 加权平均不在乎有几份、什么顺序。
def merge(ids):
    weight = sum(confidence[i] for i in ids)
    return sum(messages[i] / 4 for i in ids) / np.maximum(weight, 1e-9) * (weight > 0)

truth = pool(road)
rows = [[" + ".join(str(i + 1) for i in ids), abs(merge(ids) - truth).mean()] for ids in ([0], [0, 1], [2, 0], [0, 1, 2])]
show.table(["cars ¦ 车", "mean error ¦ 平均误差"], rows)
show.images([("car 1 alone ¦ 只有车 1", merge([0]) * 200 + 30), ("all three ¦ 三辆合并", merge([0, 1, 2]) * 200 + 30), ("true ¦ 真实", truth * 200 + 30)])
