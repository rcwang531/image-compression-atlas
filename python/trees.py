# %% One symbol, one clue ¦ 一个符号，一条线索
# > X is the residual we must send. C is something the decoder already knows, such as "the neighborhood is flat". ¦ X 是要传的残差；C 是解码器已经知道的事，例如“周围是平坦的”。
import math
from collections import Counter
import show

def entropy(values):
    n = len(values)
    return sum(c / n * -math.log2(c / n) for c in Counter(values).values())

X = [0, 0, 0, 1, 0, 0, 5, -4, 3, -6, 5, 0]
C = ["flat"] * 6 + ["busy"] * 6
print("H(X) =", round(entropy(X), 3))

# %% The equation: H(X) = I(X;C) + H(X|C) ¦ 等式：H(X) = I(X;C) + H(X|C)
# > Split the data by the clue and average the entropy of the groups. What disappears is the information the clue gave. ¦ 按线索把数据分组，再对各组的熵取平均。消失的那部分就是线索提供的信息。
def conditional_entropy(X, C):
    total = 0
    for clue in set(C):
        group = [x for x, c in zip(X, C) if c == clue]
        total += len(group) / len(X) * entropy(group)
    return total

rest = conditional_entropy(X, C)
show.bars([entropy(X), entropy(X) - rest, rest], labels=["H(X)", "I(X;C)", "H(X|C)"], title="Bits per symbol ¦ 每符号比特数", mark=[1])

# %% A decision tree picks the best question ¦ 决策树挑选最好的问题
# > Information gain is exactly I(X;C). Try every threshold on the measured activity and keep the one that saves most bits. ¦ 信息增益就是 I(X;C)。对“活跃度”试遍所有阈值，留下省比特最多的那个。
photo = show.photo(64)
residual, activity = [], []
for i in range(1, 64):
    for j in range(2, 64):
        residual.append(photo[i][j] - photo[i][j-1])
        activity.append(abs(photo[i][j-1] - photo[i][j-2]) + abs(photo[i-1][j] - photo[i-1][j-1]))

def gain(threshold):
    answers = [a > threshold for a in activity]
    return entropy(residual) - conditional_entropy(residual, answers)

thresholds = range(0, 41, 2)
gains = [gain(t) for t in thresholds]
best = thresholds[gains.index(max(gains))]
show.line(thresholds, {"gain ¦ 增益": gains}, title="Bits saved by asking 'activity > t?' ¦ 问“活跃度 > t？”能省的比特", xlabel="t")
print("best question: activity > ¦ 最好的问题：活跃度 >", best)

# %% An autoencoder makes its own clue ¦ 自编码器自己造线索
# > Here the clue is a code we compute from X and must pay for. Finer codes cost more and leave less to send; the total never drops below H(X). ¦ 这里的线索是从 X 算出来的编码，必须付费。编码越细越贵，剩下要传的越少；总和不会低于 H(X)。
rows = []
for step in [1000, 32, 8, 2, 1]:
    code = [round(r / step) for r in residual]
    rows.append([step, entropy(code), conditional_entropy(residual, code), entropy(code) + conditional_entropy(residual, code)])
show.table(["code step ¦ 编码步长", "H(code) ¦ H(编码)", "H(X|code) ¦ H(X|编码)", "total ¦ 合计"], rows)
print("H(X) =", round(entropy(residual), 2))
