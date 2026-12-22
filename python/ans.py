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

# %% Now a real image: 4×4 pixels ¦ 现在换成真正的图像：4×4 像素
# > ANS codes any symbols, so first turn the pixels into symbols that repeat a lot. Guess each pixel from its left neighbor (the first column from above) and keep the difference. ¦ ANS 可以编码任何符号，所以先把像素变成经常重复的符号：用左边的邻居猜每个像素（第一列用上面的），只留下差值。
image = [[100, 100, 101, 101],
         [100, 101, 101, 102],
         [101, 101, 102, 102],
         [101, 102, 102, 110]]

def guess(image, r, c):
    if c > 0: return image[r][c - 1]        # left neighbor ¦ 左邻居
    if r > 0: return image[r - 1][c]        # first column: the pixel above ¦ 第一列：上面的像素
    return 100                              # first pixel: an agreed value ¦ 第一个像素：约定好的值

residuals = [[image[r][c] - guess(image, r, c) for c in range(4)] for r in range(4)]
show.grid(image, title="Pixels ¦ 像素")
show.grid(residuals, title="Differences from the guess ¦ 与猜测的差值", signed=True)

# %% Count the differences to fill the slots ¦ 统计差值，分配槽位
# > There are 16 pixels, so the counts add up to M = 16 and can be used as slots directly. The same push and pop work with this new table. ¦ 一共 16 个像素，所以次数之和正好是 M = 16，可以直接当槽位用。push 和 pop 不用改，换上新表就行。
symbols = [d for row in residuals for d in row]
count = {d: symbols.count(d) for d in sorted(set(symbols))}
M = len(symbols)
slots, start = [], {}
for d in count:
    start[d] = len(slots)
    slots += [d] * count[d]
show.table(["slot ¦ 槽位", *range(M)], [["difference ¦ 差值", *slots]])
show.table(["difference ¦ 差值", "count ¦ 次数", "ideal bits ¦ 理想比特"], [[d, count[d], math.log2(M / count[d])] for d in count])

# %% Encode the image into one integer ¦ 把整张图编码成一个整数
# > ANS is last in, first out. Push the last pixel first, so that the decoder gets the first pixel first. ¦ ANS 后进先出。先压入最后一个像素，解码器就能最先拿到第一个像素。
x = M
sizes = [0]
rows = []
for d in reversed(symbols):
    before = x
    x = push(x, d)
    rows.append([d, before, x])
    sizes.append(math.log2(x / M))
show.table(["difference ¦ 差值", "before ¦ 之前", "after ¦ 之后"], rows)
show.line(range(M + 1), {"bits ¦ 比特": sizes}, title="Bits used so far: rare differences make bigger jumps ¦ 已用的比特：越罕见的差值，跳得越高", xlabel="pixels pushed ¦ 已压入的像素数")
print("the whole image is x = ¦ 整张图就是 x =", x)

# %% Decode the integer back into the image ¦ 把整数解码回图像
# > Pop a difference, make the same guess from pixels already decoded, and add the two. ¦ 弹出一个差值，用已解码的像素做同样的猜测，两者相加。
encoded = x
decoded = [[0] * 4 for _ in range(4)]
for r in range(4):
    for c in range(4):
        d, x = pop(x)
        decoded[r][c] = guess(decoded, r, c) + d
    show.grid([[v if i <= r else "?" for v in row] for i, row in enumerate(decoded)], title=f"After row {r + 1}: x = {x} ¦ 第 {r + 1} 行之后：x = {x}")
print("identical: ¦ 完全一致：", decoded == image, " back to x = ¦  回到 x =", x)

# %% How much did it save? ¦ 省了多少？
# > Compare with coding the pixel values themselves. The table of counts must also reach the decoder. It is not included here, and on an image this tiny it would take a noticeable share. ¦ 和直接编码像素值相比。频数表也要传给解码器，这里没有计入；图这么小时，它会占去不小的一部分。
def ideal_bits(values):
    return sum(math.log2(len(values) / values.count(v)) for v in values)

pixels = [p for row in image for p in row]
show.bars([8 * M, ideal_bits(pixels), ideal_bits(symbols), math.log2(encoded / M)],
          labels=["raw ¦ 原始", "pixels, ideal ¦ 像素，理想", "differences, ideal ¦ 差值，理想", "differences, ANS ¦ 差值，ANS"], title="Bits for the 16 pixels ¦ 16 个像素的比特数")
