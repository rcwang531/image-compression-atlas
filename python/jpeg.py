# %% One 8×8 block, centered around 0 ¦ 一个 8×8 块，以 0 为中心
# > JPEG cuts the image into 8×8 blocks and subtracts 128. We follow one brightness block through the whole codec. ¦ JPEG 把图像切成 8×8 的块并减去 128。我们跟着一个亮度块走完整个编码器。
import numpy as np
import show

pixels = np.array([[62, 64, 68, 75, 90, 118, 140, 150],
                   [63, 65, 70, 80, 102, 130, 148, 154],
                   [64, 67, 74, 90, 118, 142, 153, 156],
                   [66, 70, 82, 104, 134, 150, 156, 157],
                   [69, 76, 95, 122, 146, 155, 158, 158],
                   [74, 88, 112, 139, 153, 158, 159, 159],
                   [84, 104, 131, 150, 157, 160, 160, 160],
                   [98, 124, 146, 156, 160, 161, 161, 161]])
block = pixels - 128
show.grid(pixels, title="Pixels: an edge running diagonally ¦ 像素：一条斜的边缘")

# %% DCT: 64 pixels become 64 pattern weights ¦ DCT：64 个像素变成 64 个图样权重
# > Low frequencies sit top left, high frequencies bottom right. ¦ 低频在左上角，高频在右下角。
k, n = np.arange(8)[:, None], np.arange(8)[None, :]
C = np.sqrt(2 / 8) * np.cos(np.pi * (2 * n + 1) * k / 16)
C[0] = np.sqrt(1 / 8)
weights = C @ block @ C.T
show.grid(weights.round().astype(int), title="DCT weights ¦ DCT 权重", signed=True)

# %% Quantize: the only step that loses information ¦ 量化：唯一丢失信息的一步
# > This is the example brightness table from the standard: larger steps for finer patterns. Try scale = 4. ¦ 这是标准里给出的亮度量化表示例：越细的图样步长越大。可以试试 scale = 4。
table = np.array([[16, 11, 10, 16, 24, 40, 51, 61], [12, 12, 14, 19, 26, 58, 60, 55],
                  [14, 13, 16, 24, 40, 57, 69, 56], [14, 17, 22, 29, 51, 87, 80, 62],
                  [18, 22, 37, 56, 68, 109, 103, 77], [24, 35, 55, 64, 81, 104, 113, 92],
                  [49, 64, 78, 87, 103, 121, 120, 101], [72, 92, 95, 98, 112, 100, 103, 99]])
scale = 1
q = np.round(weights / (table * scale)).astype(int)
show.grid(q, title="Quantized: mostly zeros ¦ 量化后：大多是 0", signed=True)

# %% Zigzag and run lengths ¦ 之字形扫描与游程
# > Read the block along diagonals so the zeros line up at the end. Then write (zeros skipped, value) pairs and stop at the last nonzero. ¦ 沿对角线读取，让 0 都排到最后。然后写成（跳过几个 0，数值）对，到最后一个非零值为止。
order = sorted(((r, c) for r in range(8) for c in range(8)), key=lambda rc: (sum(rc), rc[0] if sum(rc) % 2 else rc[1]))
scan = [int(q[rc]) for rc in order]
print("zigzag: ¦ 之字形：", scan)

pairs, zeros = [], 0
for value in scan[1:]:                   # the first weight (DC) is coded separately ¦ 第一个权重（DC）单独编码
    if value == 0:
        zeros += 1
    else:
        pairs.append((zeros, value))
        zeros = 0
print("DC:", scan[0])
print("AC pairs: ¦ AC 对：", pairs, "then end of block ¦ 然后是块结束符")

# %% Decode: multiply back and invert the DCT ¦ 解码：乘回步长，再做逆 DCT
# > Real JPEG also Huffman-codes the pairs, which changes nothing in the picture. ¦ 真正的 JPEG 还会用 Huffman 码写这些数对，但那不影响画面。
decoded = C.T @ (q * table * scale) @ C + 128
decoded = decoded.round().clip(0, 255).astype(int)
show.images([("original ¦ 原块", pixels), ("decoded ¦ 解码", decoded)])
show.grid(decoded - pixels, title="Error ¦ 误差", signed=True)
print("numbers to send: ¦ 要传的数：", 1 + len(pairs), "instead of 64 ¦ 个，而不是 64 个")
