# %% A language model: guess the next letter ¦ 语言模型：猜下一个字母
# > Count which letter followed the last few letters. A large language model does the same job with a far longer memory. ¦ 统计最近几个字母之后出现过什么。大语言模型做的是同一件事，只是记忆长得多。
import math
import zlib
from collections import Counter, defaultdict
import show

text = ("the cat sat on the mat. the dog sat on the log. the cat saw the dog and the dog saw the cat. "
        "the cat ran to the mat and the dog ran to the log. then the cat sat and the dog sat. ") * 3
alphabet = sorted(set(text))

class Model:
    def __init__(self, memory):
        self.memory, self.seen = memory, defaultdict(Counter)

    def probability(self, past, letter):
        """Mix the guesses of short and long contexts: longer ones count when they have been seen."""
        p = 1 / len(alphabet)
        for n in range(self.memory + 1):
            counts = self.seen[past[len(past) - n:] if n else ""]
            total = sum(counts.values())
            p = (counts[letter] + 0.5 * p) / (total + 0.5)
        return p

    def learn(self, past, letter):
        for n in range(self.memory + 1):
            self.seen[past[len(past) - n:] if n else ""][letter] += 1

model = Model(3)
for i, letter in enumerate(text[:300]):
    model.learn(text[max(0, i - 3):i], letter)
best = sorted(alphabet, key=lambda c: -model.probability("he ", c))[:5]
show.bars([model.probability("he ", c) for c in best], labels=best, title="After 'the ', the next letter is probably … ¦ “the ”之后的下一个字母很可能是……")

# %% Log-loss is file size ¦ 对数损失就是文件大小
# > Arithmetic coding spends −log₂(probability) bits per letter. Learning while coding means no table has to be sent. ¦ 算术编码为每个字母花 −log₂(概率) 比特。边编码边学习，就不必传送任何表。
def compress(memory):
    model, costs = Model(memory), []
    for i, letter in enumerate(text):
        past = text[max(0, i - memory):i]
        costs.append(-math.log2(model.probability(past, letter)))
        model.learn(past, letter)
    return costs

costs = compress(4)
show.line(range(0, len(text), 10), {"bits ¦ 比特": [sum(costs[i:i + 10]) / 10 for i in range(0, len(text), 10)]}, title="Bits per letter as the model learns ¦ 模型边学边编码时每个字母的比特数", xlabel="position ¦ 位置")

# %% Better prediction, smaller file ¦ 预测越准，文件越小
# > Compare memories of different length with zlib, the engine of gzip. The text repeats a lot, which suits every method here. ¦ 比较不同记忆长度，以及 zlib（gzip 的核心）。这段文字重复很多，对所有方法都有利。
sizes = {f"memory {m} ¦ 记忆 {m}": sum(compress(m)) / 8 for m in (0, 1, 2, 4, 6)}
sizes["zlib"] = len(zlib.compress(text.encode(), 9))
sizes["raw ¦ 原始"] = len(text)
show.bars(sizes.values(), labels=sizes, title="Bytes ¦ 字节数")

# %% Count the model too ¦ 模型本身也要算
# > A pretrained model must be stored somewhere: 2 bytes per parameter. It pays off only on enough data. The rates here are made-up round numbers. ¦ 预训练模型总得存在某个地方：每个参数 2 字节。数据足够多才划算。这里的压缩率是虚构的整数。
rows = []
for data_mb in [1, 100, 1000, 10**6]:
    small = 0.30 * data_mb                                  # classical tool: no model to ship ¦ 传统工具：无需附带模型
    large = 0.10 * data_mb + 2 * 1000                       # a 1-billion-parameter model ¦ 10 亿参数的模型
    rows.append([data_mb, small, large, "model ¦ 模型" if large < small else "classical ¦ 传统"])
show.table(["data, MB ¦ 数据 MB", "classical ¦ 传统", "model + its weights ¦ 模型 + 权重", "smaller ¦ 更小的是"], rows)
