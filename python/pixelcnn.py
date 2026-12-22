# %% Look only at pixels already decoded ¦ 只看已经解码的像素
# > A mask blanks out the current pixel and everything after it. Black and white pixels keep the example small. ¦ 用掩码遮住当前像素和它之后的一切。这里用黑白像素让例子更小。
import numpy as np
import show

mask = [[1, 1, 1, 1, 1], [1, 1, 1, 1, 1], [1, 1, 0, 0, 0]]
show.grid([[v * 255 for v in row] for row in mask], title="White = visible (pixel to predict: bottom row, middle) ¦ 白色 = 可见（要预测的是最下行中间）", mark=[(2, 2)])
seen = [(r - 2, c - 2) for r in range(3) for c in range(5) if mask[r][c]]

def stripes(n, rng):
    """Training images: diagonal stripes with random shift, 3% of pixels flipped."""
    i, j = np.mgrid[:n, :n]
    clean = ((i + j + rng.integers(8)) // 4 % 2).astype(int)
    return clean ^ (rng.random((n, n)) < 0.03)

rng = np.random.default_rng(0)
train = [stripes(24, rng) for _ in range(12)]
show.images([(f"training {k} ¦ 训练图 {k}", 255 * train[k]) for k in range(3)])

# %% A tiny network: neighbors in, probability out ¦ 小网络：输入邻居，输出概率
# > One hidden layer of 16 units. The output is the probability that the pixel is white. ¦ 一个 16 单元的隐藏层，输出这个像素为白的概率。
def examples(image):
    padded = np.pad(image, ((2, 0), (2, 2)))
    n = len(image)
    return np.stack([padded[2 + r:2 + r + n, 2 + c:2 + c + n].ravel() for r, c in seen], axis=1) * 2 - 1

def forward(inputs):
    hidden = np.tanh(inputs @ A + a)
    return hidden, 1 / (1 + np.exp(-(hidden @ B + b)))

A, a = rng.normal(0, 0.3, (len(seen), 16)), np.zeros(16)
B, b = rng.normal(0, 0.3, 16), 0.0
inputs, target = np.concatenate([examples(t) for t in train]), np.concatenate([t.ravel() for t in train])
print("inputs per pixel: ¦ 每个像素的输入数：", inputs.shape[1], "  training pixels: ¦   训练像素数：", len(target))

# %% Train to make the code short ¦ 训练目标：让编码变短
# > The loss is −log₂(probability of the true pixel): exactly what an arithmetic coder would spend. ¦ 损失是 −log₂(真实像素的概率)，正好是算术编码器要花的比特。
curve = []
for step in range(600):
    hidden, p = forward(inputs)
    error = (p - target) / len(target)                      # gradient at the output ¦ 输出端的梯度
    back = np.outer(error, B) * (1 - hidden**2)             # passed back to the hidden layer ¦ 传回隐藏层
    B -= 3 * hidden.T @ error; b -= 3 * error.sum()
    A -= 3 * inputs.T @ back; a -= 3 * back.sum(axis=0)
    if step % 20 == 0:
        curve.append(-np.log2(np.where(target == 1, p, 1 - p)).mean())
show.line([20 * i for i in range(30)], {"bits per pixel ¦ 比特/像素": curve}, title="Training curve ¦ 训练曲线", xlabel="step ¦ 步数")

# %% Compress a new image ¦ 压缩一张新图
# > Bright spots cost many bits: the first row and the flipped pixels are what the model could not foresee. ¦ 亮点花的比特多：第一行和被翻转的像素是模型预料不到的。
test = stripes(24, rng)
_, p = forward(examples(test))
cost = -np.log2(np.where(test.ravel() == 1, p, 1 - p))
show.images([("new image ¦ 新图", 255 * test), ("predicted p(white) ¦ 预测的 p(白)", 255 * p.reshape(24, 24)), ("bits spent ¦ 花的比特", 50 * cost.reshape(24, 24))])
print("total: ¦ 总计：", round(cost.sum()), "bits instead of ¦ 比特，原始为", test.size)

# %% Run it forward to draw ¦ 顺着跑就能画图
# > Sample each pixel from its predicted probability, then feed it back in. A decoder does the same, but lets the file decide. ¦ 按预测概率抽出每个像素，再送回去当输入。解码器做同样的事，只是由文件来决定取值。
drawing = np.zeros((24, 24), int)
for i in range(24):
    for j in range(24):
        inputs_here = np.array([drawing[i + r, j + c] if 0 <= i + r and 0 <= j + c < 24 else 0 for r, c in seen]) * 2 - 1
        drawing[i, j] = rng.random() < forward(inputs_here)[1]
show.images([("drawn by the model ¦ 模型画的", 255 * drawing)])
