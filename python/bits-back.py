# %% One x, two styles that could have made it ¦ 一个 x，可能由两种风格产生
# > z is the style. Every table counts out of 16, so ANS can use it directly. ¦ z 是风格。每张表都以 16 为总数，ANS 可以直接使用。
import math
import random
import show

prior = [8, 8]                                    # p(z) × 16
likelihood = [[10, 4, 1, 1], [4, 4, 4, 4]]        # p(x|z) × 16, one row per z ¦ 每个 z 一行

def posterior(x):
    """q(z|x) × 16: which style probably made x? Rounded, and never 0."""
    share = prior[0] * likelihood[0][x] / (prior[0] * likelihood[0][x] + prior[1] * likelihood[1][x])
    first = min(15, max(1, round(16 * share)))
    return [first, 16 - first]

show.table(["x", "q(z=0|x) × 16", "q(z=1|x) × 16"], [[x, *posterior(x)] for x in range(4)])

# %% ANS: one big integer as a stack of bits ¦ ANS：把一个大整数当作比特栈
# > push writes a symbol, pop reads one. Popping works on any number, even one that nobody encoded. ¦ push 写入符号，pop 读出符号。pop 对任何数都有效，哪怕这个数并不是编码得来的。
def push(state, table, s):
    return state // table[s] * 16 + sum(table[:s]) + state % table[s]

def pop(state, table):
    slot, s = state % 16, 0
    while slot >= sum(table[:s + 1]):
        s += 1
    return table[s] * (state // 16) + slot - sum(table[:s]), s

state = 123456789
smaller, s = pop(state, [4, 12])
print("popped symbol ¦ 弹出符号", s, " bits taken: ¦  取走比特：", round(math.log2(state / smaller), 2), " pushed back: ¦  压回去：", push(smaller, [4, 12], s) == state)

# %% Encode one x: borrow, write, write ¦ 编码一个 x：借、写、写
# > Popping z with q(z|x) takes bits off the stack. Then x and z are written with the model's tables. ¦ 用 q(z|x) 弹出 z，会从栈上取走比特。然后用模型的表写入 x 和 z。
def encode(state, x):
    sizes = [math.log2(state)]
    state, z = pop(state, posterior(x));       sizes.append(math.log2(state))
    state = push(state, likelihood[z], x);     sizes.append(math.log2(state))
    state = push(state, prior, z);             sizes.append(math.log2(state))
    return state, z, sizes

start = random.Random(1).getrandbits(64) | 1 << 64          # some earlier data on the stack ¦ 栈上已有一些先前的数据
state, z, sizes = encode(start, 0)
show.table(["", "bits on the stack ¦ 栈上的比特", "change ¦ 变化"], [
    ["start ¦ 开始", sizes[0], 0], [f"borrow z={z} ¦ 借出 z={z}", sizes[1], sizes[1] - sizes[0]],
    ["write x ¦ 写 x", sizes[2], sizes[2] - sizes[1]], ["write z ¦ 写 z", sizes[3], sizes[3] - sizes[2]]])

# %% Decode: the same steps backwards ¦ 解码：同样的步骤倒着做
# > Once x is known, the receiver can rebuild q(z|x) and push z back. The borrowed bits return exactly. ¦ 知道 x 之后，接收方就能重建 q(z|x)，把 z 压回去。借走的比特一个不差地还回来。
def decode(state):
    state, z = pop(state, prior)
    state, x = pop(state, likelihood[z])
    return push(state, posterior(x), z), x

restored, x = decode(state)
print("x =", x, " stack back to where it was: ¦  栈回到原样：", restored == start)

# %% A long message: what is the real cost per x? ¦ 长消息：每个 x 的真实代价是多少？
# > Without bits-back, both z and x are paid in full. With it, the cost comes down to nearly the limit −log₂ p(x). ¦ 不用 bits-back 时，z 和 x 都要全额付费；用了之后，代价降到接近极限 −log₂ p(x)。
rng = random.Random(0)
message = []
for _ in range(3000):
    style = rng.randrange(2)
    message.append(rng.choices(range(4), likelihood[style])[0])
state, plain = start, 0
for x in message:
    best = max((0, 1), key=lambda z: likelihood[z][x])                  # cheapest style, no refund ¦ 选最便宜的风格，没有返还
    plain += 1 - math.log2(likelihood[best][x] / 16)
    state, _, _ = encode(state, x)
limit = sum(-math.log2((likelihood[0][x] + likelihood[1][x]) / 32) for x in message)
show.bars([plain / 3000, (state.bit_length() - start.bit_length()) / 3000, limit / 3000], labels=["no refund ¦ 不返还", "bits-back", "−log₂ p(x)"], title="Bits per symbol ¦ 每符号比特数")
for _ in message:
    state, x = decode(state)
print("everything decoded, start value recovered: ¦ 全部解码，起始值复原：", state == start)
