# %% Wavelet coefficients form trees ¦ 小波系数构成树
# > Position 1 is the coarsest detail. The children of position i are 2i and 2i+1, at the next finer scale. One dimension keeps the picture simple; images use four children. ¦ 位置 1 是最粗的细节。位置 i 的孩子是 2i 和 2i+1，在更细一级。这里用一维便于理解；图像里每个节点有四个孩子。
import show

coefficients = [0, 57, -34, 9, 22, 5, 3, -2, -13, 7, 1, 2, 0, 3, -1, 0]     # position 0 is unused ¦ 位置 0 不用
show.bars(coefficients[1:], labels=range(1, 16), title="Coefficients, coarse to fine ¦ 系数，从粗到细")

def tree(i):
    """All positions below i, including i."""
    return [] if i >= 16 else [i, *tree(2 * i), *tree(2 * i + 1)]

# %% One pass: label what is new and big ¦ 一遍扫描：标出新出现的大系数
# > P and N are big and positive or negative. T says "this whole tree is small". Z is small itself but has something big below. ¦ P 和 N 表示大的正数和负数。T 表示“整棵树都小”。Z 表示自己小，但下面有大的。
print("the tree below position 3: ¦ 位置 3 下面的整棵树：", tree(3), "->", [coefficients[j] for j in tree(3)])
found = {}                                   # position -> value known so far ¦ 位置 -> 目前已知的近似值

def dominant_pass(T):
    symbols, skip = [], set()
    for i in range(1, 16):
        if i in skip or i in found:
            continue
        value = coefficients[i]
        if abs(value) >= T:
            symbols.append((i, "P" if value > 0 else "N"))
            found[i] = 1.5 * T * (1 if value > 0 else -1)      # middle of [T, 2T) ¦ [T, 2T) 的中点
        elif all(abs(coefficients[j]) < T for j in tree(i) if j not in found):
            symbols.append((i, "T"))
            skip.update(tree(i))                               # nothing more to say about these ¦ 这些都不用再说
        else:
            symbols.append((i, "Z"))
    return symbols

def refine_pass(T, old):
    bits = []
    for i in old:                            # was the value in the upper or lower half? ¦ 值在上半区还是下半区？
        upper = abs(coefficients[i]) >= abs(found[i])
        found[i] += (T / 2 if upper else -T / 2) * (1 if found[i] > 0 else -1)
        bits.append(int(upper))
    return bits

# %% Halve the threshold and repeat ¦ 阈值减半，再来一遍
# > The stream can stop after any row of this table. ¦ 码流可以在这张表的任意一行之后停下。
T, rows, errors = 32, [], []
while T >= 2:
    old = list(found)
    symbols = dominant_pass(T)
    bits = refine_pass(T, old)
    rows.append([T, " ".join(f"{i}:{s}" for i, s in symbols), "".join(map(str, bits)) or "-"])
    errors.append(sum(abs(coefficients[i] - found.get(i, 0)) for i in range(1, 16)) / 15)
    T //= 2
show.table(["T", "position:label ¦ 位置:标记", "refinement bits ¦ 细化比特"], rows)

# %% Every pass sharpens the result ¦ 每一遍都让结果更准
# > Large coefficients arrive first, so the error drops fastest at the start. ¦ 大系数先到，所以误差一开始下降最快。
show.bars(errors, labels=[f"T={r[0]}" for r in rows], title="Average error after each pass ¦ 每遍之后的平均误差")
show.table(["position ¦ 位置", *range(1, 16)], [["true ¦ 真值", *coefficients[1:]], ["decoded ¦ 解码", *[found.get(i, 0) for i in range(1, 16)]]])
