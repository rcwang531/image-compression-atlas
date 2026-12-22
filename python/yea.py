# %% Stage 1: a rough base from a wavelet ¦ 第一级：用小波做粗略底图
# > Coarser rounding of the wavelet coefficients gives a cheaper, rougher base. The real codec refines the base with SPIHT bit by bit. ¦ 小波系数取整越粗，底图越便宜也越粗糙。真正的编码器用 SPIHT 一点点细化底图。
import numpy as np
import show

H = np.array([[1, 1], [1, -1]]) / np.sqrt(2)

def wavelet(x, inverse=False):
    x = x.astype(float)
    for n in (16, 32, 64) if inverse else (64, 32, 16):
        T = np.concatenate([np.kron(np.eye(n // 2), H[0]), np.kron(np.eye(n // 2), H[1])])     # averages, then differences ¦ 先平均后差
        x[:n, :n] = T.T @ x[:n, :n] @ T if inverse else T @ x[:n, :n] @ T.T
    return x

def entropy_bits(values):
    _, counts = np.unique(values, return_counts=True)
    return -(counts * np.log2(counts / counts.sum())).sum()

photo = np.array(show.photo(64))
coefficients = wavelet(photo)

def make_base(step):
    q = np.round(coefficients / step)
    return np.round(wavelet(q * step, inverse=True)).astype(int), entropy_bits(q)

bases = {step: make_base(step) for step in (64, 32, 16, 8, 4, 2)}
show.images([(f"base, step {s} ¦ 底图，步长 {s}", bases[s][0]) for s in (64, 16, 4)])

# %% Stage 2: the residual, rounded with a guarantee ¦ 第二级：带保证地量化残差
# > Step 2δ+1 keeps every pixel within δ, no matter how rough the base is. ¦ 步长 2δ+1 保证每个像素误差不超过 δ，无论底图多粗糙。
delta = 2

def quantize(e):
    return np.sign(e) * ((abs(e) + delta) // (2 * delta + 1))

base, _ = bases[16]
q = quantize(photo - base)
decoded = base + q * (2 * delta + 1)
show.images([("residual ¦ 残差", photo - base), ("quantized ¦ 量化后", q)], signed=True)
print("largest error, base only: ¦ 只有底图时的最大误差：", abs(photo - base).max(), "  with residual: ¦   加上残差：", abs(photo - decoded).max())

# %% Where to stop refining the base? ¦ 底图细化到哪里为止？
# > Too rough a base leaves an expensive residual; too fine a base pays for noise. The best total is in between. ¦ 底图太粗，残差就贵；底图太细，就在为噪声付费。总量最小的点在中间。
rows = []
for step, (base, base_bits) in bases.items():
    residual_bits = entropy_bits(quantize(photo - base))
    rows.append([step, base_bits / 4096, residual_bits / 4096, (base_bits + residual_bits) / 4096])
show.table(["base step ¦ 底图步长", "base ¦ 底图", "residual ¦ 残差", "total ¦ 合计"], rows, title="Bits per pixel ¦ 每像素比特数")
totals = [r[3] for r in rows]
show.bars(totals, labels=[r[0] for r in rows], title="Total bits per pixel, by base step ¦ 各底图步长的总比特/像素", mark=[totals.index(min(totals))])
