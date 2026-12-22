# %% Numbers with a huge range ¦ 动态范围极大的数
# > Radar echoes from a city and from a calm lake differ a thousandfold. The samples are simulated. ¦ 城市和平静湖面的雷达回波强度可以相差上千倍。这里的样本是模拟的。
import math
import numpy as np
import show

rng = np.random.default_rng(4)
blocks = [np.round(rng.normal(0, s, 8)).astype(int) for s in (3, 40, 9000, 300)]
show.table(["block ¦ 块", *[f"#{i}" for i in range(8)]], [[name, *b] for name, b in zip(["lake ¦ 湖面", "field ¦ 田野", "city ¦ 城市", "forest ¦ 森林"], blocks)])

# %% One shared exponent per block ¦ 每块共用一个指数
# > Like scientific notation: pick the power of two that makes the largest sample fit in a few mantissa bits. ¦ 就像科学记数法：选一个 2 的幂，让最大的样本正好装进几个尾数比特里。
MANTISSA_BITS = 4                                       # including the sign ¦ 含符号位
top = 2 ** (MANTISSA_BITS - 1) - 1                      # mantissas run from -7 to 7 ¦ 尾数范围 -7 到 7

def encode(block):
    exponent = 0
    while np.round(abs(block).max() / 2**exponent) > top:
        exponent += 1
    return exponent, np.round(block / 2**exponent).astype(int)

coded = [encode(b) for b in blocks]
show.table(["exponent ¦ 指数", *[f"m{i}" for i in range(8)]], [[e, *m] for e, m in coded])

# %% Decode: mantissa × 2^exponent ¦ 解码：尾数 × 2^指数
# > The error grows with the block's strength, so every block keeps about the same relative accuracy. ¦ 误差随块的强度变大，所以各块的相对精度差不多。
rows = []
for block, (e, m) in zip(blocks, coded):
    decoded = m * 2**e
    rows.append([abs(block).max(), 2**e, abs(decoded - block).max(), f"{abs(decoded - block).max() / abs(block).max():.0%}"])
show.table(["largest sample ¦ 最大样本", "step ¦ 步长", "largest error ¦ 最大误差", "relative ¦ 相对误差"], rows)

# %% Count the bits ¦ 数一数比特
# > A plain integer must be wide enough for the strongest block. Here each block sends one 4-bit exponent. ¦ 普通整数必须宽到能装下最强的块。这里每块只多发一个 4 比特的指数。
plain = 1 + math.ceil(math.log2(max(abs(b).max() for b in blocks) + 1))
show.bars([plain, MANTISSA_BITS + 4 / 8], labels=["plain integer ¦ 普通整数", "block floating point ¦ 块浮点"], title="Bits per sample ¦ 每样本比特数")

# %% More mantissa bits, less error ¦ 尾数越多，误差越小
# > Measured on a longer simulated echo. Each extra bit buys roughly 6 dB. ¦ 在一段更长的模拟回波上测量。每多 1 比特大约多 6 dB。
long_echo = np.round(rng.normal(0, 3000, (500, 8))).astype(int)
rows = []
for MANTISSA_BITS in (3, 4, 5, 6, 8):
    top = 2 ** (MANTISSA_BITS - 1) - 1
    decoded = np.array([m * 2.0**e for e, m in map(encode, long_echo)])
    rows.append([MANTISSA_BITS, MANTISSA_BITS + 0.5, 10 * math.log10((long_echo**2).mean() / ((decoded - long_echo) ** 2).mean())])
show.table(["mantissa bits ¦ 尾数比特", "bits per sample ¦ 比特/样本", "signal over error, dB ¦ 信号与误差之比（dB）"], rows)
