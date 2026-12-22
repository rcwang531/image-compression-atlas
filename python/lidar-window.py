# %% Photons: mostly background, a few from the ground ¦ 光子：大多是背景，少数来自地面
# > One second of simulated data over a 6 km window. Sunlight arrives at random heights; ground photons cluster. ¦ 模拟一秒钟的数据，窗口高 6 km。阳光光子高度随机，地面光子聚在一起。
import numpy as np
import show

rng = np.random.default_rng(3)
ground = 1430                                        # metres; unknown to the instrument ¦ 米；仪器事先不知道
background = rng.uniform(0, 6000, 3000)
signal = rng.normal(ground, 2, 400)
photons = np.concatenate([background, signal])
print("photons recorded: ¦ 记录的光子数：", len(photons))

# %% Step 1: use the map to narrow the search ¦ 第一步：用地图缩小搜索范围
# > The on-board elevation map says the ground is near 1500 m, give or take 500 m. ¦ 星上高程图说地面大约在 1500 米，误差不超过 500 米。
low, high = 1000, 2000
in_window = photons[(photons > low) & (photons < high)]
print("inside the range window: ¦ 落在距离窗口内：", len(in_window))

# %% Step 2: histogram in 3 m bins and find the peak ¦ 第二步：按 3 米分箱做直方图，找峰值
# > Three metres is 20 nanoseconds of light travel, there and back. ¦ 3 米对应光往返 20 纳秒。
edges = np.arange(low, high + 3, 3)
counts, _ = np.histogram(in_window, edges)
peak = int(np.argmax(counts))
near = slice(peak - 15, peak + 16)
show.bars(counts[near], labels=[int(e) for e in edges[near]], title="Photons per bin around the peak ¦ 峰值附近每个箱的光子数", mark=[15])
print("ground found near ¦ 找到地面，约在", edges[peak], "m")

# %% Step 3: send only a narrow band ¦ 第三步：只发送一条窄带
# > No entropy coding at all: the saving comes from not sending noise. ¦ 完全没有熵编码：节省来自不发送噪声。
band = 15
kept = photons[abs(photons - (edges[peak] + 1.5)) < band]
caught = (abs(signal - (edges[peak] + 1.5)) < band).mean()
show.bars([len(photons), len(in_window), len(kept)], labels=["recorded ¦ 记录", "window ¦ 窗口", "sent ¦ 发送"], title="Photons at each stage ¦ 每一步的光子数")
print(f"ground photons kept: {caught:.0%} ¦ 保留的地面光子：{caught:.0%}")
print("median height sent: ¦ 发送光子高度的中位数：", round(np.median(kept), 1), "m  true ground: ¦ m  真实地面：", ground)
