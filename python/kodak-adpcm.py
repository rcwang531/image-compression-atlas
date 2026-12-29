# %% A row of 11-bit samples ¦ 一行 11 比特的样本
# > A simulated scan line: smooth fields, then a bright, busy town. Kodak's real algorithm is proprietary; this is textbook adaptive DPCM. ¦ 模拟的一行扫描：先是平滑的农田，然后是明亮杂乱的城镇。Kodak 的真实算法不公开，这里是教科书式的自适应 DPCM。
import numpy as np
import show

rng = np.random.default_rng(3)
N = 512
smooth = 420 + 60 * np.sin(np.arange(N) / 40) + rng.normal(0, 2, N)
town = np.repeat(rng.normal(0, 110, N // 16), 16) + rng.normal(0, 12, N)
line = np.clip(np.round(smooth + np.where((np.arange(N) > 250) & (np.arange(N) < 380), 300 + town, 0)), 0, 2047)
show.line(range(N), {"brightness ¦ 亮度": line}, title="One scan line, 0 to 2047 ¦ 一行扫描，0 到 2047")

# %% Predict, quantize the miss, repeat ¦ 预测、量化误差、重复
# > Each miss gets one of 6 levels, about 2.6 bits. The encoder predicts from the rebuilt value, which is all the decoder has. ¦ 每个误差只能取 6 个等级之一，约 2.6 比特。编码器用重建值来预测，因为解码器手里只有它。
LEVELS = np.array([-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
def dpcm(samples, adapt, step=8.0):
    previous, rebuilt, steps = 1024.0, [], []
    for x in samples:
        choice = int(np.argmin(abs(x - previous - LEVELS * step)))      # this is sent ¦ 发送的就是它
        previous = min(max(previous + LEVELS[choice] * step, 0), 2047)
        rebuilt.append(previous)
        steps.append(step)
        if adapt:                                                        # big miss: coarser; small miss: finer ¦ 误差大就变粗，误差小就变细
            step = min(max(step * [2.2, 1.0, 0.7, 0.7, 1.0, 2.2][choice], 2.0), 400.0)
    return np.array(rebuilt), np.array(steps)

fixed, _ = dpcm(line, adapt=False)
adaptive, steps = dpcm(line, adapt=True)
show.line(range(230, 400), {"original ¦ 原始": line[230:400], "fixed step ¦ 固定步长": fixed[230:400], "adaptive step ¦ 自适应步长": adaptive[230:400]}, title="At the edge of town ¦ 在城镇边缘")

# %% The step follows the scene ¦ 步长跟着景物变
# > The decoder sees the same choices, so it computes the same steps. Nothing extra is sent. ¦ 解码器看到同样的选择，就能算出同样的步长，不用另外发送。
show.line(range(N), {"step ¦ 步长": steps}, title="Adaptive step ¦ 自适应步长")

# %% Same bits, smaller errors ¦ 比特一样，误差更小
# > Both use the same six levels, so the comparison is fair. The first 40 samples, where both start from a wrong guess, are left out. ¦ 两种都用同样的六个等级，所以比较是公平的。开头 40 个样本都从错误的猜测起步，不计入。
rmse = lambda y, where: float(np.sqrt(((y - line)[where] ** 2).mean()))
field, busy = np.r_[40:250, 390:N], np.r_[251:380]
show.table(["", "bits per sample ¦ 每样本比特", "error in fields ¦ 农田误差", "error in town ¦ 城镇误差"],
           [["raw ¦ 原始", 11, 0, 0],
            ["fixed step ¦ 固定步长", float(np.log2(6)), rmse(fixed, field), rmse(fixed, busy)],
            ["adaptive step ¦ 自适应步长", float(np.log2(6)), rmse(adaptive, field), rmse(adaptive, busy)]])
