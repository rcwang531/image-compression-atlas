# %% Two stations, each with its own readings ¦ 两个站点，各有各的读数
# > The readings are whole numbers from 0 to 63. We want the median of both without sending every number. ¦ 读数是 0 到 63 的整数。我们想要两边合起来的中位数，又不想把所有数都发出去。
import numpy as np
import show

rng = np.random.default_rng(1)
a = np.clip(rng.normal(24, 6, 300).round(), 0, 63).astype(int)
b = np.clip(rng.normal(40, 8, 200).round(), 0, 63).astype(int)
print("means ¦ 均值", a.mean().round(1), b.mean().round(1), " medians ¦ 中位数", np.median(a), np.median(b))

# %% Squeeze counts into a small tree ¦ 把计数压进一棵小树
# > Node 1 covers 0–63, nodes 2 and 3 cover its halves, and so on; leaves are single values. A pair of small counts is merged into the parent. ¦ 节点 1 管 0–63，节点 2 和 3 各管一半，依此类推，叶子是单个值。两个兄弟的计数都很小时，就并进上一层。
SIZE = 64
def compress(tree, k):
    n = sum(tree.values())
    tree = dict(tree)
    for node in range(2 * SIZE - 1, 1, -2):          # siblings are node and node - 1 ¦ 兄弟是 node 和 node - 1
        total = tree.get(node, 0) + tree.get(node - 1, 0) + tree.get(node // 2, 0)
        if 0 < total <= n // k and (node in tree or node - 1 in tree):
            tree.pop(node, None), tree.pop(node - 1, None)
            tree[node // 2] = total
    return tree

def digest(values, k):
    leaves, counts = np.unique(values, return_counts=True)
    return compress({SIZE + int(v): int(c) for v, c in zip(leaves, counts)}, k)

K = 20
da, db = digest(a, K), digest(b, K)
print("numbers sent ¦ 发送的计数", len(da), len(db), " instead of ¦ 而不是", len(a), len(b))

# %% Merge, then ask for the median ¦ 合并，再问中位数
# > Merging adds matching counts and squeezes again. To answer, add up counts in order of each node's highest value. ¦ 合并就是把相同节点的计数相加，再压一次。回答时按每个节点的最大值从小到大累加。
def node_range(node):
    level = node.bit_length() - 1
    width = SIZE >> level
    start = (node - (1 << level)) * width
    return start, start + width - 1

def quantile(tree, q):
    need, seen = q * sum(tree.values()), 0
    for node in sorted(tree, key=lambda v: (node_range(v)[1], -v)):
        seen += tree[node]
        if seen >= need:
            return node_range(node)[1]

merged = compress({v: da.get(v, 0) + db.get(v, 0) for v in da | db}, K)
both = np.concatenate([a, b])
answer = quantile(merged, 0.5)
rank_error = abs((both <= answer).mean() - 0.5)
print("counts kept ¦ 保留的计数", len(merged))
print("median ¦ 中位数", answer, " true ¦ 真实值", np.median(both))
print("the two medians averaged ¦ 直接平均两个中位数", (np.median(a) + np.median(b)) / 2)
print("rank error ¦ 名次误差", f"{rank_error:.1%}", " limit log2(64) / k ¦ 上限 log2(64) / k", f"{6 / K:.0%}")
