# %% A tiny world: 8 values of x, 4 values of z ¦ 一个小世界：x 有 8 个值，z 有 4 个值
# > Everything can be added up exactly, with no sampling and no networks. ¦ 所有量都能精确求和，不需要采样，也不需要网络。
import numpy as np
import show

p_x = np.array([0.25, 0.2, 0.15, 0.1, 0.1, 0.08, 0.07, 0.05])
H = -(p_x * np.log2(p_x)).sum()
show.bars(p_x, title="p(x)")
print("H(X) =", round(H, 3), "bits: the lossless limit ¦ 比特：无损极限")

# %% The encoder q(z|x): from vague to sharp ¦ 编码器 q(z|x)：从模糊到清晰
# > z should say which pair x belongs to. Sharpness 0 ignores x; a large value always names the right pair. ¦ z 应当指出 x 属于哪一对。清晰度为 0 时完全不看 x；很大时总能指出正确的一对。
def encoder(sharpness):
    right = np.arange(8)[:, None] // 2 == np.arange(4)[None, :]
    q = np.exp(sharpness * right)
    return q / q.sum(axis=1, keepdims=True)

show.table(["x", "z=0", "z=1", "z=2", "z=3"], [[x, *q] for x, q in enumerate(encoder(2).tolist())], title="q(z|x) for sharpness 2 ¦ 清晰度为 2 时的 q(z|x)")

# %% R and D ¦ R 与 D
# > R = net bits for z. D = bits still needed for x once z is known. The prior and the decoder are set to the best match for this encoder. ¦ R = z 的净比特。D = 知道 z 之后还需要给 x 的比特。先验和解码器都取与这个编码器最匹配的。
def rate_distortion(q):
    joint = p_x[:, None] * q                                # p(x) q(z|x)
    prior = joint.sum(axis=0)                               # best p(z) ¦ 最佳 p(z)
    decoder = joint / prior                                 # best p(x|z) ¦ 最佳 p(x|z)
    R = (joint * np.log2(q / prior)).sum()
    D = -(joint * np.log2(decoder)).sum()
    return R, D

rows = [[s, *rate_distortion(encoder(s))] for s in (0, 1, 2, 3, 5, 9)]
show.table(["sharpness ¦ 清晰度", "R", "D", "R + D"], [[*r, r[1] + r[2]] for r in rows])
show.line([r[1] for r in rows], {"D": [r[2] for r in rows]}, title="Moving along the line R + D = H(X) ¦ 沿着直线 R + D = H(X) 移动", xlabel="R")

# %% An imperfect model lands above the line ¦ 不完美的模型落在直线上方
# > Use a flat prior instead of the best one. The extra bits are the KL divergence between the two. ¦ 用均匀先验代替最佳先验。多出来的比特就是两者之间的 KL 散度。
q = encoder(5)
joint = p_x[:, None] * q
prior = joint.sum(axis=0)
R_flat = (joint * np.log2(q / 0.25)).sum()
R, D = rate_distortion(q)
show.bars([H, R + D, R_flat + D], labels=["H(X)", "best prior ¦ 最佳先验", "flat prior ¦ 均匀先验"], title="Total bits, −ELBO ¦ 总比特，−ELBO")
print("gap ¦ 差距", round(R_flat - R, 4), " KL ¦  KL", round((prior * np.log2(prior / 0.25)).sum(), 4))
