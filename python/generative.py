# %% Many pictures fit one small file ¦ 一份小文件，对应许多张图
# > The file stores the average of each 8×8 block. All three pictures below have exactly the same averages. ¦ 文件只存每个 8×8 小块的平均值。下面三张图的平均值完全相同。
import numpy as np
import show

rng = np.random.default_rng(4)
base = 90 + 15 * np.arange(4)[:, None] + 12 * np.arange(4)       # one average per block ¦ 每块一个平均值
big = lambda a: a.repeat(8, axis=0).repeat(8, axis=1)
averages = lambda image: image.reshape(4, 8, 4, 8).mean(axis=(1, 3))

def possible_picture():
    texture = rng.normal(0, 25, (32, 32))
    return big(base) + texture - big(averages(texture))          # keep the averages exact ¦ 让平均值保持不变

original, other_1, other_2 = (possible_picture() for _ in range(3))
show.images([("original ¦ 原图", original), ("also fits ¦ 也符合", other_1), ("also fits ¦ 也符合", other_2)])
print("same file ¦ 文件相同", np.allclose(averages(original), averages(other_1)))

# %% The safest answer is their average ¦ 最稳妥的答案是它们的平均
# > Average more and more of the possible pictures. The error falls, and the texture disappears. ¦ 把越来越多张可能的图平均起来：误差变小，纹理也消失了。
def error(image):
    return np.mean((image - original) ** 2)

counts = [1, 2, 5, 20, 100]
mixtures = [np.mean([possible_picture() for _ in range(n)], axis=0) for n in counts]
show.table(["pictures averaged ¦ 平均了几张", "MSE"], [[n, error(m)] for n, m in zip(counts, mixtures)])
show.images([("1 picture ¦ 1 张", mixtures[0]), ("5 averaged ¦ 5 张平均", mixtures[2]), ("100 averaged ¦ 100 张平均", mixtures[4])])

# %% Two goals, one dial ¦ 两个目标，一个旋钮
# > Move from the average (0) to one drawn picture (1). Detail reaches the real level only when the error has about doubled. ¦ 从平均图（0）调到画出的一张图（1）。细节达到真实水平时，误差也大约翻了一倍。
def detail(image):
    return abs(np.diff(image, axis=1)).mean()

safe, drawn = big(base), possible_picture()
dial = [0, 0.25, 0.5, 0.75, 1]
show.table(["dial ¦ 旋钮", "MSE", "detail ÷ real detail ¦ 细节 ÷ 真实细节"], [[d, error(safe + d * (drawn - safe)), detail(safe + d * (drawn - safe)) / detail(original)] for d in dial])

# %% When detail carries meaning ¦ 细节有含义的时候
# > These two digits use the same number of dark dots, so their averages match. A decoder that draws must pick one, and nothing in the file says which. ¦ 这两个数字用的黑点一样多，平均值也就一样。会画图的解码器必须选一个，而文件里没有任何提示。
digit = lambda rows: np.array([[30 if c == "#" else 235 for c in r] for r in rows])
two = digit([" #### ", "     #", "     #", " #### ", "#     ", "#     ", " #### "])
five = digit([" #### ", "#     ", "#     ", " #### ", "     #", "     #", " #### "])
print("averages ¦ 平均值", two.mean().round(2), five.mean().round(2))
show.images([("written: 2 ¦ 写的是 2", two), ("safest: a blur ¦ 最稳妥：模糊", (two + five) / 2), ("drawn: 5 ¦ 画成了 5", five)])
print("MSE of the blur ¦ 模糊图的误差", np.mean(((two + five) / 2 - two) ** 2).round(0))
print("MSE of the wrong digit ¦ 画错数字的误差", np.mean((five - two) ** 2.0).round(0))
