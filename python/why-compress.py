# %% How big is one raw photo? ¦ 一张未压缩的照片有多大？
# > Width × height × 3 colors × 1 byte. No compression yet. ¦ 宽 × 高 × 3 种颜色 × 1 字节，还没有压缩。
import show

width, height = 4000, 3000
raw_bytes = width * height * 3
print("one raw photo: ¦ 一张原始照片：", raw_bytes / 1e6, "MB")

# %% How long does it take to send? ¦ 传输要多久？
# > Link speeds are in bits per second, so multiply the bytes by 8. ¦ 网速按每秒多少比特算，所以字节数要乘以 8。
def seconds(size_bytes, megabits_per_second):
    return size_bytes * 8 / (megabits_per_second * 1e6)

# Typical ratios, for illustration. ¦ 典型的压缩比，仅作示意。
ratios = {"raw ¦ 原始": 1, "lossless ¦ 无损": 2, "JPEG ¦ JPEG": 10, "learned ¦ 学习型": 25}
times = [seconds(raw_bytes / r, 20) for r in ratios.values()]
show.bars(times, labels=ratios, title="Seconds per photo at 20 Mbit/s ¦ 20 Mbit/s 下每张照片的秒数")

# %% An archive that keeps growing ¦ 不断增长的档案库
# > Each year adds more photos than the last. Compression does not stop the growth; it buys years. ¦ 每年新增的照片都比上一年多。压缩不能阻止增长，但能争取几年时间。
def archive_size(ratio, growth=1.3, first_year_tb=100, years=10):
    total, new, sizes = 0, first_year_tb, []
    for year in range(years):
        total += new / ratio       # what we store this year ¦ 今年要存的量
        new *= growth              # next year brings 30% more ¦ 明年再多 30%
        sizes.append(total)
    return sizes

show.line(range(1, 11), {"raw ¦ 原始": archive_size(1), "2:1 lossless ¦ 2:1 无损": archive_size(2), "10:1 lossy ¦ 10:1 有损": archive_size(10)},
          title="Archive size in TB ¦ 档案库大小（TB）", xlabel="year ¦ 年")

# %% When is a 1000 TB disk room full? ¦ 1000 TB 的机房什么时候装满？
# > Try other growth rates or ratios. ¦ 可以换个增长率或压缩比试试。
rows = []
for ratio in [1, 2, 5, 10]:
    sizes = archive_size(ratio, years=40)
    full = next(year + 1 for year, size in enumerate(sizes) if size > 1000)
    rows.append([f"{ratio}:1", full])
show.table(["ratio ¦ 压缩比", "full in year ¦ 第几年装满"], rows)
