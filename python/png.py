# %% The five filters ¦ 五种滤波器
# > a is the byte to the left, b the one above, c the one above-left. ¦ a 是左边的字节，b 是上面的，c 是左上的。
import zlib
import show

def paeth(a, b, c):
    guess = a + b - c
    return min((a, b, c), key=lambda v: abs(guess - v))      # nearest neighbor to the guess ¦ 最接近猜测值的邻居

filters = {"None": lambda a, b, c: 0, "Sub": lambda a, b, c: a, "Up": lambda a, b, c: b,
           "Average": lambda a, b, c: (a + b) // 2, "Paeth": paeth}

photo = show.photo(64)

def filter_row(i, name):
    above = photo[i - 1] if i else [0] * 64
    return [(v - filters[name](photo[i][j-1] if j else 0, above[j], above[j-1] if j else 0)) % 256
            for j, v in enumerate(photo[i])]
show.table(["filter ¦ 滤波器", "row 5, first bytes ¦ 第 5 行前几个字节"], [[n, " ".join(map(str, filter_row(5, n)[:12]))] for n in filters])

# %% Pick a filter for every row ¦ 每一行选一个滤波器
# > The usual rule of thumb: the smallest sum of absolute values, counting 255 as −1. ¦ 常用的经验法则：选绝对值之和最小的，其中 255 当作 −1。
def size(row):
    return sum(min(v, 256 - v) for v in row)

names = list(filters)
chosen = [min(names, key=lambda n: size(filter_row(i, n))) for i in range(64)]
show.bars([chosen.count(n) for n in names], labels=names, title="Rows using each filter ¦ 各滤波器被选中的行数")
residuals = [filter_row(i, chosen[i]) for i in range(64)]
show.images([("pixels ¦ 像素", photo), ("filtered (0 = black) ¦ 滤波后（0 = 黑）", [[min(255, 8 * min(v, 256 - v)) for v in row] for row in residuals])])

# %% DEFLATE does the rest ¦ 剩下的交给 DEFLATE
# > zlib is the real thing: LZ77 plus Huffman, as used inside every PNG file. ¦ zlib 就是真家伙：LZ77 加 Huffman，每个 PNG 文件里用的都是它。
plain = bytes(v for row in photo for v in row)
filtered = bytes(v for i, row in enumerate(residuals) for v in [names.index(chosen[i]), *row])
sizes = [len(plain), len(zlib.compress(plain, 9)), len(zlib.compress(filtered, 9))]
show.bars(sizes, labels=["raw ¦ 原始", "DEFLATE only ¦ 只用 DEFLATE", "filter + DEFLATE ¦ 滤波 + DEFLATE"], title="Bytes ¦ 字节数")

# %% Decode ¦ 解码
# > Inflate, then add the same prediction back, byte by byte, modulo 256. ¦ 先解压，再逐字节加回同样的预测，对 256 取模。
data = zlib.decompress(zlib.compress(filtered, 9))
decoded, above = [], [0] * 64
for i in range(64):
    kind, *row = data[i * 65:(i + 1) * 65]
    for j in range(64):
        a, c = (row[j-1], above[j-1]) if j else (0, 0)
        row[j] = (row[j] + filters[names[kind]](a, above[j], c)) % 256
    decoded.append(row)
    above = row
print("identical: ¦ 完全一致：", decoded == photo)
