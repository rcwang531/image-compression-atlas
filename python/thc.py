# %% Eight machines, eight vectors ¦ 八台机器，八个向量
# > Everyone wants the average of all vectors, not the vectors themselves. ¦ 大家要的是所有向量的平均，而不是每个向量。
import numpy as np
import show

rng = np.random.default_rng(3)
signal = np.sin(np.linspace(0, 6, 30))
vectors = [signal + rng.normal(0, 0.3, 30) for _ in range(8)]
truth = np.mean(vectors, axis=0)
show.line(range(30), {"machine 1 ¦ 机器 1": vectors[0], "true average ¦ 真实平均": truth}, title="One vector and the average ¦ 一个向量与平均值", xlabel="position ¦ 位置")

# %% Agree on one range ¦ 先约定同一个范围
# > Four bits give 16 levels. Everyone uses the same 16. ¦ 4 比特有 16 个级别，大家用同样的 16 个。
low, high = min(v.min() for v in vectors), max(v.max() for v in vectors)
step = (high - low) / 15

def compress(v):
    exact = (v - low) / step
    return np.floor(exact + rng.random(v.size)).clip(0, 15).astype(int)   # random rounding ¦ 随机取整

codes = [compress(v) for v in vectors]
show.table(["machine ¦ 机器", *range(1, 9)], [[i + 1, *c[:8]] for i, c in enumerate(codes[:3])], title="First codes ¦ 前几个编号")

# %% Add integers, decode once ¦ 整数相加，解码一次
# > The server only adds. The total needs a few more bits than one code. ¦ 服务器只做加法。总和比单个编号多用几位。
total = sum(codes)
mean = low + total / 8 * step
show.line(range(30), {"true mean ¦ 真实均值": truth, "decoded once ¦ 解码一次": mean}, title="The average ¦ 平均值", xlabel="position ¦ 位置")
print("largest total ¦ 最大的总和", total.max(), "/", 8 * 15)

# %% More machines, less error ¦ 机器越多，误差越小
# > Random rounding has no bias, so errors cancel. ¦ 随机取整没有偏差，所以误差会互相抵消。
def error(n):
    data = [np.clip(signal + rng.normal(0, 0.3, 30), low, high) for _ in range(n)]
    decoded = low + sum(compress(v) for v in data) / n * step
    return np.sqrt(np.mean((decoded - np.mean(data, axis=0)) ** 2))

counts = [1, 4, 16, 64]
show.bars([np.mean([error(n) for _ in range(20)]) for n in counts], labels=counts, title="Error by number of machines ¦ 误差与机器数")
