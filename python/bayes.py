# %% Prior: what we believe before looking ¦ 先验：看数据之前的判断
# > A patch of an image is either "sky" or "grass". Most patches in this collection are sky. ¦ 图像里的一小块要么是“天空”，要么是“草地”。这批图里大多数是天空。
import math
import show

prior = {"sky ¦ 天空": 0.75, "grass ¦ 草地": 0.25}
# Likelihood: how often each kind produces each residual size. ¦ 似然：每一类产生各种残差大小的频率。
likelihood = {"sky ¦ 天空": {"small ¦ 小": 0.9, "large ¦ 大": 0.1},
              "grass ¦ 草地": {"small ¦ 小": 0.3, "large ¦ 大": 0.7}}
show.bars(prior.values(), labels=prior, title="Prior p(z) ¦ 先验 p(z)")

# %% Count tickets ¦ 数票
# > Imagine 1000 patches. Split them by kind, then by what we would see. ¦ 想象有 1000 个小块，先按类别分，再按看到的现象分。
rows = []
for z in prior:
    for x in likelihood[z]:
        rows.append([z, x, 1000 * prior[z] * likelihood[z][x]])
show.table(["kind z ¦ 类别 z", "seen x ¦ 看到的 x", "patches ¦ 块数"], rows)

# %% Posterior: what we believe after looking ¦ 后验：看到数据之后的判断
# > We saw a large residual. Keep only those tickets and rescale them to add up to 1. ¦ 我们看到了一个大残差。只保留对应的票，再缩放到总和为 1。
def posterior(prior, x):
    joint = {z: prior[z] * likelihood[z][x] for z in prior}
    evidence = sum(joint.values())                 # p(x)
    return {z: joint[z] / evidence for z in joint}, evidence

after, evidence = posterior(prior, "large ¦ 大")
show.bars(after.values(), labels=after, title="Posterior p(z | large) ¦ 后验 p(z | 大)")
print("p(large) = ¦ p(大) =", round(evidence, 3))

# %% More evidence, sharper belief ¦ 证据越多，判断越明确
# > Yesterday's posterior is today's prior: apply the same function again for each new pixel. ¦ 上一步的后验就是下一步的先验：每来一个新像素，就再用一次同一个函数。
belief, history = prior, [prior["grass ¦ 草地"]]
for _ in range(5):
    belief, _ = posterior(belief, "large ¦ 大")
    history.append(belief["grass ¦ 草地"])
show.line(range(6), {"p(grass) ¦ p(草地)": history}, title="After seeing n large residuals ¦ 看到 n 个大残差之后", xlabel="n")

# %% Why a codec cares ¦ 编码器为什么在乎
# > A better belief gives a higher probability to what comes next, and so fewer bits. ¦ 判断越准，给下一个值的概率越高，花的比特就越少。
def cost_of_large(belief):
    p = sum(belief[z] * likelihood[z]["large ¦ 大"] for z in belief)
    return -math.log2(p)

show.bars([cost_of_large(prior), cost_of_large(belief)], labels=["with the prior ¦ 用先验", "with the posterior ¦ 用后验"], title="Bits for one more large residual ¦ 再来一个大残差要花的比特")
