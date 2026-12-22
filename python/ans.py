# %% Give each symbol some slots ¦ 给每个符号分几个槽位
# > Out of every 8 whole numbers, A owns 5, B owns 2 and C owns 1. That is the probability model. ¦ 每 8 个整数里，A 占 5 个，B 占 2 个，C 占 1 个。这就是概率模型。
import math
import show

count = {"A": 5, "B": 2, "C": 1}
start = {"A": 0, "B": 5, "C": 7}
M = 8
slots = ["A"] * 5 + ["B"] * 2 + ["C"]
show.table(["slot ¦ 槽位", *range(M)], [["owner ¦ 归属", *slots]])

# %% Encode: push symbols into one integer ¦ 编码：把符号压进一个整数
# > Each symbol makes the number about 1/p times bigger: A by 8/5, C by 8. ¦ 每个符号让这个数大约变成 1/p 倍：A 是 8/5 倍，C 是 8 倍。
def push(x, s):
    return (x // count[s]) * M + start[s] + x % count[s]

def pop(x):
    s = slots[x % M]
    return s, count[s] * (x // M) + x % M - start[s]

message = "ABACAAB"
x = M                                   # an agreed starting number ¦ 约定好的起始数
rows = []
for s in message:
    before = x
    x = push(x, s)
    rows.append([s, before, x, round(x / before, 2)])
show.table(["symbol ¦ 符号", "before ¦ 之前", "after ¦ 之后", "growth ¦ 倍数"], rows)

# %% The size of the number is the size of the message ¦ 数有多大，消息就有多长
# > log₂(x) counts the bits. It grows by about −log₂(p) per symbol. ¦ log₂(x) 就是比特数，每个符号大约增加 −log₂(p)。
show.line(range(len(message) + 1), {"log2(x)": [math.log2(M)] + [math.log2(r[2]) for r in rows]}, title="Bits held in x ¦ x 中的比特数", xlabel="symbols pushed ¦ 已压入的符号数")
ideal = sum(-math.log2(count[s] / M) for s in message)
print("x =", x, "=", format(x, "b"), " bits added: ¦  增加的比特：", round(math.log2(x / M), 1), " ideal: ¦  理想值：", round(ideal, 1))

# %% Decode: pop them back, last one first ¦ 解码：弹出来，后进先出
# > The remainder x % 8 names the slot, and the slot names the symbol. ¦ 余数 x % 8 指出槽位，槽位指出符号。
decoded = ""
for _ in message:
    s, smaller = pop(x)
    print(f"x = {x:<6} slot {x % M} -> {s} ¦ x = {x:<6} 槽位 {x % M} -> {s}")
    x = smaller
    decoded = s + decoded               # put it in front ¦ 放到最前面
print(decoded, decoded == message, " back to x = ¦  回到 x =", x)
