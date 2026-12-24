# %% A smooth reversible function is not reversible after rounding ¦ 光滑的可逆函数，取整后就不可逆了
# > f stands in for a trained flow. Where f is flat, several x round to the same z, so sending the rounded f(x) loses data. ¦ f 代替训练好的流模型。f 平缓的地方，几个 x 会取整成同一个 z，所以直接传取整后的 f(x) 会丢数据。
import math
import random
import show

def f(x):
    return x - 0.9 * math.sin(x)

def slope(x):
    return 1 - 0.9 * math.cos(x)

def f_inverse(z):
    low, high = z - 1, z + 1                       # f only grows, so search by halving ¦ f 单调增，二分查找即可
    for _ in range(60):
        middle = (low + high) / 2
        low, high = (middle, high) if f(middle) < z else (low, middle)
    return low

D = 2 ** -12                                       # x and z are both stored on this grid ¦ x 和 z 都存在这个网格上
show.table(["x (grid steps) ¦ x（格数）", "rounded f(x) ¦ 取整的 f(x)"], [[k, round(f(k * D) / D)] for k in range(100, 106)])

# %% The bill for one x: borrow z near f(x), then pay for x and z ¦ 一个 x 的账单：在 f(x) 附近借一个 z，再付 x 和 z
# > z is drawn from a tiny bell curve around f(x), stretched by the slope of f. The big numbers nearly cancel. ¦ z 从 f(x) 附近一个很窄的钟形曲线里抽出，宽度按 f 的斜率拉伸。几个大数几乎互相抵消。
def bits(value, center, width):
    """-log2 of the probability of one grid step under a bell curve."""
    return (((value - center) / width) ** 2 / 2 + math.log(width * math.sqrt(2 * math.pi) / D)) / math.log(2)

S = 2 ** -7                                        # sigma: how wide the noise is ¦ sigma：噪声有多宽
x = 1.0
z = f(x) + S * slope(x) * 0.5
borrow, pay_x, pay_z = bits(z, f(x), S * slope(x)), bits(x, f_inverse(z), S), bits(z, 0, 1)
ideal = bits(f(x), 0, 1) - math.log2(slope(x))     # -log2 p(x) from the change of variables ¦ 由变量替换得到的 -log2 p(x)
show.bars([-borrow, pay_x, pay_z, pay_x + pay_z - borrow, ideal], labels=["borrow z ¦ 借 z", "x given z ¦ 按 z 付 x", "z", "net ¦ 净", "ideal ¦ 理想"], title="Bits for x = 1 ¦ x = 1 的比特数", mark=[3])

# %% Do it with a real ANS stack ¦ 用真正的 ANS 栈来做
# > The bell curve is cut into grid steps, and each gets a whole number of cells out of 2³². ¦ 把钟形曲线切成一格一格，每一格从 2³² 个编号里分到整数个。
M = 2 ** 32

def cells(k, center, width):
    """How many of the M cells lie below grid step k."""
    first, last = math.floor((center - 12 * width) / D), math.ceil((center + 12 * width) / D)
    share = 0.5 * math.erfc(-((k - 0.5) * D - center) / width / math.sqrt(2))
    return first, last, 0 if k <= first else M if k > last else k - first + int(share * (M - (last - first + 1)))

def push(state, k, center, width):
    low, high = cells(k, center, width)[2], cells(k + 1, center, width)[2]
    return state // (high - low) * M + low + state % (high - low)

def pop(state, center, width):
    slot = state % M
    k, last, _ = cells(0, center, width)
    while k < last:                                # which step owns this cell? ¦ 这个编号属于哪一格？
        middle = (k + last + 1) // 2
        k, last = (middle, last) if cells(middle, center, width)[2] <= slot else (k, middle - 1)
    low, high = cells(k, center, width)[2], cells(k + 1, center, width)[2]
    return state // M * (high - low) + slot - low, k

def encode(state, xk):
    x = xk * D
    state, zk = pop(state, f(x), S * slope(x))     # borrow ¦ 借
    state = push(state, xk, f_inverse(zk * D), S)
    return push(state, zk, 0, 1)

def decode(state):
    state, zk = pop(state, 0, 1)
    state, xk = pop(state, f_inverse(zk * D), S)
    x = xk * D
    return push(state, zk, f(x), S * slope(x)), xk # give back ¦ 还

rng = random.Random(0)
data = [round(f_inverse(rng.gauss(0, 1)) / D) for _ in range(400)]
start = state = rng.getrandbits(400) | 1 << 400
for xk in data:
    state = encode(state, xk)
cost = (state.bit_length() - start.bit_length()) / len(data)
ideal = sum(bits(f(k * D), 0, 1) - math.log2(slope(k * D)) for k in data) / len(data)
print("bits per x: ¦ 每个 x 的比特：", round(cost, 2), "  ideal: ¦   理想：", round(ideal, 2))
out = []
for _ in data:
    state, xk = decode(state)
    out.insert(0, xk)
print("all x exact: ¦ 所有 x 精确还原：", out == data, "  stack restored: ¦   栈复原：", state == start)

# %% The catch: narrow noise is accurate, a fine grid is expensive to start ¦ 代价：噪声要窄才准，网格要细，起步就贵
# > Wide noise treats a curved f as straight and wastes bits. Narrow noise needs an even finer grid, and every finer step adds a bit to borrow. ¦ 噪声太宽，就会把弯曲的 f 当成直线，浪费比特。噪声窄了，网格要更细，而网格每细一倍就要多借 1 比特。
def waste(width):
    total = 0
    for i in range(4000):
        x, e = data[i % 400] * D, rng.gauss(0, 1)
        z = f(x) + width * slope(x) * e
        total += bits(x, f_inverse(z), width) + bits(z, 0, 1) - bits(z, f(x), width * slope(x)) - bits(f(x), 0, 1) + math.log2(slope(x))
    return total / 4000

show.bars([waste(2 ** -k) for k in (1, 2, 3, 5, 7)], labels=["σ=1/2", "1/4", "1/8", "1/32", "1/128"], title="Wasted bits per x ¦ 每个 x 浪费的比特")
average = sum(bits(f(k * D) + S * slope(k * D), f(k * D), S * slope(k * D)) for k in data) / 400
print("borrowed for each x here: about ¦ 这里每个 x 约借走", round(average, 1), "bits ¦ 比特")
