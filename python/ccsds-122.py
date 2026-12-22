# %% Three wavelet levels ¦ 三层小波
# > The integer Haar wavelet stands in for the standard's 9/7 filters; the coding after it follows the same plan. ¦ 这里用整数 Haar 小波代替标准里的 9/7 滤波器，后面的编码思路相同。
import numpy as np
import show

def split(x):
    d = x[..., 1::2] - x[..., 0::2]
    return np.concatenate([x[..., 0::2] + (d >> 1), d], axis=-1)

def join(y):
    n = y.shape[-1] // 2
    even = y[..., :n] - (y[..., n:] >> 1)
    return np.stack([even, even + y[..., n:]], axis=-1).reshape(y.shape)

photo = np.array(show.photo(64))
w = photo.copy()
for n in (64, 32, 16):
    w[:n, :n] = split(split(w[:n, :n]).T).T
show.images([("photo ¦ 照片", photo), ("three levels ¦ 三层小波", abs(w) * 3)])

# %% Gather 64 coefficients that describe the same place ¦ 收集描述同一位置的 64 个系数
# > One DC value, then three families, each with 1 parent, 4 children and 16 grandchildren: 1 + 3 × 21 = 64. ¦ 一个 DC，加三个家族，每个家族 1 个父亲、4 个孩子、16 个孙子：1 + 3 × 21 = 64。
def block_positions(r, c):
    places = [(r, c)]
    for dr, dc in [(0, 1), (1, 0), (1, 1)]:                    # the three detail directions ¦ 三个细节方向
        for n in (1, 2, 4):                                     # parent, children, grandchildren ¦ 父、子、孙
            top, left = (8 * dr + r) * n, (8 * dc + c) * n
            places += [(top + a, left + b) for a in range(n) for b in range(n)]
    return places

places = block_positions(5, 2)
values = [int(w[p]) for p in places]
print("positions: ¦ 位置数：", len(places))
print("DC", values[0])
for f in range(3):
    family = values[1 + 21 * f:22 + 21 * f]
    print("parent ¦ 父", family[0], " children ¦  子", family[1:5], " grandchildren ¦  孙", family[5:])

# %% Bit planes with a byte limit ¦ 带字节上限的位平面编码
# > One flag per family says "nothing big here yet", which skips 21 bits at once. Stop as soon as the limit is reached. ¦ 每个家族一个标志位表示“这里还没有大的”，一次省下 21 比特。达到上限立刻停止。
def encode(limit_bytes):
    out = np.zeros_like(w)                                      # what the decoder knows ¦ 解码器目前知道的值
    spent = 64 * 8                                              # DC values as plain bytes ¦ DC 直接按字节存
    blocks = [block_positions(r, c) for r in range(8) for c in range(8)]
    for places in blocks:
        out[places[0]] = w[places[0]]
    for plane in range(7, -1, -1):
        for places in blocks:
            for f in range(3):
                family = places[1 + 21 * f:22 + 21 * f]
                spent += 1                                      # the flag ¦ 标志位
                if all(abs(w[p]) >> plane == 0 for p in family):
                    continue
                for p in family:
                    if spent >= 8 * limit_bytes:
                        return out, spent
                    was_zero = out[p] == 0
                    size = abs(w[p]) >> plane
                    spent += 1 + int(was_zero and size > 0)     # the bit, and a sign when new ¦ 这个比特；新出现时再加符号
                    if size:
                        out[p] = np.sign(w[p]) * ((size << plane) + ((1 << plane) >> 1))
    return out, spent

def decode(c):
    c = c.copy()
    for n in (16, 32, 64):
        c[:n, :n] = join(join(c[:n, :n].T).T)
    return c

show.bars([encode(limit)[1] / 8 for limit in (100, 200, 400, 800)], labels=[100, 200, 400, 800], title="Bytes used for each limit ¦ 各上限实际用掉的字节")

# %% The same stream, cut at different lengths ¦ 同一条码流，在不同长度处截断
# > Each limit gives a complete picture, only less sharp. ¦ 每个上限都给出一张完整的图，只是没那么清晰。
rows, pictures = [], []
for limit in [150, 400, 1000, 10**6]:
    coefficients, spent = encode(limit)
    decoded = decode(coefficients)
    rows.append([spent // 8, 4096 * 8 / spent, abs(decoded - photo).max()])
    pictures.append((f"{spent // 8} bytes ¦ {spent // 8} 字节", decoded))
show.images(pictures)
show.table(["bytes ¦ 字节", "ratio ¦ 压缩比", "largest error ¦ 最大误差"], rows)
