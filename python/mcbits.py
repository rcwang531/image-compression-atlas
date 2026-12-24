# %% A bad guess wastes bits ¦ 猜得不准就浪费比特
# > Same setting as BB-ANS: a hidden style z, and x given z. But here the guess q(z|x) is lazy: it always says 50/50. The gap between the two bars is the waste. ¦ 和 BB-ANS 一样的设定：隐藏的风格 z，以及给定 z 的 x。但这里的猜测 q(z|x) 很偷懒：永远说一半一半。两根柱子的差就是浪费。
import math
import random
import show

prior = [8, 8]                                    # p(z) × 16
likelihood = [[12, 2, 1, 1], [1, 1, 6, 8]]        # p(x|z) × 16
q = [8, 8]                                        # the lazy guess × 16 ¦ 偷懒的猜测 × 16

def weight(x, z):
    """p(x, z) / q(z|x): how much better z explains x than the guess expected."""
    return prior[z] / 16 * likelihood[z][x] / 16 / (q[z] / 16)

p = [sum(prior[z] * likelihood[z][x] for z in (0, 1)) / 256 for x in range(4)]
limit = -sum(px * math.log2(px) for px in p)
one_draw = -sum(p[x] * q[z] / 16 * math.log2(weight(x, z)) for x in range(4) for z in (0, 1))
show.bars([one_draw, limit], labels=["bits-back", "limit ¦ 极限"], title="Bits per x ¦ 每个 x 的比特")

# %% Average several draws inside the logarithm ¦ 在对数里面对多次抽签取平均
# > With N draws the cost is −log₂ of the average weight. That average gets steadier as N grows, and the cost sinks to the limit. ¦ 抽 N 次时，代价是平均权重的 −log₂。N 越大平均越稳，代价就降到极限。
def bound(n):
    total = 0
    for x in range(4):
        for ones in range(n + 1):                 # how many of the n draws gave z=1 ¦ n 次里有几次得到 z=1
            chance = math.comb(n, ones) / 2 ** n
            total -= p[x] * chance * math.log2(((n - ones) * weight(x, 0) + ones * weight(x, 1)) / n)
    return total

sizes = [1, 2, 4, 8, 16]
show.line(sizes, {"cost ¦ 代价": [bound(n) for n in sizes], "limit ¦ 极限": [limit] * 5}, title="Bits per x ¦ 每个 x 的比特", xlabel="number of draws N ¦ 抽签次数 N")

# %% Turn it into a coder ¦ 把它变成编码器
# > Borrow N candidates, then borrow the choice j of one (better candidates are likelier). Write the unused ones back at once, then x, z and j. ¦ 借来 N 个候选，再借比特选出其中一个 j（越好的越可能选中）。没用上的立刻写回去，然后写 x、z 和 j。
def push(state, table, s):
    return state // table[s] * sum(table) + sum(table[:s]) + state % table[s]

def pop(state, table):
    slot, s = state % sum(table), 0
    while slot >= sum(table[:s + 1]):
        s += 1
    return table[s] * (state // sum(table)) + slot - sum(table[:s]), s

def choice(x, zs):
    return [likelihood[z][x] * prior[z] * 16 // q[z] for z in zs]     # weights as whole numbers ¦ 整数权重

def encode(state, x, n):
    zs = []
    for _ in range(n):
        state, z = pop(state, q); zs.append(z)                        # borrow n candidates ¦ 借 n 个候选
    state, j = pop(state, choice(x, zs))                              # borrow the choice ¦ 借“选哪个”
    lowest = state
    for i in range(n):
        if i != j: state = push(state, q, zs[i])                      # return the unused ¦ 还没用上的
    state = push(push(state, likelihood[zs[j]], x), prior, zs[j])
    return push(state, [1] * n, j), lowest

def decode(state, n):
    state, j = pop(state, [1] * n)
    state, z = pop(state, prior)
    state, x = pop(state, likelihood[z])
    zs = [z] * n
    for i in reversed(range(n)):
        if i != j: state, zs[i] = pop(state, q)
    state = push(state, choice(x, zs), j)
    for z in reversed(zs):
        state = push(state, q, z)
    return state, x

rng = random.Random(0)
message = [rng.choices(range(4), p)[0] for _ in range(3000)]
start = rng.getrandbits(300) | 1 << 300
rows, up_front = [], []
for n in sizes:
    state = start
    lowest = encode(start, 0, n)[1]
    for x in message:
        state, _ = encode(state, x, n)
    cost, out = (state.bit_length() - 301) / 3000, []
    for _ in message:
        state, x = decode(state, n)
        out.insert(0, x)
    up_front.append(math.log2(start / lowest))
    rows.append([n, cost, bound(n), str(out == message and state == start)])
show.table(["N", "measured bits per x ¦ 实测比特", "theory ¦ 理论", "exact ¦ 精确"], rows)

# %% Share one random number between all draws ¦ 所有抽签共用一个随机数
# > N separate draws need N times the bits on the stack. Instead borrow one number u from 0 to 15 and shift it for the other candidates. Here the even spacing also spreads the candidates over both styles, so two are already enough. ¦ 分开抽 N 次，栈上就要有 N 倍的比特。改为只借一个 0 到 15 的数 u，其他候选由它平移得到。这里等距平移还让候选均匀落在两种风格上，所以两个就够了。
def coupled(u, n):
    places = [(u + i * 16 // n) % 16 for i in range(n)]
    return places, [0 if place < q[0] else 1 for place in places]

def encode_coupled(state, x, n):
    state, u = pop(state, [1] * 16)                                   # the only draw ¦ 唯一一次抽签
    places, zs = coupled(u, n)
    state, j = pop(state, choice(x, zs))
    lowest, z = state, zs[j]
    state = push(state, [1] * q[z], places[j] - z * q[0])             # where u landed inside z's cells ¦ u 落在 z 那几格的第几个
    state = push(push(state, likelihood[z], x), prior, z)
    return push(state, [1] * n, j), lowest

def decode_coupled(state, n):
    state, j = pop(state, [1] * n)
    state, z = pop(state, prior)
    state, x = pop(state, likelihood[z])
    state, inside = pop(state, [1] * q[z])
    u = (inside + z * q[0] - j * 16 // n) % 16
    state = push(state, choice(x, coupled(u, n)[1]), j)
    return push(state, [1] * 16, u), x

rows, shared = [], []
for n in sizes:
    state = start
    shared.append(math.log2(start / encode_coupled(start, 0, n)[1]))
    for x in message:
        state, _ = encode_coupled(state, x, n)
    cost, out = (state.bit_length() - 301) / 3000, []
    for _ in message:
        state, x = decode_coupled(state, n)
        out.insert(0, x)
    rows.append([n, cost, str(out == message and state == start)])
show.table(["N", "measured bits per x ¦ 实测比特", "exact ¦ 精确"], rows)
show.line(sizes, {"separate draws ¦ 分开抽": up_front, "one shared number ¦ 共用一个数": shared}, title="Bits needed on the stack before the first x ¦ 第一个 x 之前栈上要有的比特", xlabel="N")
