# %% Four similar pictures ¦ 四张相似的图
# > The same scene with different noise. ¦ 同一场景，噪声不同。
import numpy as np
import show

rng = np.random.default_rng(0)
scene = np.array(show.photo(32), float)
frames = np.array([scene + rng.normal(0, 8, scene.shape) for _ in range(4)])
show.images([(f"{i + 1}", frame) for i, frame in enumerate(frames)], title="The group ¦ 一组图")

# %% Split along time ¦ 沿时间拆分
# > Haar: each pair becomes a scaled average (low) and a scaled difference (high). Then split the two lows again. ¦ Haar：每对图变成一帧平均（低频）和一帧差（高频），都带固定倍数。再把两帧低频拆一次。
def haar(a, b):
    return (a + b) / np.sqrt(2), (a - b) / np.sqrt(2)

low1, high1 = haar(frames[0], frames[1])
low2, high2 = haar(frames[2], frames[3])
lowest, high3 = haar(low1, low2)
energy = [float((layer**2).sum()) for layer in (lowest, high3, high1, high2)]
show.table(["layer ¦ 层", "share of energy, % ¦ 能量占比 %"], [[name, 100 * e / sum(energy)] for name, e in zip(["lowest ¦ 最低层", "high 3 ¦ 高频 3", "high 1 ¦ 高频 1", "high 2 ¦ 高频 2"], energy)])

# %% Decode only the lowest layer ¦ 只解码最低层
# > For N pictures the lowest layer is √N times the mean. Round it with a step of 8, as a codec would. ¦ 对 N 张图，最低层是均值的 √N 倍。像编码器那样用步长 8 取整。
stored = np.round(lowest / 8)
mean_image = stored * 8 / np.sqrt(4)
show.images([("true mean ¦ 真实均值", frames.mean(axis=0)), ("lowest layer ¦ 最低层", mean_image)])
print("largest error ¦ 最大误差", abs(mean_image - frames.mean(axis=0)).max().round(2))

# %% When things move, the mean has ghosts ¦ 物体移动时，均值会有重影
# > Video coders line up the motion first. That removes the ghosts, but the result is no longer the pixel-by-pixel mean. ¦ 视频编码器会先对齐运动。重影没有了，但结果也不再是逐像素均值。
moving = [np.roll(scene, 3 * i, axis=1) for i in range(4)]
aligned = [np.roll(frame, -3 * i, axis=1) for i, frame in enumerate(moving)]
show.images([("true mean ¦ 真实均值", np.mean(moving, axis=0)), ("aligned first ¦ 先对齐", np.mean(aligned, axis=0))])
