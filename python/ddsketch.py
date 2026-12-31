# %% Boxes that grow with the value ¦ 越大的数，箱子越宽
# > With α = 2%, each box is about 4% wider than the last. Every number in a box is within 2% of one shared answer. ¦ 取 α = 2%，每个箱子比前一个宽约 4%。箱里的每个数，与同一个代表值相差都不超过 2%。
import math
from collections import Counter
import numpy as np
import show

alpha = 0.02
gamma = (1 + alpha) / (1 - alpha)
box = lambda x: math.ceil(math.log(x, gamma))
center = lambda i: 2 * gamma ** i / (gamma + 1)
show.table(["value ¦ 值", "box ¦ 箱号", "answer ¦ 代表值", "error ¦ 误差"],
           [[x, box(x), round(center(box(x)), 1), f"{center(box(x)) / x - 1:+.1%}"] for x in (100, 104, 1000, 1040, 9000)])

# %% Count the delays at two servers ¦ 给两台服务器的延迟计数
# > 25 response times from each server, kept as counts. ¦ 每台服务器 25 次响应时间，各存成计数。
rng = np.random.default_rng(7)
first = rng.normal(1200, 150, 25)
second = rng.normal(3000, 300, 25)
second[:3] = 9000                                            # three very slow answers ¦ 三次特别慢的响应
a, b = Counter(map(box, first)), Counter(map(box, second))
print("server A ¦ 服务器 A", dict(sorted(a.items())))
print("server B ¦ 服务器 B", dict(sorted(b.items())))

# %% Merge by adding, then read off the median ¦ 相加合并，再读出中位数
# > The boxes are the same everywhere, so counts add up exactly. ¦ 大家的箱子都一样，所以计数可以精确相加。
def quantile(counts, q):
    rank, seen = q * (sum(counts.values()) - 1), 0
    for i in sorted(counts):
        seen += counts[i]
        if seen > rank:
            return center(i)

rows = []
for name, counts, values in [("server A ¦ 服务器 A", a, first), ("server B ¦ 服务器 B", b, second), ("both ¦ 合并", a + b, np.concatenate([first, second]))]:
    true = np.sort(values)[(len(values) - 1) // 2]
    answer = quantile(counts, 0.5)
    assert abs(answer / true - 1) <= alpha + 1e-9
    rows.append([name, true, answer, f"{answer / true - 1:+.1%}"])
show.table(["data ¦ 数据", "true median ¦ 真实中位数", "answer ¦ 答案", "error ¦ 误差"], rows)
