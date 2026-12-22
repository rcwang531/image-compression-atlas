# %% Echo blocks above a noise floor ¦ 高于噪声底的回波块
# > Every block contains the same receiver noise (strength 4). Only the part above it carries information. The echoes are simulated. ¦ 每块都含有同样的接收机噪声（强度 4）。只有高出它的部分才有信息。回波是模拟的。
import numpy as np
import show

rng = np.random.default_rng(2)
noise = 4
strengths = [4, 5, 9, 20, 50, 100, 30, 6]
blocks = [rng.normal(0, s, 128) for s in strengths]
snr = [max(0, s * s / noise**2 - 1) for s in strengths]
show.bars(strengths, title="Strength of each block (noise = 4) ¦ 各块强度（噪声 = 4）")

# %% Pick a quantizer from the signal-to-noise ratio ¦ 按信噪比挑量化器
# > Five quantizers, coarse to fine. A faint block gets the coarse one: finer steps would only describe noise. The thresholds here are illustrative. ¦ 五个量化器，从粗到细。微弱的块用粗的：步长再细也只是在描述噪声。这里的阈值仅作示意。
steps = [1.2, 0.8, 0.6, 0.45, 0.35]                 # in units of the block's strength ¦ 以块的强度为单位
thresholds = [1, 5, 20, 100]
choice = [sum(s > t for t in thresholds) for s in snr]
show.table(["block ¦ 块", "SNR ¦ 信噪比", "quantizer ¦ 量化器"], [[i, snr[i], choice[i]] for i in range(8)])

# %% Quantize, then use short codes for common levels ¦ 量化，再给常见级别用短码
# > The sign costs 1 bit. The magnitude is entropy-coded; here we count its ideal size. ¦ 符号花 1 比特。幅度用熵编码，这里计算它的理想大小。
def code_block(x, step):
    strength = x.std()
    size = np.floor(abs(x) / (strength * step)).astype(int)
    size = np.minimum(size, 15)
    decoded = np.sign(x) * (size + 0.5) * step * strength
    _, n = np.unique(size, return_counts=True)
    bits = 1 + -(n / 128 * np.log2(n / 128)).sum()
    return decoded, bits

results = [code_block(x, steps[c]) for x, c in zip(blocks, choice)]
bits = [r[1] for r in results]
show.bars(bits, title="Bits per sample, block by block ¦ 逐块的每样本比特数")

# %% Is the added error small next to the noise that was already there? ¦ 新增误差与原有噪声相比小吗？
# > Fixed rate treats all blocks alike. The dynamic choice spends bits where the signal stands out. ¦ 固定码率对所有块一视同仁；动态选择把比特花在信号突出的地方。
fixed = [code_block(x, steps[2]) for x in blocks]
error = lambda rs: [np.sqrt(np.mean((x - r[0]) ** 2)) for x, r in zip(blocks, rs)]
show.table(["", *range(8), "mean bits ¦ 平均比特"], [["error, fixed ¦ 误差，固定", *error(fixed), np.mean([r[1] for r in fixed])],
                                             ["error, dynamic ¦ 误差，动态", *error(results), np.mean(bits)]])
