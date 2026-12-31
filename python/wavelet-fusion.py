# %% Two pictures, each sharp in one half ¦ 两张图，各有一半清楚
# > A camera focused near, then far. We want one picture that is sharp everywhere. ¦ 相机先对焦近处，再对焦远处。我们想要一张处处清楚的图。
import numpy as np
import show

scene = np.array(show.photo(32), float)
scene[::3, ::2] -= 40                                         # fine texture ¦ 细纹理
blurred = sum(np.roll(scene, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9
left, right = scene.copy(), scene.copy()
left[:, 16:], right[:, :16] = blurred[:, 16:], blurred[:, :16]
show.images([("sharp on the left ¦ 左边清楚", left), ("sharp on the right ¦ 右边清楚", right)])

# %% Split each into a coarse picture and details ¦ 各自拆成粗略图和细节
# > One level of the Haar wavelet: averages and three kinds of difference. ¦ 一层 Haar 小波：平均，加上三种差。
def haar(x):
    a, b, c, d = x[::2, ::2], x[::2, 1::2], x[1::2, ::2], x[1::2, 1::2]
    return np.stack([a + b + c + d, a - b + c - d, a + b - c - d, a - b - c + d]) / 2

def inverse(w):
    s, h, v, d = w
    out = np.zeros((32, 32))
    out[::2, ::2], out[::2, 1::2] = (s + h + v + d) / 2, (s - h + v - d) / 2
    out[1::2, ::2], out[1::2, 1::2] = (s + h - v - d) / 2, (s - h - v + d) / 2
    return out

A, B = haar(left), haar(right)
assert np.allclose(inverse(A), left)
show.images([("left picture: details ¦ 左图的细节", A[1]), ("right picture: details ¦ 右图的细节", B[1])], signed=True)

# %% Keep the stronger detail, average the coarse part ¦ 细节取强的，粗略部分取平均
# > A sharp area has larger details. We compare 3×3 neighbourhoods rather than single numbers, so one noisy value cannot decide. ¦ 清楚的地方细节更大。比较的是 3×3 邻域，而不是单个数，这样一个噪声不能左右结果。
def activity(w):
    e = abs(w[1:]).sum(axis=0)
    return sum(np.roll(e, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1))

take_a = activity(A) >= activity(B)
fused = np.where(take_a, A, B)
fused[0] = (A[0] + B[0]) / 2
result = inverse(fused)                                       # one inverse transform ¦ 只做一次逆变换
show.images([("averaged ¦ 直接平均", (left + right) / 2), ("fused ¦ 融合", result), ("true ¦ 真实", scene)])
for name, p in [("averaged ¦ 直接平均", (left + right) / 2), ("fused ¦ 融合", result)]:
    print(name, " mean error ¦ 平均误差", abs(p - scene).mean().round(2))
