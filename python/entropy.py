# %% Surprise: rare events cost more bits ¦ 惊讶程度：罕见事件花更多比特
# > An event with probability p carries −log₂(p) bits. Halving the probability adds one bit. ¦ 概率为 p 的事件带有 −log₂(p) 比特的信息。概率减半，就多一比特。
import math
from collections import Counter
import show

def surprise(p):
    return -math.log2(p)

chances = [1/2, 1/4, 1/8, 1/16, 1/32]
show.bars([surprise(p) for p in chances], labels=["1/2", "1/4", "1/8", "1/16", "1/32"], title="Bits of surprise ¦ 信息量（比特）")

# %% Entropy: the average surprise ¦ 熵：平均的惊讶程度
# > Weight each symbol's surprise by how often it happens. ¦ 按每个符号出现的频率，对它的信息量加权平均。
def entropy(message):
    n = len(message)
    return sum(count / n * surprise(count / n) for count in Counter(message).values())

message = "AAAAAABBCD"
rows = []
for symbol, count in Counter(message).items():
    p = count / len(message)
    rows.append([symbol, p, surprise(p), p * surprise(p)])
show.table(["symbol ¦ 符号", "p", "surprise ¦ 信息量", "p × surprise ¦ p × 信息量"], rows)
print("entropy = ¦ 熵 =", round(entropy(message), 3), "bits per symbol; a fixed code needs 2 ¦ 比特/符号；定长码需要 2")

# %% Predictable messages have low entropy ¦ 越可预测，熵越低
# > The entropy depends only on the frequencies, and it is highest when all symbols are equally likely. ¦ 熵只取决于各符号的频率；所有符号等可能时最大。
messages = ["AAAAAAAA", "AAAAAAAB", "AAAABBCD", "ABCDABCD"]
show.bars([entropy(m) for m in messages], labels=messages, title="Entropy, bits per symbol ¦ 熵（比特/符号）")

# %% Two symbols: from certain to 50/50 ¦ 两个符号：从确定到五五开
# > A coin that always lands heads tells you nothing. A fair coin tells you one bit. ¦ 永远正面朝上的硬币不提供任何信息；公平的硬币提供 1 比特。
ps = [i / 20 for i in range(1, 20)]
curve = [p * surprise(p) + (1 - p) * surprise(1 - p) for p in ps]
show.line(ps, {"entropy ¦ 熵": curve}, title="Entropy of a biased coin ¦ 不公平硬币的熵", xlabel="probability of heads ¦ 正面概率")
