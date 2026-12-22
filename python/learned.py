# %% The task: guess the next pixel's distribution ¦ 任务：猜下一个像素的分布
# > From the left, upper and upper-left neighbors, a model outputs a center and a width. The three neighbors of every pixel are the input. ¦ 模型根据左、上、左上三个邻居输出一个中心和一个宽度。每个像素的三个邻居就是输入。
import numpy as np
import show

photo = np.array(show.photo(64)) / 255.0
target = photo[1:, 1:].ravel()
inputs = np.stack([photo[1:, :-1].ravel(), photo[:-1, 1:].ravel(), photo[:-1, :-1].ravel()], axis=1)
show.images([("training image ¦ 训练图像", photo * 255)])
print("examples: ¦ 样本数：", len(target), "  inputs per example: ¦   每个样本的输入：", inputs.shape[1])

# %% The loss is the file size ¦ 损失就是文件大小
# > The probability of a pixel value is the bell curve's height times the width of one gray level. Its −log₂ is the bits an arithmetic coder would spend. ¦ 一个像素值的概率约等于钟形曲线的高度乘以一个灰度级的宽度。它的 −log₂ 就是算术编码要花的比特。
def bits_per_pixel(weights, log_sigma):
    sigma = np.exp(log_sigma)
    error = target - inputs @ weights
    density = np.exp(-0.5 * (error / sigma) ** 2) / (sigma * np.sqrt(2 * np.pi))
    return -np.log2(density / 255 + 1e-12).mean()

weights, log_sigma = np.zeros(3), 0.0
print("before training: ¦ 训练前：", round(bits_per_pixel(weights, log_sigma), 2), "bits per pixel ¦ 比特/像素")

# %% Train by gradient descent ¦ 用梯度下降训练
# > Nudge every parameter in the direction that lowers the bits. ¦ 把每个参数都往比特数变小的方向推一点。
curve = []
rate = 0.02
for step in range(3000):
    sigma = np.exp(log_sigma)
    error = target - inputs @ weights
    grad_weights = -(error[:, None] * inputs).mean(axis=0) / sigma**2
    grad_log_sigma = 1 - (error**2).mean() / sigma**2
    weights -= rate * sigma**2 * 20 * grad_weights      # σ² keeps the step size steady ¦ 乘 σ² 让步长保持稳定
    log_sigma -= rate * grad_log_sigma
    if step % 100 == 0:
        curve.append(bits_per_pixel(weights, log_sigma))
show.line([100 * i for i in range(len(curve))], {"bits per pixel ¦ 比特/像素": curve}, title="Training curve ¦ 训练曲线", xlabel="step ¦ 步数")

# %% What did it learn? ¦ 它学到了什么？
# > Nobody told the model to average the left and upper neighbors. It found that mix because it lowers the bits. ¦ 没有人告诉模型要混合左邻居和上邻居。它自己找到这种混合，因为这样比特更少。
show.bars(weights, labels=["W (left) ¦ W（左）", "N (up) ¦ N（上）", "NW"], title="Learned weights ¦ 学到的权重")
one_width = bits_per_pixel(weights, log_sigma)
print("after training: ¦ 训练后：", round(one_width, 2), "bits per pixel ¦ 比特/像素")

# %% Let the width depend on the neighborhood ¦ 让宽度随周围情况变化
# > One width for sky and hill is wasteful. Learn log σ = a + b × log(activity) in the same way. Deep networks extend this idea to thousands of inputs and millions of weights. ¦ 天空和山丘共用一个宽度很浪费。用同样的方法学习 log σ = a + b × log(活跃度)。深度网络把这个想法扩展到成千上万个输入和上百万个权重。
error = target - inputs @ weights
activity = np.log(abs(inputs[:, 0] - inputs[:, 2]) + abs(inputs[:, 1] - inputs[:, 2]) + 1 / 255)
a, b = log_sigma, 0.0
for step in range(2000):
    surprise = 1 - (error / np.exp(a + b * activity)) ** 2      # gradient of the bits with respect to log σ ¦ 比特数对 log σ 的梯度
    a -= 0.02 * surprise.mean()
    b -= 0.02 * (surprise * activity).mean()
two_widths = bits_per_pixel(weights, a + b * activity)
show.bars([8, one_width, two_widths], labels=["raw ¦ 原始", "one width ¦ 单一宽度", "adaptive width ¦ 自适应宽度"], title="Bits per pixel ¦ 每像素比特数")
