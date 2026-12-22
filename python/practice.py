# %% The challenge ¦ 挑战
# > Below is a complete lossless codec. Your job is to make it smaller by editing one function in the next step. ¦ 下面是一个完整的无损编码器。你的任务是只改下一步里的一个函数，让结果更小。
import math
from collections import Counter
import show

photo = show.photo(64)
show.images([("compress this ¦ 压缩这张图", photo)])

# %% Your predictor: edit me ¦ 你的预测器：来改这里
# > W, N, NW and NE are the left, upper, upper-left and upper-right neighbors. The start version only copies W. Ideas: (W + N) / 2, W + N - NW, MED. ¦ W、N、NW、NE 是左、上、左上、右上邻居。初始版本只是照抄 W。可以试试：(W + N) / 2、W + N - NW、MED。
def predict(W, N, NW, NE):
    return W

print("a flat area predicts: ¦ 平坦区的预测：", predict(100, 100, 100, 100))
print("a vertical edge predicts: ¦ 竖直边缘处的预测：", predict(50, 200, 50, 200))

# %% Encode ¦ 编码
# > Residual = pixel − rounded prediction. The entropy of the residuals is your score. ¦ 残差 = 像素 − 取整后的预测。残差的熵就是你的得分。
def neighbors(image, i, j):
    W = image[i][j-1] if j else (image[i-1][j] if i else 128)
    N = image[i-1][j] if i else W
    NW = image[i-1][j-1] if i and j else N
    NE = image[i-1][j+1] if i and j + 1 < 64 else N
    return W, N, NW, NE

residuals = [[photo[i][j] - round(predict(*neighbors(photo, i, j))) for j in range(64)] for i in range(64)]
counts = Counter(r for row in residuals for r in row)
score = sum(c / 4096 * -math.log2(c / 4096) for c in counts.values())
show.images([("residuals ¦ 残差", residuals)], signed=True)

# %% Decode and check ¦ 解码并检查
# > A codec only counts if the image comes back exactly. ¦ 能一模一样地还原，才算数。
decoded = []
for i in range(64):
    decoded.append([0] * 64)
    for j in range(64):
        decoded[i][j] = residuals[i][j] + round(predict(*neighbors(decoded, i, j)))
print("lossless: ¦ 无损：", decoded == photo)

# %% Scoreboard ¦ 记分牌
# > Lower is better. Run again after each change. ¦ 越低越好。每次修改后重新运行。
show.bars([8, 3.18, 3.06, score], labels=["raw ¦ 原始", "copy W ¦ 照抄 W", "MED", "you ¦ 你"], title="Bits per pixel ¦ 每像素比特数", mark=[3])
