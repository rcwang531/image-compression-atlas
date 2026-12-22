# %% The MED predictor ¦ MED 预测器
# > Three neighbors, three cases. No multiplication anywhere. ¦ 三个邻居，三种情况，完全不用乘法。
from collections import defaultdict
import show

def med(W, N, NW):
    if NW >= max(W, N): return min(W, N)
    if NW <= min(W, N): return max(W, N)
    return W + N - NW

show.table(["W", "N", "NW", "MED", "case ¦ 情况"],
           [[100, 104, 102, med(100, 104, 102), "smooth plane ¦ 平滑平面"],
            [50, 200, 50, med(50, 200, 50), "vertical edge: take N ¦ 竖直边缘：取 N"],
            [200, 50, 50, med(200, 50, 50), "horizontal edge: take W ¦ 水平边缘：取 W"]])

# %% Contexts from three differences ¦ 用三个差值确定上下文
# > Each difference is put in one of 9 classes, −4 to 4. A pattern and its mirror image share statistics. ¦ 每个差值归入 9 类之一，−4 到 4。一个模式和它的镜像共用统计。
def level(d):
    size = sum(abs(d) >= t for t in (1, 3, 7, 21))
    return size if d >= 0 else -size

def context(W, N, NW, NE):
    q = (level(NE - N), level(N - NW), level(NW - W))
    return (tuple(-v for v in q), -1) if q < (0, 0, 0) else (q, 1)

print(context(100, 104, 102, 105), context(105, 101, 103, 100), "<- mirrored, same context ¦ <- 互为镜像，同一个上下文")

# %% Golomb-Rice code with a self-tuning k ¦ 会自动调节 k 的 Golomb-Rice 码
# > Each context tracks its average error size A/N. k is the smallest number with N·2^k ≥ A. ¦ 每个上下文记录平均误差大小 A/N。k 取满足 N·2^k ≥ A 的最小值。
photo = show.photo(64)

class Stats:
    def __init__(self):
        self.A, self.B, self.N = 4, 0, 1      # sum of sizes, sum of errors, count ¦ 大小之和、误差之和、次数

    def k(self):
        k = 0
        while self.N << k < self.A: k += 1
        return k

stats = defaultdict(Stats)
total_bits, k_map = 0, []
for i in range(64):
    k_map.append([])
    for j in range(64):
        N = photo[i-1][j] if i else 0
        W = photo[i][j-1] if j else N
        NW = photo[i-1][j-1] if i and j else N
        NE = photo[i-1][j+1] if i and j < 63 else N
        key, sign = context(W, N, NW, NE)
        s = stats[key]
        guess = med(W, N, NW) + sign * round(s.B / s.N)        # correct the usual bias ¦ 修正惯常的偏差
        error = sign * (photo[i][j] - guess)
        k = s.k()
        m = 2 * error if error >= 0 else -2 * error - 1        # fold the sign ¦ 折叠正负号
        total_bits += (m >> k) + 1 + k                         # length of the Golomb-Rice code ¦ Golomb-Rice 码的长度
        s.A += abs(error); s.N += 1
        s.B += sign * (photo[i][j] - med(W, N, NW))
        k_map[-1].append(k)
show.images([("photo ¦ 照片", photo), ("k chosen: bright = busy ¦ 选用的 k：越亮越复杂", [[50 * k for k in row] for row in k_map])])

# %% The result ¦ 结果
# > These are real code lengths, not entropies. The real standard also has a run mode, which writes long flat stretches as one number. ¦ 这是真实的码长，不是熵。真正的标准还有游程模式，把很长的平坦段写成一个数。
print("contexts used: ¦ 用到的上下文数：", len(stats))
show.bars([8, total_bits / 4096], labels=["raw ¦ 原始", "JPEG-LS idea ¦ JPEG-LS 思路"], title="Bits per pixel ¦ 每像素比特数")
