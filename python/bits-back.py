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

# %% Now an image: one hidden style per 2×2 block ¦ 现在换成图像：每个 2×2 块有一个隐藏风格
# > Each pixel is a gray level from 0 to 3. Four pixels share one z, so z is a smaller 2×2 picture, like the latent of a VAE. The tables are the ones from step 1: z=0 means mostly dark, z=1 means anything goes. ¦ 每个像素是 0 到 3 的灰度级。四个像素共用一个 z，所以 z 是一张更小的 2×2 图，就像 VAE 的隐变量。表仍是第 1 步的那些：z=0 表示大多偏暗，z=1 表示什么都可能。
image = [[0, 0, 1, 1],
         [1, 0, 1, 1],
         [1, 2, 0, 1],
         [1, 3, 1, 1]]
corners = [(0, 0), (0, 2), (2, 0), (2, 2)]        # top-left pixel of each block ¦ 每个块的左上角像素

def get_block(r, c):
    return [image[r][c], image[r][c + 1], image[r + 1][c], image[r + 1][c + 1]]

def fit(block, z):
    """p(z) × p(block|z): multiply the table entries of the four pixels."""
    return prior[z] / 16 * math.prod(likelihood[z][x] / 16 for x in block)

def block_posterior(block):
    """q(z|block) × 16: all four pixels vote on the style."""
    first = min(15, max(1, round(16 * fit(block, 0) / (fit(block, 0) + fit(block, 1)))))
    return [first, 16 - first]

show.grid([[85 * v for v in row] for row in image], title="The image, shown as gray level × 85 ¦ 图像，显示为灰度级 × 85")
q0 = [block_posterior(get_block(r, c))[0] for r, c in corners]
show.grid([[f"{q}/16" for q in q0[:2]], [f"{q}/16" for q in q0[2:]]], title="q(z=0|block): how sure are we that the block is the dark style? ¦ q(z=0|块)：有多确定这个块是偏暗风格？")

# %% Encode the image, block by block ¦ 逐块编码图像
# > The same three moves as before, but now one borrowed z is used to write four pixels. ¦ 还是那三个动作，只是现在借来一个 z，用它写入四个像素。
def encode_block(state, block):
    state, z = pop(state, block_posterior(block))     # borrow ¦ 借
    for x in block:
        state = push(state, likelihood[z], x)         # write the four pixels ¦ 写入四个像素
    return push(state, prior, z), z                   # write z ¦ 写入 z

state, rows, borrowed = start, [], []
for r, c in corners:
    block, before = get_block(r, c), state
    state, z = encode_block(state, block)
    borrowed.append(z)
    refund = math.log2(16 / block_posterior(block)[z])
    net = math.log2(state / before)
    rows.append([str(block), z, net + refund, -refund, net])
show.table(["block ¦ 块", "z", "written ¦ 写入", "borrowed ¦ 借走", "net bits ¦ 净比特"], rows)
show.grid([[str(z) for z in borrowed[:2]], [str(z) for z in borrowed[2:]]], title="The hidden 2×2 picture z ¦ 隐藏的 2×2 图 z")
encoded = state

# %% Decode the image and return the borrowed bits ¦ 解码图像，归还借走的比特
# > ANS is last in, first out, so the last block comes out first, and its pixels come out in reverse. ¦ ANS 后进先出，所以最后一个块最先出来，块里的像素也是倒着出来。
def decode_block(state):
    state, z = pop(state, prior)
    block = []
    for _ in range(4):
        state, x = pop(state, likelihood[z])
        block.insert(0, x)
    return push(state, block_posterior(block), z), block      # give the bits back ¦ 归还比特

decoded = [["?"] * 4 for _ in range(4)]
for r, c in reversed(corners):
    state, block = decode_block(state)
    decoded[r][c], decoded[r][c + 1], decoded[r + 1][c], decoded[r + 1][c + 1] = block
    show.grid([[v if v == "?" else 85 * v for v in row] for row in decoded], title=f"{math.log2(state):.2f} bits left on the stack ¦ 栈上还剩 {math.log2(state):.2f} 比特")
print("identical: ¦ 完全一致：", decoded == image, " stack back to where it was: ¦  栈回到原样：", state == start)

# %% What did the image cost? ¦ 这张图花了多少？
# > The refund is largest where the style is unclear. Where it is obvious, there is almost nothing to give back. The borrowed bits must already be on the stack, so BB-ANS pays off when many images are coded in a row. ¦ 风格越不明确，返还越多；风格很明显时，几乎没有什么可还。借走的比特必须事先就在栈上，所以 BB-ANS 适合连续编码很多图像。
blocks = [get_block(r, c) for r, c in corners]
no_refund = sum(-math.log2(max(fit(b, 0), fit(b, 1))) for b in blocks)
limit = sum(-math.log2(fit(b, 0) + fit(b, 1)) for b in blocks)
show.bars([2 * 16, no_refund, math.log2(encoded / start), limit], labels=["raw ¦ 原始", "no refund ¦ 不返还", "bits-back", "−log₂ p(image) ¦ −log₂ p(图)"], title="Bits for the 16 pixels ¦ 16 个像素的比特数")
