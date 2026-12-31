# %% A picture made of a few patterns ¦ 用几种图样拼成一张图
# > Cut the picture into 4×4 blocks. The file holds 8 patterns and, for each block, the number of its pattern. ¦ 把图切成 4×4 的小块。文件里只有 8 种图样，以及每块用第几种。
import numpy as np
import show

photo = np.array(show.photo(32), float)
blocks = photo.reshape(8, 4, 8, 4).swapaxes(1, 2).reshape(64, 16)
K = 8
FILE_BITS = K * 16 * 8 + 64 * 3                              # patterns + 3 bits per block ¦ 图样 + 每块 3 比特

def decode(patterns, choice):
    return patterns[choice].reshape(8, 8, 4, 4).swapaxes(1, 2).reshape(32, 32)     # just copying ¦ 只是照抄

show.images([("original ¦ 原图", photo)])
print("file ¦ 文件", FILE_BITS, "bits, raw ¦ 比特，原始", 32 * 32 * 8)

# %% Direction 1: the encoder keeps searching ¦ 方向一：编码端反复搜索
# > Start from random blocks. Each round gives every block its best pattern, then improves each pattern. The file never grows. ¦ 从随机挑的小块开始。每一轮先给每块选最合适的图样，再改进图样。文件始终一样大。
def encode(rounds, seed=1):
    patterns = blocks[np.random.default_rng(seed).choice(64, K, replace=False)]
    for r in range(rounds + 1):
        choice = ((blocks[:, None] - patterns) ** 2).sum(axis=2).argmin(axis=1)
        if r < rounds:
            patterns = np.array([blocks[choice == k].mean(axis=0) if (choice == k).any() else patterns[k] for k in range(K)])
    return np.round(patterns), choice

efforts = [0, 1, 2, 4, 8]
results = [decode(*encode(r)) for r in efforts]
errors = [np.mean((out - photo) ** 2) for out in results]
show.line(efforts, {"MSE": errors}, title="Same file size, more encoder effort ¦ 文件一样大，编码端更努力", xlabel="rounds ¦ 轮数")
show.images([("0 rounds ¦ 0 轮", results[0]), ("8 rounds ¦ 8 轮", results[-1])])

# %% Who pays, and how often ¦ 谁来付，付几次
# > Count multiplications. Encoding happens once, decoding at every view. ¦ 数一数乘法的次数。编码只做一次，解码每次观看都要做。
encode_work = (8 + 1) * 64 * K * 16                          # every block against every pattern ¦ 每块都和每种图样比一遍
decode_work = 0                                              # copying needs no multiplication ¦ 照抄不需要乘法
rows = [[views, encode_work / views, decode_work] for views in [1, 100, 10000]]
show.table(["views ¦ 观看次数", "encoding per view ¦ 每次摊到的编码", "decoding per view ¦ 每次的解码"], rows)

# %% Direction 2: a weak sender, a strong receiver ¦ 方向二：发送端弱，接收端强
# > The sender only rounds. The receiver smooths, but may move each pixel by at most Δ, so the error stays within 2Δ. A paper from 2019 does this with a network instead of smoothing. ¦ 发送端只做取整。接收端来平滑，但每个像素最多只能改 Δ，所以误差不超过 2Δ。2019 年的一篇论文用的是网络，而不是平滑。
DELTA = 8
smooth_scene = 60 + 110 * np.linspace(0, 1, 32)[:, None] + 20 * np.sin(np.arange(32) / 6)
scene = np.round(smooth_scene)
rounded = np.round(scene / (2 * DELTA + 1)) * (2 * DELTA + 1)    # all the sender does ¦ 发送端只做这一步

def repair(image, times=6):
    out = image.copy()
    for _ in range(times):
        p = np.pad(out, 1, mode="edge")
        out = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 4 * out) / 8
        out = np.clip(out, image - DELTA, image + DELTA)     # never move further than Δ ¦ 最多改 Δ
    return out

repaired = repair(rounded)
show.images([("original ¦ 原图", scene), ("rounded ¦ 取整后", rounded), ("repaired ¦ 修正后", repaired)])
show.table(["", "MSE", "largest error ¦ 最大误差"], [["rounded ¦ 取整后", np.mean((rounded - scene) ** 2), abs(rounded - scene).max()], ["repaired ¦ 修正后", np.mean((repaired - scene) ** 2), abs(repaired - scene).max()]])
print("guaranteed limit ¦ 保证的上限", 2 * DELTA)
