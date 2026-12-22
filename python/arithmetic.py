# %% Give every symbol a slice of [0, 1) ¦ 在 [0, 1) 里给每个符号分一段
# > The width of each slice is the symbol's probability. Fractions keep the arithmetic exact. ¦ 每段的宽度就是符号的概率。用分数可以保证计算没有误差。
import math
from fractions import Fraction as F
import show

slices = {"A": (F(0), F(6, 10)), "B": (F(6, 10), F(9, 10)), "C": (F(9, 10), F(1))}
show.bars([float(high - low) for low, high in slices.values()], labels=slices, title="Slice widths ¦ 每段的宽度")

# %% Encode: shrink the interval once per symbol ¦ 编码：每个符号让区间缩小一次
# > Zoom into the slice of the next symbol. Likely symbols shrink the interval less. ¦ 放大到下一个符号对应的那一段。越可能的符号，区间缩得越少。
def encode(message):
    low, width, rows = F(0), F(1), []
    for symbol in message:
        start, end = slices[symbol]
        low = low + width * start
        width = width * (end - start)
        rows.append([symbol, float(low), float(low + width), float(width)])
    return low, width, rows

message = "ABAAC"
low, width, rows = encode(message)
show.table(["symbol ¦ 符号", "low ¦ 下端", "high ¦ 上端", "width ¦ 宽度"], [[r[0]] + [f"{x:.5f}" for x in r[1:]] for r in rows])
show.bars([r[3] for r in rows], labels=[f"{i + 1}:{r[0]}" for i, r in enumerate(rows)], title="Interval width after each symbol ¦ 每个符号之后的区间宽度")

# %% Write one binary number inside the interval ¦ 写下区间里的一个二进制数
# > Take the shortest binary number that stays inside the interval whatever bits follow it. That takes at most 2 bits more than −log₂(width). ¦ 取最短的二进制数，并且无论后面再接什么比特都不会跑出区间。它最多比 −log₂(宽度) 多 2 比特。
n = 1
while F(math.ceil(low * 2**n) + 1, 2**n) > low + width:
    n += 1
code = math.ceil(low * 2**n)
print("bits written: ¦ 写出的比特：", format(code, f"0{n}b"), "=", code / 2**n)
print("used ¦ 用了", n, "bits; ideal ¦ 比特；理想值", round(-math.log2(width), 2))

# %% Decode: see which slice the number falls in ¦ 解码：看这个数落在哪一段
# > Find the slice, output its symbol, stretch that slice back to [0, 1), and repeat. ¦ 找到所在的段，输出对应符号，把这一段拉伸回 [0, 1)，如此重复。
value = F(code, 2**n)
decoded = ""
for _ in range(len(message)):                 # the length is sent separately ¦ 消息长度另外传送
    for symbol, (start, end) in slices.items():
        if start <= value < end:
            print(f"{float(value):.4f} -> {symbol}")
            decoded += symbol
            value = (value - start) / (end - start)
            break
print(decoded, decoded == message)
