# %% Averages and details ¦ 平均与细节
# > Take the numbers in pairs. Keep the difference d and a rounded average s. This is the integer Haar wavelet, written as lifting. ¦ 把数两两配对，记下差 d 和取整后的平均 s。这就是用提升方式写的整数 Haar 小波。
import show

def forward(x):
    even, odd = x[0::2], x[1::2]
    d = [o - e for e, o in zip(even, odd)]          # predict odd from even ¦ 用偶数位预测奇数位
    s = [e + di // 2 for e, di in zip(even, d)]     # update even to an average ¦ 把偶数位更新成平均值
    return s, d

x = [10, 12, 14, 14, 80, 82, 81, 79]
s, d = forward(x)
show.bars(x, title="Signal ¦ 信号")
show.bars(s, title="Averages: a half-size copy ¦ 平均：缩小一半的副本")
show.bars(d, title="Details: small in smooth places ¦ 细节：平滑处很小")

# %% Undo it exactly ¦ 精确还原
# > Same steps, reverse order, minus instead of plus. The rounding cancels because both sides round the same way. ¦ 步骤相同、顺序相反、加变减。两边取整方式相同，所以取整误差正好抵消。
def inverse(s, d):
    even = [si - di // 2 for si, di in zip(s, d)]
    odd = [di + e for e, di in zip(even, d)]
    return [v for pair in zip(even, odd) for v in pair]

print("restored: ¦ 还原：", inverse(s, d), inverse(s, d) == x)

# %% Repeat on the averages ¦ 对平均值继续拆分
# > Each level halves the thumbnail. One overall average plus details at three scales describe everything. ¦ 每一层把缩略图再减半。一个总平均加三个尺度的细节，就描述了全部。
level, details = x, []
while len(level) > 1:
    level, d = forward(level)
    details.append(d)
    print("averages ¦ 平均", level, " details ¦  细节", d)

# %% An image: rows, then columns ¦ 图像：先行后列
# > Top left is the thumbnail; the other three quarters hold edges and are mostly near 0. ¦ 左上角是缩略图；其余三块是边缘信息，大多接近 0。
def transform_rows(image):
    return [sum(forward(row), []) for row in image]

def flip(image):
    return [list(column) for column in zip(*image)]

photo = show.photo(64)
bands = flip(transform_rows(flip(transform_rows(photo))))
show.images([("photo ¦ 照片", photo), ("one wavelet level ¦ 一层小波", [[v if i < 32 and j < 32 else 128 + 3 * v for j, v in enumerate(row)] for i, row in enumerate(bands)])])
small = sum(abs(v) <= 2 for i, row in enumerate(bands) for j, v in enumerate(row) if i >= 32 or j >= 32)
print(f"details within ±2: {small / (3 * 32 * 32):.0%} ¦ 细节中落在 ±2 以内的比例：{small / (3 * 32 * 32):.0%}")
