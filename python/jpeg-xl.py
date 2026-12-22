# %% Each pixel comes with facts the decoder knows ¦ 每个像素都有解码器已知的信息
# > The rules may ask about these facts, because they use only decoded neighbors. ¦ 规则可以就这些信息提问，因为它们只用到已解码的邻居。
import numpy as np
import show

photo = np.array(show.photo(64))
x = photo[1:, 2:].ravel()
W, WW = photo[1:, 1:-1].ravel(), photo[1:, :-2].ravel()
N, NW = photo[:-1, 2:].ravel(), photo[:-1, 1:-1].ravel()
row = np.repeat(np.arange(1, 64), 62)
facts = {"|N-NW|": abs(N - NW), "|W-NW|": abs(W - NW), "|W-WW|": abs(W - WW), "row ¦ 行号": row}
low, high = np.minimum(W, N), np.maximum(W, N)
predictors = {"W": W, "N": N, "Average ¦ 平均": (W + N) // 2, "Gradient ¦ 梯度": np.clip(W + N - NW, low, high)}
show.images([("photo ¦ 照片", photo)])
show.table(["pixel ¦ 像素", *facts], [[i, *[f[i] for f in facts.values()]] for i in (0, 2000, 3500)])

# %% A leaf: the best predictor for its pixels ¦ 叶子：为自己的像素选最好的预测器
# > The cost is the total entropy of the residuals, plus something for storing the leaf's table. ¦ 代价是残差的总熵，再加上存这张概率表的开销。
TABLE_COST = 150                                          # a rough price per leaf, in bits ¦ 每个叶子的大致开销（比特）

def leaf(rows):
    best = None
    for name, guess in predictors.items():
        _, n = np.unique(x[rows] - guess[rows], return_counts=True)
        bits = -(n * np.log2(n / n.sum())).sum() + TABLE_COST
        if best is None or bits < best[0]:
            best = (bits, name)
    return best

everything = np.arange(len(x))
print("one leaf for the whole image: ¦ 整张图一个叶子：", round(leaf(everything)[0] / len(x), 2), "bits per pixel, using ¦ 比特/像素，使用", leaf(everything)[1])

# %% Grow the tree: ask the question that saves most ¦ 长树：问最省比特的问题
# > Try every fact with a few thresholds. Split only if both halves together get cheaper. ¦ 对每个信息试几个阈值。只有拆开后总代价更低才拆。
lines, leaves = [], []

def grow(rows, depth=0, label=""):
    bits, name = leaf(rows)
    best = (bits, None)
    if depth < 3:
        for fact, values in facts.items():
            for t in np.unique(np.quantile(values[rows], [0.1, 0.25, 0.5, 0.75, 0.9]).astype(int)):
                yes, no = rows[values[rows] > t], rows[values[rows] <= t]
                if len(yes) and len(no):
                    total = leaf(yes)[0] + leaf(no)[0]
                    if total < best[0]:
                        best = (total, (fact, t, yes, no))
    pad = "    " * depth + (label + " " if label else "")
    if best[1] is None:
        lines.append(f"{pad}predict {name}: {len(rows)} px, {bits / len(rows):.2f} bpp ¦ {pad}预测 {name}：{len(rows)} 像素，{bits / len(rows):.2f} bpp")
        leaves.append((rows, bits))
    else:
        fact, t, yes, no = best[1]
        lines.append(f"{pad}{fact} > {t}?")
        grow(yes, depth + 1, "yes: ¦ 是：")
        grow(no, depth + 1, "no: ¦ 否：")

grow(everything)
print("\n".join(lines))

# %% Which leaf handles which pixel? ¦ 哪个叶子负责哪些像素？
# > The encoder stores this tree in the file, and the decoder walks it for every pixel. ¦ 编码器把这棵树写进文件，解码器对每个像素都走一遍。
picture = np.zeros(len(x))
for k, (rows, _) in enumerate(leaves):
    picture[rows] = 40 + 215 * k / max(1, len(leaves) - 1)
show.images([("one gray per leaf ¦ 每个叶子一种灰度", picture.reshape(63, 62))])
show.bars([leaf(everything)[0] / len(x), sum(b for _, b in leaves) / len(x)], labels=["one leaf ¦ 一个叶子", "tree ¦ 树"], title="Bits per pixel, tables included ¦ 每像素比特数（含概率表）")
