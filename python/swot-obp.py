# %% Two antennas, two noisy signals ¦ 两副天线，两路噪声
# > Simulated echoes. Both antennas see the same random surface, but the second one with a phase shift set by the water height. ¦ 模拟的回波。两副天线看到同一片随机的水面，但第二副多了一个由水面高度决定的相位差。
import numpy as np
import show

rng = np.random.default_rng(5)
PLACES, LOOKS = 24, 1000                                   # 24 patches of sea, 1000 samples in each ¦ 24 片海面，每片 1000 个样本
true_phase = 0.6 * np.sin(np.linspace(0, 2 * np.pi, PLACES))
noise = lambda: (rng.normal(size=(PLACES, LOOKS)) + 1j * rng.normal(size=(PLACES, LOOKS))) / np.sqrt(2)
surface = noise()
first = surface + 0.5 * noise()
second = surface * np.exp(-1j * true_phase[:, None]) + 0.5 * noise()
show.line(range(60), {"antenna 1 ¦ 天线 1": first[0, :60].real, "antenna 2 ¦ 天线 2": second[0, :60].real}, title="60 raw samples ¦ 60 个原始样本")

# %% Wrong order: average the echoes first ¦ 错误的顺序：先平均回波
# > The phases are random, so the samples cancel. Almost nothing is left, and the height is lost. ¦ 相位是随机的，样本互相抵消，几乎什么都不剩，高度信息也丢了。
print("typical size of one sample: ¦ 单个样本的典型大小：", round(float(abs(first).mean()), 2))
print("size after averaging 1000: ¦ 平均 1000 个之后：", round(float(abs(first.mean(axis=1)).mean()), 3))

# %% Right order: multiply, then average ¦ 正确的顺序：先相乘，再平均
# > Multiplying by the conjugate cancels the random phase they share. What remains is the difference, and averaging cleans it up. ¦ 乘以共轭后，两路共有的随机相位抵消，剩下的是相位差，平均让它变干净。
interferogram = first * second.conj()
measured = np.angle(interferogram.mean(axis=1))
show.line(range(PLACES), {"true ¦ 真实": true_phase, "one sample ¦ 只用 1 个样本": np.angle(interferogram[:, 0]), "1000 averaged ¦ 平均 1000 个": measured}, title="Phase difference along the track ¦ 沿轨道的相位差")

# %% More averaging, less noise ¦ 平均得越多，噪声越小
# > Four times as many samples halves the error, at the price of a coarser picture. ¦ 样本多四倍，误差减半，代价是图更粗。
rows = []
for looks in (1, 4, 16, 64, 256, 1000):
    error = np.angle(np.exp(1j * (np.angle(interferogram[:, :looks].mean(axis=1)) - true_phase)))
    rows.append([looks, float(np.sqrt((error**2).mean()))])
show.table(["samples averaged ¦ 平均的样本数", "phase error, radians ¦ 相位误差（弧度）"], rows)

# %% Count what is sent ¦ 数一数要发多少
# > In this toy, each patch sends one complex average and two powers instead of every sample. Real savings depend on the radar. ¦ 在这个小例子里，每片海面只发一个复数平均值和两个功率，不发每个样本。真实的节省取决于雷达。
raw = PLACES * LOOKS * 2 * 2                               # two antennas, real and imaginary ¦ 两副天线，实部和虚部
sent = PLACES * 4
show.table(["", "numbers ¦ 数的个数"], [["raw echoes ¦ 原始回波", raw], ["averaged on board ¦ 星上平均后", sent], ["ratio ¦ 比值", raw // sent]])
