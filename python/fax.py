# %% A black-and-white page ¦ 一页黑白图像
# > 1 is ink. The strokes of a letter move only a little from row to row. ¦ 1 表示墨。字母的笔画逐行只移动一点点。
import show

page = ["0000000000000000",
        "0001111100000000",
        "0001111110000000",
        "0001100011000000",
        "0001100011000110",
        "0001111110000110",
        "0001111100000000"]
rows = [[int(c) for c in row] for row in page]
show.images([("page ¦ 页面", [[0 if v else 255 for v in row] for row in rows])])

# %% Describe a row by its edges ¦ 用边缘描述一行
# > An edge is a position where the color changes. A row usually has just a few. ¦ 边缘就是颜色发生变化的位置。一行通常只有几个。
def edges(row):
    return [i for i in range(len(row)) if row[i] != (row[i - 1] if i else 0)]

for row in page:
    print(row, edges([int(c) for c in row]))

# %% Say how far each edge moved ¦ 只说每条边缘移动了多少
# > b1 is the matching edge in the row above. Within 3 pixels: vertical mode. If a stroke above ended before our edge: pass mode. Otherwise: horizontal mode with two run lengths. ¦ b1 是上一行的对应边缘。相差 3 像素以内：垂直模式。上一行有笔画在我们的边缘之前就结束了：跳过模式。否则：水平模式，写两个游程长度。
VERTICAL_BITS = {0: 1, 1: 3, 2: 6, 3: 7}
WIDTH = 16

def encode_row(row, above):
    a0, color, out, bits = -1, 0, [], 0
    while a0 < WIDTH:
        a1 = next((i for i in edges(row) if i > a0 and row[i] != color), WIDTH)
        # b1: first edge above, right of a0, that also changes away from our color ¦ b1：上一行中 a0 右侧、同样离开当前颜色的第一条边缘
        b1 = next((i for i in edges(above) if i > a0 and above[i] != color), WIDTH)
        b2 = next((i for i in edges(above) if i > b1), WIDTH)
        if b2 < a1:
            out.append("pass"); bits += 4
            a0 = b2
        elif abs(a1 - b1) <= 3:
            out.append(f"V{a1 - b1:+d}" if a1 != b1 else "V0"); bits += VERTICAL_BITS[abs(a1 - b1)]
            a0, color = a1, 1 - color
        else:
            a2 = next((i for i in edges(row) if i > a1), WIDTH)
            out.append(f"H({a1 - max(a0, 0)},{a2 - a1})"); bits += 3 + 8     # two run codes, about 4 bits each ¦ 两个游程码，每个约 4 比特
            a0 = a2
    return out, bits

table, total = [], 0
above = [0] * WIDTH                      # an imaginary white row ¦ 想象中的一行全白
for row in rows:
    modes, bits = encode_row(row, above)
    table.append([" ".join(modes), bits])
    total += bits
    above = row
show.table(["modes ¦ 模式", "bits ¦ 比特"], table)
print(total, "bits instead of ¦ 比特，原始为", WIDTH * len(rows))

# %% Decode one row from the row above ¦ 根据上一行解码
# > The decoder finds the same b1 and applies the offset. ¦ 解码器找到同一个 b1，再加上偏移。
def decode_row(modes, above):
    row, a0, color = [0] * WIDTH, -1, 0
    def fill(start, end, c):
        for i in range(max(start, 0), end): row[i] = c
    for mode in modes:
        b1 = next((i for i in edges(above) if i > a0 and above[i] != color), WIDTH)
        b2 = next((i for i in edges(above) if i > b1), WIDTH)
        if mode == "pass":
            fill(a0, b2, color); a0 = b2
        elif mode[0] == "V":
            a1 = b1 + int(mode[1:])
            fill(a0, a1, color); a0, color = a1, 1 - color
        else:
            first, second = map(int, mode[2:-1].split(","))
            a1 = max(a0, 0) + first
            fill(a0, a1, color); fill(a1, a1 + second, 1 - color); a0 = a1 + second
    return row

above, decoded = [0] * WIDTH, []
for modes, _ in table:
    above = decode_row(modes.split(), above)
    decoded.append(above)
print("page restored: ¦ 页面还原：", decoded == rows)
