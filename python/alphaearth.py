# %% One place through a year ¦ 一个地点的一年
# > 24 observations of a field's greenness. Some are cloudy and read far too low. ¦ 一块地全年 24 次绿度观测。有些有云，数值明显偏低。
import numpy as np
import show

rng = np.random.default_rng(9)
def year_of(peak, height):
    day = np.sort(rng.uniform(0, 365, 24))
    green = 0.2 + height * np.exp(-((day - peak) / 45) ** 2) + rng.normal(0, 0.02, 24)
    cloudy = rng.random(24) < 0.3
    return day, np.where(cloudy, 0.02, green), cloudy

day, green, cloudy = year_of(peak=190, height=0.6)
show.line(day, {"greenness ¦ 绿度": green}, xlabel="day of the year ¦ 一年中的第几天")

# %% Attention: score each date, then take a weighted mean ¦ 注意力：先给每个日期打分，再加权平均
# > The query says which days we ask about; dates near them score high, cloudy ones almost nothing. The paper learns these scores; ours are written by hand. ¦ 查询说明想问哪些天；离得近的日期分数高，有云的几乎为零。论文里的分数是学出来的，这里手写。
def summarize(day, green, cloudy, start, end):
    middle, width = (start + end) / 2, (end - start) / 2
    score = -np.maximum(abs(day - middle) - width, 0) / 10 - 8 * cloudy
    weight = np.exp(score) / np.exp(score).sum()
    return weight @ green, weight

value, weight = summarize(day, green, cloudy, 160, 280)
show.bars(weight, labels=[f"{d:.0f}" for d in day], title="Weight of each date when asking about days 160–280 ¦ 询问第 160–280 天时，每个日期的权重")
print("plain mean of the year ¦ 全年直接平均", green.mean().round(3))
print("attention, days 160–280 ¦ 注意力，第 160–280 天", value.round(3))

# %% A year becomes a few bytes ¦ 一年变成几个字节
# > Four seasonal summaries, one byte each, already tell two crops apart. The original images cannot be rebuilt from them. ¦ 四个季节各一个字节，就能分开两种作物。但不能由它还原出原始图像。
def embed(peak, height):
    d, g, c = year_of(peak, height)
    return np.round([summarize(d, g, c, s, s + 91)[0] * 255 for s in (0, 91, 182, 273)]).astype(int)

show.table(["field ¦ 地块", "bytes ¦ 字节"], [[name, " ".join(map(str, embed(p, h)))] for name, p, h in
           [("winter wheat ¦ 冬小麦", 125, 0.6), ("winter wheat ¦ 冬小麦", 130, 0.55), ("maize ¦ 玉米", 215, 0.6), ("maize ¦ 玉米", 220, 0.65)]])
