# %% Residuals behave differently in flat and busy areas ¦ 平坦区和复杂区的残差不一样
# > Take the left-neighbor residual of every pixel in a test image, and next to it how busy the neighborhood already looked. ¦ 对测试图的每个像素取左邻居残差，同时记下它周围已知的部分有多“热闹”。
import math
from collections import Counter, defaultdict
import show

photo = show.photo(64)
samples = []                                      # (context, residual) ¦ （上下文，残差）
for i in range(1, 64):
    for j in range(2, 64):
        busy = abs(photo[i][j-1] - photo[i][j-2]) + abs(photo[i-1][j] - photo[i-1][j-1])
        context = "flat ¦ 平坦" if busy <= 2 else "medium ¦ 中等" if busy <= 12 else "busy ¦ 复杂"
        samples.append((context, photo[i][j] - photo[i][j-1]))
show.images([("photo ¦ 照片", photo)])

# %% Keep one table of counts per context ¦ 每种上下文各记一张频数表
# > In flat areas the residual is nearly always 0 or ±1. In busy areas it can be anything. ¦ 平坦区的残差几乎总是 0 或 ±1；复杂区则什么都可能。
tables = defaultdict(Counter)
for context, r in samples:
    tables[context][r] += 1
for context in ["flat ¦ 平坦", "medium ¦ 中等", "busy ¦ 复杂"]:
    table = tables[context]
    near = range(-8, 9)
    total = sum(table.values())
    show.bars([table[r] / total for r in near], labels=near, title=f"{context}: share of each residual ¦ {context}：各残差值的占比")

# %% One shared table, or one per context? ¦ 共用一张表，还是每种上下文一张？
# > Add up −log₂(probability) for every residual, both ways. ¦ 两种方式都把每个残差的 −log₂(概率) 加起来。
shared = Counter(r for _, r in samples)
n = len(samples)
bits_shared = sum(-math.log2(shared[r] / n) for _, r in samples)
bits_context = sum(-math.log2(tables[c][r] / sum(tables[c].values())) for c, r in samples)
show.bars([bits_shared / n, bits_context / n], labels=["one table ¦ 一张表", "per context ¦ 分上下文"], title="Bits per pixel (tables not counted) ¦ 每像素比特数（未计表的开销）")

# %% Learn the counts while coding ¦ 边编码边学
# > No table needs to be sent: encoder and decoder both start at 1 for every value and update after each pixel. The average falls while the sky is coded and rises when the textured hill begins. ¦ 不必传送频数表：编码器和解码器都从“每个值计 1 次”开始，每处理一个像素就更新。编码天空时平均值下降，到了有纹理的山丘又上升。
seen = defaultdict(lambda: Counter({r: 1 for r in range(-255, 256)}))
totals = defaultdict(lambda: 511)
bits, progress = 0, []
for k, (context, r) in enumerate(samples, 1):
    bits += -math.log2(seen[context][r] / totals[context])   # cost, using only the past ¦ 只用过去的数据计算代价
    seen[context][r] += 1                                     # then learn ¦ 然后学习
    totals[context] += 1
    if k % 200 == 0:
        progress.append(bits / k)
show.line([200 * (i + 1) for i in range(len(progress))], {"adaptive ¦ 自适应": progress}, title="Average bits per pixel so far ¦ 到目前为止的平均每像素比特数", xlabel="pixels coded ¦ 已编码像素数")
