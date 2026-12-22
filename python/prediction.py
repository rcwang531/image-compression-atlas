# %% A small image with an edge ¦ 一张带边缘的小图
# > Smooth on the left, brighter on the right. ¦ 左边平滑，右边更亮。
import math
from collections import Counter
import show

image = [[50, 52, 53, 55, 120, 122, 123, 124],
         [51, 52, 54, 56, 121, 123, 124, 125],
         [52, 54, 55, 118, 122, 123, 125, 126],
         [53, 55, 117, 120, 123, 124, 126, 127],
         [54, 115, 118, 121, 123, 125, 126, 128]]
show.grid(image, title="Original ¦ 原图")

# %% Four ways to guess a pixel ¦ 猜一个像素的四种办法
# > W is the left neighbor, N the one above, NW the one above-left. MED (used by JPEG-LS) switches between them at edges. ¦ W 是左边的邻居，N 是上面的，NW 是左上的。MED（JPEG-LS 采用）在边缘处会切换。
def left(W, N, NW): return W
def up(W, N, NW): return N
def plane(W, N, NW): return W + N - NW

def med(W, N, NW):
    if NW >= max(W, N): return min(W, N)
    if NW <= min(W, N): return max(W, N)
    return W + N - NW

def residuals(image, predict):
    out = []
    for i, row in enumerate(image):
        out.append([])
        for j, pixel in enumerate(row):
            W = row[j - 1] if j else (image[i - 1][j] if i else 0)
            N = image[i - 1][j] if i else W
            NW = image[i - 1][j - 1] if i and j else N
            out[-1].append(pixel - predict(W, N, NW))
    return out

show.grid(residuals(image, left), title="Residuals of 'left': the edge stands out ¦ “左邻居”的残差：边缘很显眼", signed=True)
show.grid(residuals(image, med), title="Residuals of MED ¦ MED 的残差", signed=True)

# %% Which guess is best? ¦ 哪种猜法最好？
# > Compare the entropy of the residuals on a larger test image. Lower means a smaller file. ¦ 在一张大一些的测试图上比较残差的熵。越低，文件越小。
def entropy(rows):
    values = [v for row in rows for v in row]
    return sum(c / len(values) * -math.log2(c / len(values)) for c in Counter(values).values())

photo = show.photo(64)
methods = {"pixels ¦ 原像素": photo, "left ¦ 左": residuals(photo, left), "up ¦ 上": residuals(photo, up), "plane ¦ 平面": residuals(photo, plane), "MED": residuals(photo, med)}
show.images([("photo ¦ 照片", photo)])
show.images([("MED residuals ¦ MED 残差", methods["MED"])], signed=True)
show.bars([entropy(m) for m in methods.values()], labels=methods, title="Bits per pixel ¦ 每像素比特数")

# %% Decode: make the same guess, add the miss ¦ 解码：做同样的猜测，加上差值
# > Pixels are rebuilt in order, so W, N and NW are always known already. ¦ 像素按顺序恢复，所以 W、N、NW 总是已知的。
def rebuild(res, predict):
    image = []
    for i, row in enumerate(res):
        image.append([])
        for j, r in enumerate(row):
            W = image[i][j - 1] if j else (image[i - 1][j] if i else 0)
            N = image[i - 1][j] if i else W
            NW = image[i - 1][j - 1] if i and j else N
            image[i].append(r + predict(W, N, NW))
    return image

print("identical: ¦ 完全一致：", rebuild(residuals(image, med), med) == image)
