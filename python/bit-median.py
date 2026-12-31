# %% Five numbers, written in bits ¦ 五个数，写成二进制
# > Five readings. The median is the 3rd smallest. ¦ 五个读数。中位数是第 3 小的那个。
import numpy as np
import show

values = np.array([1, 5, 2, 9, 6])
BITS = 4
show.table(["reading ¦ 读数", "value ¦ 值", "bits ¦ 二进制"], [[i + 1, int(v), format(v, "04b")] for i, v in enumerate(values)])

# %% Decide the median one bit at a time ¦ 一位一位确定中位数
# > Count the zeros among the candidates. If the k-th smallest is among them, the bit is 0; otherwise it is 1. Then drop every candidate that disagrees. ¦ 数一数候选里有几个 0。第 k 小的数在这些 0 里，这一位就是 0，否则是 1。然后丢掉与它不同的候选。
def bit_median(values, k):
    active = np.ones(len(values), bool)
    result, rows = 0, []
    for b in range(BITS - 1, -1, -1):
        bit = values >> b & 1
        zeros = (active & (bit == 0)).sum()
        chosen = 0 if k <= zeros else 1
        k -= zeros * chosen                     # the zeros are all smaller ¦ 这些 0 都更小
        rows.append([BITS - b, " ".join(map(str, values[active])), int(zeros), chosen])
        active &= bit == chosen
        result = result * 2 + chosen
    return result, rows

median, rows = bit_median(values, k=3)
show.table(["bit ¦ 第几位", "candidates ¦ 候选", "zeros ¦ 0 的个数", "chosen ¦ 选定"], rows)
print("median ¦ 中位数", median, " check ¦ 核对", int(np.median(values)))
