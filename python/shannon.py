# %% A source with unequal symbols ¦ 符号概率不等的信源
# > Four residual values, some far more common than others. ¦ 四种残差值，有的远比其他的常见。
import heapq
import itertools
import math
import show

p = {"0": 0.7, "1": 0.15, "2": 0.1, "3": 0.05}
show.bars(p.values(), labels=p, title="Probabilities ¦ 概率")

# %% Ideal cost of each symbol ¦ 每个符号的理想代价
# > −log₂(p) bits: the rarer, the dearer. ¦ −log₂(p) 比特：越罕见越贵。
cost = {s: -math.log2(q) for s, q in p.items()}
show.bars(cost.values(), labels=cost, title="Ideal bits ¦ 理想比特数")

# %% Entropy: no lossless code can do better ¦ 熵：任何无损编码都不能更好
# > Average the costs, weighted by probability. ¦ 按概率加权，对代价取平均。
H = sum(p[s] * cost[s] for s in p)
print("fixed-length code: ¦ 定长码：", math.log2(len(p)), "bits per symbol ¦ 比特/符号")
print("entropy: ¦ 熵：", round(H, 3), "bits per symbol ¦ 比特/符号")

# %% Shannon's trick: code symbols in groups ¦ 香农的办法：成组编码
# > A whole-bit code for single symbols wastes bits. Give codewords to blocks of n symbols, and the waste per symbol is less than 1/n. ¦ 给单个符号分配整数比特会有浪费。改为给 n 个符号的组分配码字，每个符号的浪费就小于 1/n。
def average_length(probabilities):
    # Huffman: every merge adds one bit to everything inside it. ¦ Huffman：每次合并，组内所有符号都多一比特。
    heap = list(probabilities)
    heapq.heapify(heap)
    total = 0
    while len(heap) > 1:
        merged = heapq.heappop(heap) + heapq.heappop(heap)
        total += merged
        heapq.heappush(heap, merged)
    return total

sizes = [1, 2, 3, 4, 5, 6]
per_symbol = [average_length(math.prod(group) for group in itertools.product(p.values(), repeat=n)) / n for n in sizes]
show.line(sizes, {"best block code ¦ 最佳分组码": per_symbol, "entropy ¦ 熵": [H] * len(sizes)}, title="Bits per symbol ¦ 每符号比特数", xlabel="symbols per block ¦ 每组符号数")
show.table(["block size ¦ 组大小", "bits per symbol ¦ 比特/符号"], list(zip(sizes, per_symbol)))
