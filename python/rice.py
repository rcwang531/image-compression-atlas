# %% Differences, folded to 0, 1, 2, 3 … ¦ 求差并折叠成 0、1、2、3……
# > Predict each value from the one before. Then 0, −1, 1, −2 become 0, 1, 2, 3, so small misses get small numbers. ¦ 用前一个值预测当前值，再把 0、−1、1、−2 变成 0、1、2、3，这样小误差对应小数字。
import show

samples = [100, 101, 101, 100, 102, 103, 103, 102, 110, 95, 120, 90, 111, 130, 105, 88]
differences = [b - a for a, b in zip([100] + samples, samples)]

def fold(r):
    return 2 * r if r >= 0 else -2 * r - 1

m = [fold(r) for r in differences]
show.bars(samples, title="Samples: calm, then rough ¦ 样本：先平静后剧烈")
show.table(["difference ¦ 差值", *differences], [["folded m ¦ 折叠后 m", *m]])

# %% The Rice code ¦ Rice 码
# > Cut m into a high part and k low bits. Write the high part as that many 0s and a 1, then the low bits as they are. ¦ 把 m 分成高位部分和 k 个低位。高位部分写成同样多个 0 再加一个 1，低位照原样写。
def rice(m, k):
    low = format(m & ((1 << k) - 1), f"0{k}b") if k else ""
    return "0" * (m >> k) + "1" + low

show.table(["m", "k=0", "k=1", "k=2", "k=3"], [[n] + [rice(n, k) for k in range(4)] for n in [0, 1, 2, 5, 9]])

# %% Choose k for each block of 8 ¦ 每 8 个一组选 k
# > Try every k and keep the shortest. The choice itself costs 3 bits. ¦ 每个 k 都试一遍，留下最短的。选择本身花 3 比特。
stream = ""
for start in range(0, len(m), 8):
    block = m[start:start + 8]
    lengths = [sum(len(rice(v, k)) for v in block) for k in range(8)]
    k = lengths.index(min(lengths))
    show.bars(lengths, labels=[f"k={i}" for i in range(8)], title=f"Block {start // 8 + 1}: bits for each k ¦ 第 {start // 8 + 1} 组：各 k 的比特数", mark=[k])
    stream += format(k, "03b") + "".join(rice(v, k) for v in block)
print(len(stream), "bits instead of ¦ 比特，原始为", 8 * len(samples))

# %% Decode ¦ 解码
# > Count zeros until the 1, read k more bits, unfold, and add to the previous value. ¦ 数 0 直到遇见 1，再读 k 比特，反折叠，加到前一个值上。
position, previous, decoded = 0, 100, []

def read(n):
    global position
    position += n
    return int(stream[position - n:position] or "0", 2)

for _ in range(len(samples) // 8):
    k = read(3)
    for _ in range(8):
        high = 0
        while read(1) == 0:
            high += 1
        value = (high << k) + read(k)
        previous += value // 2 if value % 2 == 0 else -(value + 1) // 2
        decoded.append(previous)
print(decoded, decoded == samples)
