# %% Twelve numbers in order ¦ 按顺序排列的 12 个数
# > Values are 0 to 7. We want the median of any stretch. ¦ 值是 0 到 7。我们想求任意一段的中位数。
import numpy as np
import show

series = np.array([3, 5, 2, 7, 4, 4, 1, 6, 3, 5, 2, 4])
show.bars(series, labels=range(1, 13), title="The sequence ¦ 这串数")

# %% Build the tree: one row of bits per level ¦ 建树：每层一排 0/1
# > 0 means "lower half", 1 means "upper half". Each half keeps its order and is split again. ¦ 0 表示“较小的一半”，1 表示“较大的一半”。两半各自保持原来的顺序，再继续分。
def build(values, low, high):
    if high - low == 1:
        return {"value": low}
    middle = (low + high) // 2
    bits = (values >= middle).astype(int)
    return {"bits": bits, "zeros": np.concatenate([[0], np.cumsum(bits == 0)]),      # zeros before each place ¦ 每个位置之前有几个 0
            "left": build(values[bits == 0], low, middle), "right": build(values[bits == 1], middle, high)}

tree = build(series, 0, 8)
print("top level ¦ 最上层", *tree["bits"])
print("lower half ¦ 较小的一半", *series[tree["bits"] == 0])
print("upper half ¦ 较大的一半", *series[tree["bits"] == 1])

# %% Ask for the median of a stretch ¦ 询问某一段的中位数
# > At each level count the zeros in the range, then go left or right. Three steps, however long the range is. ¦ 每层数出这段里有几个 0，再决定往左还是往右。无论这一段多长，都只要三步。
def quantile(tree, start, end, k):
    path = []
    while "value" not in tree:
        z0, z1 = tree["zeros"][start], tree["zeros"][end]
        if k <= z1 - z0:
            start, end, tree, side = z0, z1, tree["left"], "left ¦ 左"
        else:
            k -= z1 - z0
            start, end, tree, side = start - z0, end - z1, tree["right"], "right ¦ 右"
        path.append(side)
    return tree["value"], path

rows = []
for name, start, end in [("first 5 ¦ 前 5 个", 0, 5), ("8 to 12 ¦ 第 8 到 12 个", 7, 12), ("4 to 10 ¦ 第 4 到 10 个", 3, 10)]:
    value, path = quantile(tree, start, end, (end - start + 1) // 2)
    assert value == np.median(series[start:end])
    rows.append([name, " ".join(map(str, series[start:end])), " → ".join(path), value])
show.table(["stretch ¦ 哪一段", "values ¦ 值", "path ¦ 路线", "median ¦ 中位数"], rows)
