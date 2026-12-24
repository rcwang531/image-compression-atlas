# %% Buckets of equal probability ¦ 等概率的小格
# > z is a real number, but ANS counts cells. Cut the prior into 256 buckets that are equally likely: wherever the prior sits, writing z then costs exactly 8 bits. ¦ z 是实数，而 ANS 只会数格子。把先验切成 256 个概率相等的小格：不管先验在哪里，写 z 都正好花 8 比特。
import math
import random
import zlib
from statistics import NormalDist
import show

K = 256
edges = [-1e9] + [NormalDist().inv_cdf(i / K) for i in range(1, K)] + [1e9]     # for a prior with mean 0, width 1 ¦ 对应均值 0、宽度 1 的先验
middles = [NormalDist().inv_cdf((i + 0.5) / K) for i in range(K)]
show.table(["prior ¦ 先验", "bucket 0 ends at ¦ 第 0 格止于", "bucket 127 is ¦ 第 127 格宽", "bits for any bucket ¦ 任一格的比特"],
           [[f"mean {m}, width {w} ¦ 均值 {m}，宽度 {w}", m + w * edges[1], w * (edges[128] - edges[127]), math.log2(K)] for m, w in ((128, 60), (200, 10))])

# %% One small rule, slid over the image ¦ 一条小规则，在图上滑动
# > Each 2×2 block has one hidden z, its rough brightness. The same few numbers serve every block, so any image size works. HiLLoC does this with a deep convolutional VAE. ¦ 每个 2×2 块有一个隐藏的 z，即它的大致亮度。所有块共用同样几个数，所以什么尺寸的图都行。HiLLoC 用的是深层卷积 VAE。
M = 2 ** 20
phi = lambda t: 0.5 * math.erfc(-t / math.sqrt(2))
WIDTH = 7                                              # how far pixels stray from z ¦ 像素偏离 z 的幅度

def table(n, share_below):
    """Turn probabilities into whole cells: start of each symbol out of M, none empty."""
    return [k + int(share_below(k) * (M - n)) for k in range(n)] + [M]

def posterior(block):
    """q(z|block): a bell curve around the block's mean, summed over each bucket."""
    mean = sum(block) / 4
    return table(K, lambda k: phi((128 + 60 * edges[k] - mean) / (WIDTH / 2)))

pixel_tables = [table(256, lambda v, m=m: 0 if v == 0 else phi((v - 0.5 - 128 - 60 * m) / WIDTH)) for m in middles]

def blocks(img):
    n = len(img)
    return [[img[r][c], img[r][c + 1], img[r + 1][c], img[r + 1][c + 1]] for r in range(0, n, 2) for c in range(0, n, 2)]

q = posterior([100, 104, 98, 102])
show.bars([(q[k + 1] - q[k]) / M for k in range(75, 95)], labels=range(75, 95), title="q(z | block with mean 101), by bucket ¦ q(z | 均值为 101 的块)，按小格")

# %% Bits-back on whole images of any size ¦ 对任意尺寸的整张图做 bits-back
# > First draw z for every block, then write all pixels, then all z. Drawing everything at once is what makes parallel hardware fast. ¦ 先为每个块抽 z，再写所有像素，再写所有 z。一次全抽出来，并行硬件才跑得快。
def push(state, t, s):
    size = t[s + 1] - t[s]
    return state // size * M + t[s] + state % size

def pop(state, t):
    slot, s, high = state % M, 0, len(t) - 2
    while s < high:
        middle = (s + high + 1) // 2
        s, high = (middle, high) if t[middle] <= slot else (s, middle - 1)
    return state // M * (t[s + 1] - t[s]) + slot - t[s], s

prior = [k * (M // K) for k in range(K + 1)]           # equal buckets ¦ 每格相等

def encode(state, img):
    parts, zs = blocks(img), []
    for b in parts:
        state, z = pop(state, posterior(b))
        zs.append(z)
    lowest = state.bit_length()                        # the stack is at its lowest here ¦ 栈在这里最低
    for b, z in zip(parts, zs):
        for v in b:
            state = push(state, pixel_tables[z], v)
    for z in zs:
        state = push(state, prior, z)
    return state, lowest

def decode(state, n):
    zs, parts = [], []
    for _ in range(n * n // 4):
        state, z = pop(state, prior)
        zs.insert(0, z)
    for z in reversed(zs):
        b = []
        for _ in range(4):
            state, v = pop(state, pixel_tables[z])
            b.insert(0, v)
        parts.insert(0, b)
    for b, z in zip(reversed(parts), reversed(zs)):
        state = push(state, posterior(b), z)
    return state, parts

rows, start = [], random.Random(0).getrandbits(20000) | 1 << 20000
for n in (8, 16, 32, 64):
    img = show.photo(n)
    state, lowest = encode(start, img)
    back, parts = decode(state, n)
    rows.append([f"{n}×{n}", (state.bit_length() - 20001) / n ** 2, 20001 - lowest, str(back == start and parts == blocks(img))])
show.table(["image ¦ 图像", "net bits per pixel ¦ 净比特/像素", "bits needed up front ¦ 要预先垫的比特", "exact ¦ 精确"], rows)

# %% Start small: a normal codec fills the stack ¦ 从小处起步：先用普通编码器填栈
# > Instead of random filler, code the first small patch with an ordinary codec (zlib here, FLIF in the paper). Its file is the stack. Then the patches grow. ¦ 不放随机填充，而是用普通编码器压第一小块（这里是 zlib，论文用 FLIF）。它的文件就是栈。之后图块越来越大。
photo = show.photo(64)
crop = lambda r, c, n: [row[c:c + n] for row in photo[r:r + n]]
first = crop(0, 0, 16)
state = int.from_bytes(b"\1" + zlib.compress(bytes(v for row in first for v in row), 9), "big")
rows, bottom = [["zlib", "16×16", "-", state.bit_length()]], state
patches = [crop(0, 16, 16), crop(16, 0, 16), crop(16, 16, 16), crop(0, 32, 32), crop(32, 0, 32), crop(32, 32, 32)]
for p in patches:
    before = state.bit_length()
    state, lowest = encode(state, p)
    rows.append(["bits-back", f"{len(p)}×{len(p)}", lowest, state.bit_length()])
show.table(["coder ¦ 编码器", "patch ¦ 图块", "lowest stack (bits) ¦ 栈最低时（比特）", "stack after ¦ 之后的栈"], rows)
print("the whole 64×64 photo: ¦ 整张 64×64：", round(state.bit_length() / 4096, 2), "bits per pixel, no filler bits ¦ 比特/像素，没有填充比特")
for p in reversed(patches):
    state, parts = decode(state, len(p))
    assert parts == blocks(p)
print("exact, and the zlib file is back: ¦ 精确还原，zlib 文件也回来了：", state == bottom)
