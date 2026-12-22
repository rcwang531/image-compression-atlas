# %% Radar echoes look like noise ¦ 雷达回波看起来像噪声
# > Neighboring samples do not predict each other, but the strength changes slowly along the track. The samples are simulated. ¦ 相邻样本不能互相预测，但强度沿轨道缓慢变化。这里的样本是模拟的。
import numpy as np
import show

rng = np.random.default_rng(1)
strengths = np.array([5, 8, 30, 60, 25, 10, 4, 3])          # one per block ¦ 每块一个
echo = np.concatenate([rng.normal(0, s, 128) for s in strengths])
show.line(range(0, len(echo), 4), {"echo ¦ 回波": echo[::4]}, title="Echo samples ¦ 回波样本", xlabel="sample ¦ 样本")

# %% Measure the strength of each block ¦ 测量每块的强度
# > Dividing by the strength turns every block into the same standard bell curve. ¦ 除以强度之后，每块都变成同样的标准钟形曲线。
blocks = echo.reshape(-1, 128)
measured = blocks.std(axis=1).round()
show.bars(measured, title="Strength sent with each block ¦ 随每块发送的强度")
standard = blocks / measured[:, None]

# %% Two bits per sample ¦ 每个样本两比特
# > Four levels at ±0.45 and ±1.51 are the best four for a bell curve. One bit is the sign, one says small or large. ¦ 对钟形曲线来说，最好的四个级别是 ±0.45 和 ±1.51。一比特表示正负，一比特表示大小。
is_large = abs(standard) > 0.98
codes = 2 * (standard < 0) + is_large
levels = np.where(is_large, 1.51, 0.4528) * np.where(standard < 0, -1, 1)
print("first codes: ¦ 前几个编码：", codes[2, :12])
print("their levels: ¦ 对应的级别：", levels[2, :12].round(2))

# %% On the ground: scale back ¦ 在地面：缩放回来
# > Compare with a plain 2-bit quantizer that uses one strength for everything. The score is signal power over error power, in dB. ¦ 和全程只用一个强度的普通 2 比特量化器相比。分数是信号功率与误差功率之比，单位 dB。
adaptive = levels * measured[:, None]
one = echo.std()
fixed = np.where(abs(blocks / one) > 0.98, 1.51, 0.4528) * np.sign(blocks) * one

def quality(decoded):
    return 10 * np.log10((blocks**2).mean(axis=1) / ((blocks - decoded)**2).mean(axis=1))

show.table(["block ¦ 块", *range(8)], [["true strength ¦ 真实强度", *strengths], ["one strength, dB ¦ 单一强度 dB", *quality(fixed).round(1)], ["BAQ, dB", *quality(adaptive).round(1)]])
print("bits per sample: ¦ 每样本比特数：", 2 + 8 / 128)
