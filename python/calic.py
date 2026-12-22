# %% Look at the slopes around the pixel ¦ 观察像素周围的坡度
# > dh measures change along the row, dv change down the column. Both use only pixels already decoded. ¦ dh 衡量沿行方向的变化，dv 衡量沿列方向的变化。两者都只用已解码的像素。
import math
from collections import Counter, defaultdict
import show

def neighbors(x, i, j):
    return dict(W=x[i][j-1], WW=x[i][j-2], N=x[i-1][j], NW=x[i-1][j-1], NE=x[i-1][j+1], NN=x[i-2][j], NNE=x[i-2][j+1])

def slopes(n):
    dh = abs(n["W"] - n["WW"]) + abs(n["N"] - n["NW"]) + abs(n["N"] - n["NE"])
    dv = abs(n["W"] - n["NW"]) + abs(n["N"] - n["NN"]) + abs(n["NE"] - n["NNE"])
    return dh, dv

edge = [[50, 50, 200, 200], [50, 50, 200, 200], [50, 50, 200, 200]]
show.grid(edge, title="A vertical edge; we predict the outlined pixel ¦ 竖直边缘；要预测的是框出的像素", mark=[(2, 2)])
print("dh, dv =", slopes(neighbors(edge, 2, 2)), "-> copy N, along the edge ¦ -> 沿着边缘照抄 N")

# %% Gradient-adjusted prediction (GAP) ¦ 梯度调整预测（GAP）
# > Strong slope one way: copy along the edge. Otherwise blend, leaning toward the calmer direction. ¦ 某个方向坡度很大：沿边缘照抄。否则混合几个邻居，并偏向更平缓的方向。
def gap(n):
    dh, dv = slopes(n)
    W, N = n["W"], n["N"]
    if dv - dh > 80: return W
    if dh - dv > 80: return N
    guess = (W + N) / 2 + (n["NE"] - n["NW"]) / 4
    if dv - dh > 32: return (guess + W) / 2
    if dv - dh > 8: return (3 * guess + W) / 4
    if dh - dv > 32: return (guess + N) / 2
    if dh - dv > 8: return (3 * guess + N) / 4
    return guess

print("prediction at the edge: ¦ 边缘处的预测：", gap(neighbors(edge, 2, 2)), " true value: ¦  真值：", edge[2][2])

# %% Learn from past mistakes in the same situation ¦ 从相同情形下的旧错误中学习
# > Each context remembers its average error and corrects the next guess. Eight activity levels then choose the probability table. ¦ 每种上下文记住自己的平均误差，用来修正下一次猜测。再按 8 档活跃度选择概率表。
photo = show.photo(64)
total, count = defaultdict(float), defaultdict(int)
tables = defaultdict(Counter)
plain, corrected = [], []
previous_error = 0
for i in range(2, 64):
    for j in range(2, 63):
        n = neighbors(photo, i, j)
        guess = gap(n)
        texture = tuple(n[key] < guess for key in ("W", "N", "NW", "NE"))       # which neighbors are darker? ¦ 哪些邻居更暗？
        activity = sum(slopes(n)) + 2 * abs(previous_error)
        level = sum(activity > t for t in (5, 15, 25, 42, 60, 85, 140))          # 0 to 7
        context = (texture, level // 2)
        bias = total[context] / count[context] if count[context] else 0
        plain.append(photo[i][j] - round(guess))
        error = photo[i][j] - round(guess + bias)
        corrected.append(error)
        tables[level][error] += 1
        total[context] += photo[i][j] - guess
        count[context] += 1
        previous_error = error
show.table(["activity level ¦ 活跃度档位", "pixels ¦ 像素数", "average |error| ¦ 平均 |误差|"],
           [[k, sum(t.values()), sum(abs(e) * c for e, c in t.items()) / sum(t.values())] for k, t in sorted(tables.items())])

# %% Bits per pixel, step by step ¦ 每像素比特数，逐步比较
# > The last bar uses a separate table per level. A small image makes that look better than it is, because the tables are not counted. ¦ 最后一根柱子每档各用一张表。图小时它会显得比实际更好，因为没有计入频数表的开销。
def bits(counter):
    n = sum(counter.values())
    return sum(-c * math.log2(c / n) for c in counter.values())

N = len(plain)
show.bars([bits(Counter(plain)) / N, bits(Counter(corrected)) / N, sum(bits(t) for t in tables.values()) / N],
          labels=["GAP", "+ correction ¦ + 修正", "+ 8 tables ¦ + 8 张表"], title="Bits per pixel ¦ 每像素比特数")
