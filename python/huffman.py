# %% Count the symbols ¦ 统计符号
# > Common letters should get short codewords, so first find out which are common. ¦ 常见的字母应该用短码字，所以先看哪些常见。
import heapq
from collections import Counter
import show

text = "ABRACADABRA"
counts = Counter(text)
show.bars(counts.values(), labels=counts.keys(), title="How often each letter occurs ¦ 每个字母出现的次数")

# %% Build the tree: join the two smallest, again and again ¦ 建树：反复合并最小的两个
# > Each merge pushes the two smallest groups one level deeper, which makes their codewords one bit longer. ¦ 每次合并都让最小的两组下降一层，它们的码字因此长一比特。
# Each heap item: (count, tie-breaker, tree). A tree is a letter or a (left, right) pair. ¦ 堆里每一项：（次数，编号，树）。树要么是一个字母，要么是（左，右）一对。
heap = [(count, i, letter) for i, (letter, count) in enumerate(counts.items())]
heapq.heapify(heap)

steps = []
next_id = len(heap)
while len(heap) > 1:
    count1, _, left = heapq.heappop(heap)       # smallest ¦ 最小的
    count2, _, right = heapq.heappop(heap)      # second smallest ¦ 第二小的
    heapq.heappush(heap, (count1 + count2, next_id, (left, right)))
    next_id += 1
    steps.append([len(steps) + 1, f"{left} ({count1})", f"{right} ({count2})", count1 + count2])
tree = heap[0][2]
show.table(["step ¦ 步", "join ¦ 合并", "with ¦ 与", "total ¦ 合计"], steps, title="The merges ¦ 合并过程")

# %% Read the codewords off the tree ¦ 从树上读出码字
# > Going left adds a 0, going right adds a 1. Letters sit only at the ends, so no codeword is the start of another. ¦ 向左走加 0，向右走加 1。字母只在末端，所以没有哪个码字是另一个的开头。
codes = {}

def walk(node, prefix):
    if isinstance(node, str):
        codes[node] = prefix
    else:
        walk(node[0], prefix + "0")
        walk(node[1], prefix + "1")

walk(tree, "")
show.table(["letter ¦ 字母", "count ¦ 次数", "codeword ¦ 码字"], [[s, counts[s], codes[s]] for s in sorted(codes, key=lambda s: len(codes[s]))])

# %% Encode and decode ¦ 编码与解码
# > The decoder reads bits until they match a codeword. There is never any doubt where one ends. ¦ 解码器逐比特读，直到凑成一个码字；码字在哪里结束从不含糊。
bits = "".join(codes[letter] for letter in text)
letter_of = {code: letter for letter, code in codes.items()}

decoded, buffer = "", ""
for bit in bits:
    buffer += bit
    if buffer in letter_of:
        decoded += letter_of[buffer]
        buffer = ""

print(" ".join(codes[letter] for letter in text))
print("bits: ¦ 比特数：", len(bits), "  with 3 bits per letter: ¦   每个字母 3 比特时：", 3 * len(text))
print("decoded: ¦ 解码：", decoded, decoded == text)
