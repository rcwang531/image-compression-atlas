"use strict";

/* Breadth: implicit neural representations and per-image fitted codecs (SIREN, COIN, COOL-CHIC, C3, GaussianImage),
 * the newest learned lossy codecs (ELIC, TCM), generative codecs (conditional diffusion, PerCo),
 * and large language models as lossless compressors. Facts were checked against the papers; see content.js for sources. */

defineEntry("siren-2020", {
  short: ["SIREN 与傅里叶特征", "SIREN & Fourier"],
  parentNotes: {
    dct: () => [
      `傅里叶特征先把坐标变成一组正弦和余弦 cos(2πBv)、sin(2πBv)，再交给网络。这和 <a class="text-link" href="#method/dct">DCT</a> 的思路相近：DCT 用一组不同频率的余弦花纹（${term("basis-function", "基函数")}）拼出图像块。区别在于，DCT 的频率是固定的网格，系数直接存下来；傅里叶特征的频率是随机抽的，之后还要经过一个网络。这个类比是本站的理解，论文没有提到 DCT。`,
      `Fourier features first turn the coordinate into a set of sines and cosines, cos(2πBv) and sin(2πBv), and then hand them to the network. This is close to the idea behind the <a class="text-link" href="#method/dct">DCT</a>, which builds an image block from cosine patterns of different frequencies (${term("basis-function", "basis functions")}). The difference: the DCT uses a fixed grid of frequencies and stores the coefficients directly, while Fourier features use randomly drawn frequencies followed by a network. The comparison is our own reading; the paper does not mention the DCT.`,
    ],
  },
  hook: [
    "不存像素，而是训练一个小网络：输入坐标 (x, y)，输出该点的颜色。",
    "Instead of storing pixels, train a small network that takes a coordinate (x, y) and returns the colour there.",
  ],
  problem: () => [
    `一张图像也可以看成一个函数：给它一个位置 (x, y)，它返回那里的颜色。如果用一个小${term("neural-network", "神经网络")}来表示这个函数，就叫<b>隐式神经表示</b>（INR，implicit neural representation）。常用的网络是 MLP（多层感知机，multilayer perceptron）：几层全连接层叠在一起，每层后面接一个非线性的“激活函数”。最常见的激活函数是 ReLU，即 max(0, x)。</p><p>问题是，用 ReLU 的 MLP 拟合这种“坐标 → 数值”的映射效果很差。它先学低频（大块的明暗变化），而且学低频比学高频（细小的纹理和边缘）容易得多。这个现象叫<b>频谱偏差</b>（spectral bias），Rahaman 等人在 2019 年专门研究过。结果是网络画出的图发糊，细纹理丢失。另一个问题是导数：ReLU 的二阶导数几乎处处为零，所以当任务要通过梯度来约束信号时（例如解偏微分方程，或从梯度重建图像），ReLU 网络给不出好用的导数。`,
    `An image can also be seen as a function: give it a position (x, y) and it returns the colour there. When a small ${term("neural-network", "neural network")} stands in for this function, the result is called an <b>implicit neural representation</b> (INR). The usual network is an MLP (multilayer perceptron): a few fully connected layers stacked together, each followed by a nonlinear "activation function". The most common activation is ReLU, max(0, x).</p><p>The trouble is that ReLU MLPs fit these coordinate-to-value maps badly. They learn low frequencies (broad changes in brightness) first, and learn them much more easily than high frequencies (fine texture and edges). This is called <b>spectral bias</b>, studied by Rahaman et al. in 2019. The images such a network produces come out blurry and lose fine texture. A second problem is derivatives. The second derivative of ReLU is zero almost everywhere, so when a task constrains the signal through its gradients (for example solving a partial differential equation, or rebuilding an image from its gradients), a ReLU network gives poor derivatives.`,
  ],
  idea: () => [
    `2020 年 6 月，相隔一天发布的两篇论文给出了两种互补的修正，两篇后来都发表在机器学习会议 NeurIPS 2020 上。<b>SIREN</b>（Sitzmann 等，斯坦福大学）把每一层的激活函数都换成正弦 sin(·)，并配上一套专门推导的初始化方法。这样网络能表示高频细节，各阶导数也表现良好。<b>傅里叶特征</b>（Tancik 等，伯克利、Google Research 和加州大学圣迭戈分校）不改网络，只改输入：先把坐标 v 映射成 [cos(2πBv), sin(2πBv)]，其中 B 是一个随机矩阵，再交给普通的 ReLU MLP。这里的“核”是一个衡量两个输入有多相似的函数。作者用“神经正切核”（NTK，一种把很宽的网络的训练近似成基于这种相似度做加权平均的分析工具）说明，这一步把网络的等效核变成了“平稳核”（只看两点之差），而且核的宽窄（带宽）可以调节，从而消除频谱偏差。</p><p>两者合起来，让“一张图 = 一个小 MLP 的权重”变得可行。这个看法很快引出两条路。一条是：既然权重能还原图像，权重本身就可以当作压缩后的${term("bitstream", "码流")}，这就是 2021 年的 <a class="text-link" href="#method/coin-2021">COIN</a>。另一条是 LIIF（Chen 等，发表于计算机视觉会议 CVPR 2021）：用一个编码网络给每张图算出特征，再用一个共享的 MLP 在任意连续坐标上解码颜色，于是可以按任意倍率放大图像。`,
    `In June 2020, two papers posted one day apart offered two complementary fixes; both later appeared at the machine-learning conference NeurIPS 2020. <b>SIREN</b> (Sitzmann et al., Stanford) uses sin(·) as the activation in every layer, together with a carefully derived initialisation. The network can then represent high-frequency detail, and its derivatives of every order behave well. <b>Fourier features</b> (Tancik et al., UC Berkeley, Google Research and UC San Diego) leave the network alone and change the input: the coordinate v is first mapped to [cos(2πBv), sin(2πBv)], where B is a random matrix, and then fed to an ordinary ReLU MLP. Here a "kernel" is a function that scores how similar two inputs are. Using the neural tangent kernel (NTK, a tool that approximates the training of a very wide network as a similarity-weighted average of this kind), the authors show that this step turns the network's effective kernel into a "stationary" kernel (one that looks only at the difference between two points) whose width, or bandwidth, can be tuned. This removes the spectral bias.</p><p>Together they made "an image = the weights of a small MLP" practical. That view soon led in two directions. One: if the weights can rebuild the image, the weights themselves can serve as the compressed ${term("bitstream")}. This is <a class="text-link" href="#method/coin-2021">COIN</a> (2021). The other is LIIF (Chen et al., at the computer-vision conference CVPR 2021): an encoder network computes features for each image, and one shared MLP decodes the colour at any continuous coordinate, so the image can be enlarged by any factor.`,
  ],
  figure: () => {
    const g = (x, y) => Math.round(128 + 90 * Math.sin(3.2 * x + 1.1) * Math.cos(2.4 * y - 0.4));
    const grid = n => Array.from({ length: n }, (_, j) => Array.from({ length: n }, (_, i) => g((i + 0.5) / n, (j + 0.5) / n)));
    const cols = [256, 296, 336], ys = [44, 58, 72, 86];
    let mlp = fig.box(240, 32, 112, 66, "", "fig-box-muted fig-dash");
    for (let c = 0; c < 2; c++) for (const a of ys) for (const b of ys) mlp += fig.line(cols[c], a, cols[c + 1], b);
    for (const c of cols) for (const a of ys) mlp += fig.circle(c, a, 5, "fig-box-blue");
    const bars = [
      [L("无映射 (x, y)", "no mapping (x, y)"), 19.32, ""],
      [L("基础映射", "basic mapping"), 21.71, ""],
      [L("位置编码", "positional encoding"), 24.95, ""],
      [L("高斯傅里叶特征", "Gaussian Fourier feat."), 25.57, "fig-box-accent"],
    ];
    let chart = "";
    bars.forEach(([label, v, cls], k) => {
      const y = 170 + k * 22, w = Math.round(v * 7.6);
      chart += fig.text(8, y + 11, label, "fig-small", "start") +
        '<rect class="fig-box ' + (cls || "fig-box-blue") + '" x="156" y="' + y + '" width="' + w + '" height="14" rx="3"/>' +
        fig.text(156 + w + 6, y + 11, v.toFixed(2) + " dB", "fig-small", "start");
    });
    let layers = "";
    for (let k = 0; k < 10; k++) layers += fig.box(430 + k * 15, 174, 12, 28, "", k % 2 ? "fig-box-blue" : "fig-box-accent");
    return figSvg(640, 344,
      // Top left: the image as a function.
      fig.text(8, 14, L("图像 = 一个函数：f_θ(x, y) → 颜色", "Image = a function: f_θ(x, y) → colour"), "fig-small fig-strong", "start") +
      fig.pixels(8, 28, grid(6), 12) +
      fig.box(56, 40, 12, 12, "", "fig-box-accent") +
      fig.text(44, 114, "(x, y)", "fig-small") +
      fig.arrow(84, 64, 120, 64) +
      fig.box(122, 46, 92, 36, "γ(x, y)", "fig-box-blue") +
      fig.text(168, 98, L("输入编码", "input encoding"), "fig-small") +
      fig.text(168, 112, L("（傅里叶特征）", "(Fourier features)"), "fig-small fig-muted-text") +
      fig.arrow(214, 64, 238, 64) +
      mlp +
      fig.text(296, 114, L("sin 或 ReLU", "sin or ReLU"), "fig-small") +
      fig.text(296, 128, L("小 MLP f_θ", "small MLP f_θ"), "fig-small fig-strong") +
      fig.arrow(352, 64, 376, 64) +
      fig.box(378, 46, 40, 36, "", "fig-box-accent") +
      fig.text(398, 114, "RGB", "fig-small") +
      // Top right: any resolution.
      fig.line(436, 8, 436, 132, "fig-dashed") +
      fig.text(452, 14, L("按任意密度查询", "Query at any density"), "fig-small fig-strong", "start") +
      fig.pixels(452, 30, grid(4), 16) +
      fig.arrow(518, 62, 536, 62) +
      fig.pixels(540, 30, grid(8), 8) +
      fig.text(528, 114, L("同一函数，任意分辨率", "same function, any resolution"), "fig-small") +
      fig.text(528, 128, L("如 LIIF 超分辨率", "e.g. LIIF super-resolution"), "fig-small fig-muted-text") +
      fig.line(8, 142, 632, 142, "fig-dashed") +
      // Bottom left: fixing spectral bias.
      fig.text(8, 160, L("修正频谱偏差：自然图像 PSNR（Tancik 等）", "Fixing spectral bias: PSNR, natural images (Tancik et al.)"), "fig-small fig-strong", "start") +
      chart +
      fig.text(8, 270, L("训练只用 1/4 像素，在其余像素上测试", "trained on 1/4 of the pixels, tested on the rest"), "fig-small fig-muted-text", "start") +
      fig.text(8, 294, L("SIREN：每层激活都是 sin(Wx + b)", "SIREN: every activation is sin(Wx + b)"), "fig-small fig-accent-text", "start") +
      fig.text(8, 310, L("（首层 sin(30·Wx + b)；不在这张表里）", "(first layer sin(30·Wx + b); not in this table)"), "fig-small fig-muted-text", "start") +
      fig.text(8, 334, L("普通 ReLU 网络先学低频，所以图发糊", "plain ReLU MLPs learn low frequencies first: blur"), "fig-small", "start") +
      fig.line(418, 150, 418, 336, "fig-dashed") +
      // Bottom right: weights as the code.
      fig.text(430, 160, L("权重就是码流（COIN，2021）", "Weights as code (COIN, 2021)"), "fig-small fig-strong", "start") +
      layers +
      fig.text(430, 218, L("10 层 × 宽 28，16 位权重", "10 layers × width 28, 16-bit"), "fig-small", "start") +
      fig.text(430, 234, L("0.3 bpp：COIN 模型约 14 kB", "0.3 bpp: COIN model ≈ 14 kB"), "fig-small", "start") +
      fig.text(430, 250, L("自编码器基线：10–40 MB", "autoencoders: 10–40 MB"), "fig-small fig-muted-text", "start") +
      fig.arrow(440, 326, 630, 326) +
      fig.arrow(440, 326, 440, 264) +
      fig.text(446, 270, "PSNR ↑", "fig-small fig-muted-text", "start") +
      fig.text(630, 340, "bpp →", "fig-small fig-muted-text", "end") +
      '<path class="fig-line" style="stroke:#265d49;stroke-width:2.2" d="M446 304 C480 290, 540 286, 620 282"/>' +
      fig.path("M470 322 C500 300, 560 280, 620 270", "fig-dashed") +
      fig.text(452, 292, "COIN", "fig-small fig-accent-text", "start") +
      fig.text(590, 262, "JPEG", "fig-small", "start") +
      fig.text(560, 312, L("示意", "sketch"), "fig-small fig-muted-text", "start"),
      L("SIREN 与傅里叶特征：图像作为坐标函数、修正频谱偏差、权重作为码流", "SIREN and Fourier features: image as a coordinate function, fixing spectral bias, weights as a code"));
  },
  caption: [
    "上排左：把图像看成函数。取一个像素的坐标 (x, y)（高亮的格子），可以先经过输入编码 γ（傅里叶特征；SIREN 不需要这一步），再送进一个小 MLP（多层感知机），输出该点的颜色 RGB。上排右：训练好的函数可以在更稀或更密的网格上查询，所以能按任意分辨率画图，LIIF 的任意倍率超分辨率就用了这一点。下排左：Tancik 等论文表 1 中自然图像回归的 PSNR（峰值信噪比，按逐像素误差算的分数，单位 dB，越高越好），比较对坐标的四种输入方式；SIREN 是另一条修正路线，不在这张表里。下排右：COIN 把一个拟合好的小 SIREN 的权重存成 16 位数字，直接当作文件；数字来自 COIN 论文：在 0.3 bpp（每像素平均 0.3 比特）时，COIN 的网络约 14 kB，而作为对照的几种学习型自编码器压缩模型本身有 10–40 MB。右下角曲线只是示意“低码率时 COIN 好于 JPEG”这一结论，不是实测数据。",
    "Top left: the image as a function. The coordinate (x, y) of one pixel (the highlighted cell) may first pass through an input encoding γ (Fourier features; SIREN skips this step) and then into a small MLP (multilayer perceptron), which returns the RGB colour at that point. Top right: the trained function can be queried on a coarser or finer grid, so it renders at any resolution; LIIF's any-scale super-resolution relies on this. Bottom left: PSNR (peak signal-to-noise ratio, a score from pixel-by-pixel error, in dB, higher is better) for natural-image regression from Table 1 of Tancik et al., comparing four ways of feeding in the coordinate; SIREN is the other fix and is not in this table. Bottom right: COIN stores the weights of a small fitted SIREN as 16-bit numbers and uses them as the file; the numbers come from the COIN paper: at 0.3 bpp (0.3 bits per pixel on average) the COIN network takes about 14 kB, while the learned autoencoder compression models it is compared with are themselves 10–40 MB. The curves in the corner only sketch the finding that COIN beats JPEG at low bitrates; they are not measured data.",
  ],
  how: [
    () => [
      `<b>把图像当函数拟合。</b>把像素坐标缩放到 [-1, 1]²，训练一个 MLP f_θ(x, y) → RGB，让它在每个坐标上的输出接近真实像素，损失用${term("mse", "均方误差")}（L2 损失）。训练结束后，权重 θ 就是这张图的表示，并且可以在任意连续坐标上查询。`,
      `<b>Fit the image as a function.</b> Scale pixel coordinates to [-1, 1]² and train an MLP f_θ(x, y) → RGB so that its output at each coordinate matches the true pixel, using ${term("mse", "mean squared error")} (L2 loss). After training, the weights θ are the representation of the image, and they can be queried at any continuous coordinate.`,
    ],
    [
      "<b>SIREN 层。</b>每一层计算 φ(x) = sin(Wx + b)。可以把权重读成角频率，把偏置读成相位。隐藏层权重从均匀分布 U(-√(6/n), √(6/n)) 中抽取（n 是该层输入个数），使每个正弦的输入大致服从标准正态分布，信号在多层之间不会越传越弱或越来越乱。第一层多乘一个系数，写成 sin(ω₀·Wx + b)，取 ω₀ = 30，让正弦在 [-1, 1] 上转很多圈；作者说这个值在他们所有应用里都好用。（附录还给出一种训练更快的写法：每层都带 ω₀，同时把隐藏层的初始权重除以 ω₀，激活的分布不变。）因为 sin 的导数是 cos，也就是平移了相位的 sin，所以 SIREN 的导数仍是一个 SIREN。这样就能直接监督梯度和拉普拉斯量，用于泊松图像重建（从梯度还原图像）、拟合有符号距离场（SDF，给出空间中每一点到物体表面距离的函数），以及求解亥姆霍兹方程、波动方程。",
      "<b>SIREN layer.</b> Each layer computes φ(x) = sin(Wx + b). The weights can be read as angular frequencies and the biases as phase offsets. Hidden weights are drawn from the uniform distribution U(-√(6/n), √(6/n)) (n is the layer's number of inputs), so the input to each sine is roughly standard normal and the signal neither fades nor scrambles through depth. The first layer has an extra factor, sin(ω₀·Wx + b) with ω₀ = 30, so the sine runs through many periods over [-1, 1]; the authors report this value worked well for all their applications. (The supplement adds a variant that trains faster: put ω₀ in every layer and divide the hidden layers' initial weights by ω₀, which leaves the activations' distribution unchanged.) Because the derivative of sin is cos, a phase-shifted sin, the derivative of a SIREN is again a SIREN. Gradients and Laplacians can then be supervised directly, for Poisson image reconstruction (rebuilding an image from its gradients), fitting signed distance fields (SDFs, functions that give each point's distance to an object's surface), and solving the Helmholtz and wave equations.",
    ],
    [
      "<b>傅里叶特征。</b>先算 γ(v) = [cos(2πBv), sin(2πBv)]，再把 γ(v) 交给普通 ReLU MLP。矩阵 B 有 m 行、d 列（d 是坐标的维数，图像是 2），每个元素从均值 0、标准差 σ 的正态分布中抽取。σ 要按任务调：σ 太小会欠拟合，图发糊；σ 太大会过拟合，训练像素之间出现噪点。论文还比较了两种固定映射：基础映射 [cos 2πv, sin 2πv]，以及沿坐标轴、频率按对数等距排列的位置编码（推广了 NeRF 和 Transformer 所用的编码；NeRF 是 2020 年用 MLP 表示三维场景的方法，Transformer 是当今语言模型常用的网络结构）。下面的分数是 PSNR（峰值信噪比，由逐像素误差算出，单位 dB，越高越好）。在 2D 图像回归上（训练只用规则网格上 1/4 的像素，在其余像素上测试），自然图像的 PSNR 从无映射的 19.32 dB 升到高斯映射的 25.57 dB；文字图像从 18.40 dB 升到 30.47 dB。",
      "<b>Fourier features.</b> Compute γ(v) = [cos(2πBv), sin(2πBv)] and feed γ(v) to an ordinary ReLU MLP. The matrix B has m rows and d columns (d is the number of coordinate dimensions, 2 for images), and each entry is drawn from a normal distribution with mean 0 and standard deviation σ. σ is tuned per task: too small underfits and gives blur; too large overfits and gives noise between the training pixels. The paper also compares two fixed mappings: a basic mapping [cos 2πv, sin 2πv], and a positional encoding with on-axis frequencies spaced evenly on a log scale (a generalisation of the encoding used in NeRF, a 2020 method that represents 3D scenes with an MLP, and in Transformers, the network design behind today's language models). The scores below are PSNR (peak signal-to-noise ratio, computed from pixel-by-pixel error, in dB, higher is better). On 2D image regression (train on a regular grid holding 1/4 of the pixels, test on the rest), PSNR on natural images rises from 19.32 dB with no mapping to 25.57 dB with the Gaussian mapping; on text images, from 18.40 dB to 30.47 dB.",
    ],
    [
      "<b>为什么有效（NTK 的解释）。</b>用很小的学习率做梯度下降，训练一个很宽的 ReLU MLP，效果近似于用某个固定“核”做核回归。核回归可以理解为：用训练点上的值，按相似度加权去估计其他点。ReLU 网络这个核的频谱衰减很快，所以目标里的高频成分收敛得极慢，这就是频谱偏差的来源。在核前面接上 γ 之后，得到的是一个平稳核（只依赖两点之差），它的带宽由 σ 控制。σ 越大，核越窄，能跟上的频率越高。",
      "<b>Why it works (the NTK view).</b> A very wide ReLU MLP trained by gradient descent with a very small learning rate behaves like kernel regression with a fixed kernel. Kernel regression estimates the value at a new point as a similarity-weighted mix of the values at training points. The ReLU network's kernel has a fast-decaying spectrum, so high-frequency parts of the target converge very slowly; this is where spectral bias comes from. Putting γ in front gives a stationary kernel (one that depends only on the difference between two points) whose bandwidth is set by σ. A larger σ means a narrower kernel that can follow higher frequencies.",
    ],
    () => [
      `<b>两条延伸。</b>LIIF（Chen、Liu、Wang，CVPR 2021）不再为每张图单独训练一个 MLP：一个卷积编码器（借用现成的超分辨率网络 EDSR-baseline 或 RDN）先把图变成一张特征图，再由一个共享的 MLP 根据附近的特征和相对位置，算出任意连续坐标上的颜色。它在 DIV2K（常用的高分辨率图像数据集）训练集的 800 张图上、用 ×1 到 ×4 之间随机的连续倍率训练，再在没见过的 ×6 到 ×30 倍率上测试。COIN（Dupont 等，2021）则回到单张图：用 Adam（一种常用的梯度下降优化器）把一个小 SIREN 训练 5 万步去拟合一张图，把权重从 32 位${term("quantization", "量化")}到 16 位，直接把权重当文件发送；解码时在每个像素坐标上运行一遍网络。`,
      `<b>Two extensions.</b> LIIF (Chen, Liu, Wang, CVPR 2021) no longer trains one MLP per image: a convolutional encoder (borrowed from existing super-resolution networks, EDSR-baseline or RDN) turns the image into a feature map, and one shared MLP computes the colour at any continuous coordinate from the nearby features plus the relative position. It is trained on the 800 images of the training split of DIV2K, a common dataset of high-resolution images, with random continuous scales between ×1 and ×4, and tested on unseen scales from ×6 to ×30. COIN (Dupont et al., 2021) goes back to a single image: a small SIREN is trained for 50,000 steps of Adam (a common gradient-descent optimiser) to fit one image, its weights are ${term("quantization", "quantised")} from 32-bit to 16-bit, and the weights are sent as the file; decoding runs the network once at every pixel coordinate.`,
    ],
  ],
  tradeoff: () => [
    `单图 INR 必须为每个信号单独优化。SIREN 论文说，拟合一张图只要几百步、在 GPU（图形处理器）上几秒钟；但那时网络大小不受限制。要把网络压到很小、当压缩文件用，就慢得多：COIN 对每张图训练 5 万步，在论文展示的那张 Kodak 测试图（常用的 24 张标准测试照片之一）上，大约 1.5 万步后才超过 JPEG。而普通${term("codec", "编解码器")}，或输入一次就直接给出结果的前馈网络，只需算一遍。SIREN 对初始化和 ω₀ 敏感；傅里叶特征要调 σ，σ 太大会在训练像素之间产生噪点。每张图一个 MLP，意味着不同图像之间不共享任何先验知识；SIREN 论文里的超网络（一个负责输出另一个网络权重的网络）、后来的元学习（从许多图像中学出一个好的训练起点），以及 LIIF 这类带编码器的模型，都在试图弥补这一点。作为压缩器，COIN 只在低码率下胜过 JPEG，没有用熵编码，作者自己也说它离最先进的压缩方法还很远。`,
    `Single-image INRs must be optimised separately for every signal. The SIREN paper reports fitting a single image in a few hundred steps, a few seconds on a GPU (graphics processor), but with no limit on network size. Making the network small enough to serve as a compressed file is much slower: COIN trains each image for 50,000 steps, and on the Kodak test image shown in the paper (one of 24 standard test photos) it needs about 15,000 steps just to pass JPEG. An ordinary ${term("codec")}, or a feed-forward network that maps input to output in one go, needs a single pass. SIREN is sensitive to its initialisation and to ω₀; Fourier features need a tuned σ, and too large a σ produces noise between the training pixels. One MLP per image also means no prior knowledge is shared across images; the hypernetworks in the SIREN paper (networks that output another network's weights), later meta-learning work (learning a good starting point from many images), and encoder-based models such as LIIF all try to close this gap. As a compressor, COIN beats JPEG only at low bitrates, uses no entropy coding, and its authors say it is still far from state-of-the-art compression methods.`,
  ],
  legacy: () => [
    `用坐标 MLP 表示形状和场景在这两篇论文之前就有了，NeRF（2020 年 3 月）也已经在用位置编码；傅里叶特征这篇论文解释了位置编码为什么有效，并把它推广。两篇论文之后，正弦激活和傅里叶输入编码成为坐标网络的常用选择（这是本站的概括）；后来 Instant-NGP 等哈希网格编码（用可学习的多分辨率查找表来编码坐标）把“先编码输入”的思路推得更远。在图像方面，它开启了连续图像这条线：LIIF 及其后续的任意倍率超分辨率方法，都从一张特征网格出发，按任意分辨率解码。在压缩方面，<a class="text-link" href="#method/coin-2021">COIN</a> 开启了“权重就是编码”的 INR 压缩路线，随后有 COIN++、元学习初始化、对权重做量化和${term("entropy-coding", "熵编码")}，以及 NeRV 等 INR 视频编码器，再到 <a class="text-link" href="#method/cool-chic-2023">Cool-chic</a> 和 <a class="text-link" href="#method/c3-2024">C3</a>。一个表示技巧，由此变成了“变换 + 熵编码”这种传统设计之外的另一条路。`,
    `Coordinate MLPs for shapes and scenes existed before these two papers, and NeRF (March 2020) already used a positional encoding; the Fourier-features paper explained why that encoding works and generalised it. Afterwards, sine activations and Fourier input encodings became common choices for coordinate networks (our summary), and later hash-grid encodings such as Instant-NGP (which encode coordinates with learned multi-resolution lookup tables) carried the "encode the input first" idea further. For images, they started a line of continuous-image work: LIIF and later any-scale super-resolution methods decode from a feature grid at any resolution. For compression, <a class="text-link" href="#method/coin-2021">COIN</a> started INR-based compression ("the weights are the code"), followed by COIN++, meta-learned initialisations, quantisation and ${term("entropy-coding", "entropy coding")} of the weights, INR video codecs such as NeRV, and then <a class="text-link" href="#method/cool-chic-2023">Cool-chic</a> and <a class="text-link" href="#method/c3-2024">C3</a>. A representation trick thus became an alternative to the classic transform-plus-entropy-coding design.`,
  ],
  modules: ["learned", "dct", "quantization"],
});


defineEntry("coin-2021", {
  short: ["COIN 权重即码流", "COIN weight stream"],
  parentNotes: {
    "siren-2020": () => [
      `直接借用 SIREN：一个以像素坐标为输入、以颜色为输出的小${term("neural-network", "神经网络")}，每层用正弦函数做激活，并配上 SIREN 专门设计的初始化。正因为有正弦激活，这么小的网络也能记住图像里的细节。COIN 改变的是用途：SIREN 原本只是表示信号的工具，在这里网络本身就成了压缩文件。`,
      `It takes SIREN as is: a small ${term("neural-network", "neural network")} that takes a pixel coordinate as input and outputs a color, with a sine function as the activation in each layer and SIREN's own initialization. The sine activations are what let such a small network remember fine detail. What COIN changes is the purpose: SIREN was a way to represent a signal, and here the network itself becomes the compressed file.`,
    ],
    jpeg: () => [
      `JPEG 是 COIN 要打败的参照。作者报告，在 Kodak 图像集（24 张常用的标准测试照片）上，COIN 在低码率时胜过 JPEG，而且完全没有用熵编码；附录说两者在 0.3 bpp（每像素 0.3 比特）左右表现相近。画质用 PSNR（峰值信噪比，单位 dB，越高越好）衡量。以 Kodak 第 15 张图为例，0.15 bpp 时 COIN 为 27.35 dB，JPEG 为 21.74 dB；0.3 bpp 时分别为 29.31 dB 和 28.85 dB。`,
      `JPEG is the reference COIN set out to beat. The authors report that on the Kodak set (24 standard test photos) COIN beats JPEG at low bitrates, with no entropy coding at all; the appendix says the two perform similarly around 0.3 bpp (0.3 bits per pixel). Quality is measured by PSNR (peak signal-to-noise ratio, in dB; higher is better). On Kodak image 15, for example, COIN reaches 27.35 dB at 0.15 bpp against 21.74 dB for JPEG, and 29.31 dB against 28.85 dB at 0.3 bpp.`,
    ],
  },
  hook: [
    "不传图像本身，而是传一个只记住了这张图的小网络的权重。",
    "Instead of sending the image, send the weights of a tiny network that has memorized only this image.",
  ],
  problem: () => [
    `当时的学习型${term("codec", "编解码器")}（如 <a class="text-link" href="#method/hyperprior">Ballé 2018</a>、<a class="text-link" href="#method/minnen-2018">Minnen 2018</a> 等）都是“自编码器”结构：一个大编码网络把图像变成${term("latent", "潜变量")}，一个大解码网络再把潜变量变回图像。接收方必须事先存好这个解码网络。COIN 的作者指出，这个解码器通常比一张未压缩的图像还大得多：按论文图 3，在 0.3 bpp 时，这些基线解码器要占 10–40 MB。bpp 是“每像素${term("bit", "比特")}数”，用来衡量压缩后文件的大小。这类结构也不容易只解码一部分，或者先粗后细地逐步解码。`,
    `The learned ${term("codec", "codecs")} of the time (such as <a class="text-link" href="#method/hyperprior">Ballé 2018</a> and <a class="text-link" href="#method/minnen-2018">Minnen 2018</a>) are autoencoders: a large encoder network turns the image into ${term("latent", "latents")}, and a large decoder network turns the latents back into an image. The receiver must store that decoder in advance. The COIN authors point out that this decoder is typically much larger than an uncompressed image: in the paper's Fig. 3, the baseline decoders take 10–40 MB at 0.3 bpp. Here bpp means ${term("bit", "bits")} per pixel, the usual measure of compressed size. Such designs also make it hard to decode only part of an image, or to decode it coarse-to-fine.`,
  ],
  idea: () => [
    `把图像看成一个函数：输入像素位置 (x, y)，输出这个位置的颜色 (R, G, B)。用一个很小的多层感知机（MLP，即几层全连接层叠起来的网络）去拟合这个函数。网络用的是 <a class="text-link" href="#method/siren-2020">SIREN</a>，即激活函数为正弦的 MLP。编码就是训练：让这个网络只记住这一张图。网络的权重经过${term("quantization", "量化")}后，就是要发送的${term("bitstream", "码流")}。解码就是把每个像素的坐标送进网络算一遍，作者说这一步可以“完全并行”，所有像素一次前向计算就能完成。码率由网络大小决定：${term("bpp", "bpp")} = 参数个数 × 每个参数的比特数 ÷ 像素个数。所以，选网络的层数和宽度，就是在选比特预算。`,
    `Treat the image as a function: the input is a pixel position (x, y), the output is the color (R, G, B) at that position. Fit this function with a very small multilayer perceptron (MLP, a network made of a few stacked fully connected layers). The network is a <a class="text-link" href="#method/siren-2020">SIREN</a>, an MLP whose activation is the sine function. Encoding is training: the network learns to remember this one image and nothing else. Its weights, after ${term("quantization")}, are the ${term("bitstream")}. Decoding means running every pixel coordinate through the network. The authors note that this step “can be embarrassingly parallelized”: one forward pass can compute all pixels at once. The rate is fixed by the network size: ${term("bpp", "bpp")} = number of parameters × bits per parameter ÷ number of pixels. So choosing the number of layers and the width is the same as choosing the bit budget.`,
  ],
  figure: () => {
    const img = [[70, 120, 170, 200], [90, 150, 210, 180], [110, 190, 160, 120], [150, 130, 100, 80]];
    const img3 = [[70, 140, 200], [100, 190, 170], [150, 120, 90]];
    let strip = "";
    for (let k = 0; k < 8; k++) strip += fig.box(330 + k * 14, 187, 14, 14, "", k % 2 ? "fig-box-blue" : "fig-box-accent");
    const head = ' marker-end="url(#fig-head)"/>';
    const curve = (pts, style) => '<path class="fig-line" style="fill:none;' + style + '" d="M' + pts.map(p => p.join(" ")).join(" L") + '"/>';
    return figSvg(640, 438,
      // left panel: encoding = training
      fig.text(8, 18, L("编码 = 训练（每张图单独一次）", "Encoding = training (once per image)"), "fig-strong", "start") +
      fig.box(8, 40, 88, 48, "(x, y)") +
      fig.text(8, 106, L("坐标 ∈ [-1, 1]", "coords in [-1, 1]"), "fig-small", "start") +
      fig.arrow(96, 64, 120, 64) +
      fig.box(122, 40, 100, 48, "", "fig-box-dark") +
      fig.text(172, 60, "SIREN", "fig-strong fig-light-text") +
      fig.text(172, 78, L("sin · 10 层 × 28", "sin · 10 × 28"), "fig-small fig-light-text") +
      fig.arrow(222, 63, 244, 63) +
      fig.box(246, 46, 44, 34, "RGB") +
      fig.arrow(268, 80, 268, 116) +
      fig.box(228, 118, 88, 30, L("对比原图", "vs. image")) +
      fig.pixels(330, 112, img3, 14) +
      fig.arrow(330, 133, 318, 133) +
      fig.text(351, 168, L("原图", "target"), "fig-small") +
      '<path class="fig-arrow fig-dash" style="fill:none" d="M228 133 H172 V90"' + head +
      fig.text(200, 164, L("Adam × 5 万步", "50k Adam steps"), "fig-small fig-accent-text") +
      fig.arrow(140, 88, 140, 176) +
      fig.box(60, 178, 170, 32, L("权重：32 位 → 16 位", "weights: 32 → 16 bit"), "fig-box-warn") +
      fig.arrow(230, 194, 326, 194) +
      strip +
      fig.text(386, 220, L("码流 ≈ 14 kB（0.3 bpp）", "bitstream ≈ 14 kB at 0.3 bpp"), "fig-small fig-strong") +
      // divider
      fig.line(382, 26, 382, 160, "fig-dashed") +
      // right panel: decoding = one forward pass
      fig.text(392, 18, L("解码 = 一次前向计算", "Decoding = one forward pass"), "fig-strong", "start") +
      fig.box(392, 40, 88, 48, "(x, y)") +
      fig.text(436, 106, L("所有像素坐标", "all pixel coords"), "fig-small") +
      fig.arrow(480, 64, 498, 64) +
      fig.box(500, 40, 70, 48, "SIREN", "fig-box-dark") +
      fig.arrow(570, 64, 584, 64) +
      fig.pixels(586, 43, img3, 14) +
      fig.text(632, 106, L("重建图像", "rebuilt image"), "fig-small", "end") +
      '<path class="fig-arrow" style="fill:none" d="M444 194 H535 V90"' + head +
      fig.text(541, 150, L("载入权重", "load weights"), "fig-small fig-accent-text", "start") +
      // size comparison
      fig.text(392, 248, L("解码端要存的东西（0.3 bpp）", "What the decoder must hold (0.3 bpp)"), "fig-small fig-strong", "start") +
      fig.box(392, 258, 6, 12, "", "fig-box-accent") +
      fig.text(406, 268, L("COIN：约 14 kB 权重", "COIN: ≈ 14 kB of weights"), "fig-small", "start") +
      fig.box(392, 280, 60, 12, "", "fig-box-muted") +
      fig.text(458, 290, L("学习型解码器：10–40 MB", "learned decoders: 10–40 MB"), "fig-small", "start") +
      fig.text(392, 310, L("（条长不按比例）", "(bars not to scale)"), "fig-small fig-muted-text", "start") +
      // qualitative rate-distortion sketch
      fig.line(40, 300, 290, 300) + fig.line(40, 236, 40, 300) +
      fig.text(46, 242, "PSNR ↑", "fig-small", "start") +
      fig.text(290, 314, "bpp →", "fig-small", "end") +
      fig.line(150, 300, 150, 304) +
      fig.text(150, 314, "0.3", "fig-small") +
      curve([[50, 280], [100, 262], [150, 254], [200, 242], [290, 236]], "stroke:#7a8590") +
      curve([[70, 300], [100, 290], [150, 270], [200, 259], [290, 254]], "stroke:#9c642e;stroke-dasharray:4 4") +
      curve([[50, 294], [100, 278], [150, 270], [200, 266], [290, 262]], "stroke:#4670a7;stroke-width:2") +
      fig.text(294, 240, L("BPG / 学习型", "BPG / learned"), "fig-small", "start") +
      fig.text(294, 258, "JPEG", "fig-small", "start") +
      fig.text(294, 276, "COIN", "fig-small fig-strong", "start") +
      // what came next
      fig.text(8, 334, L("之后的改进", "What came next"), "fig-small fig-strong", "start") +
      fig.box(8, 340, 200, 90, "", "fig-box-muted") +
      fig.text(108, 358, L("COIN（2021）", "COIN (2021)"), "fig-small fig-strong") +
      fig.text(108, 374, L("发送全部 SIREN 权重", "all SIREN weights sent"), "fig-small") +
      fig.text(108, 390, L("只做 32 → 16 位转换", "only a 32 → 16 bit cast"), "fig-small") +
      fig.text(108, 406, L("不做熵编码", "no entropy coding"), "fig-small") +
      fig.text(108, 422, L("码率靠层数 × 宽度来定", "rate set by layers × width"), "fig-small") +
      fig.arrow(209, 385, 219, 385) +
      fig.box(220, 340, 200, 90, "", "fig-box-blue") +
      fig.text(320, 358, L("Strümpler 等（ECCV 2022）", "Strümpler et al. (ECCV 2022)"), "fig-small fig-strong") +
      fig.text(320, 374, L("+ 位置编码", "+ positional encoding"), "fig-small") +
      fig.text(320, 390, L("+ 7–8 位权重，量化感知训练", "+ 7–8 bit weights, QAT"), "fig-small") +
      fig.text(320, 406, L("+ 算术编码", "+ arithmetic coding"), "fig-small") +
      fig.text(320, 422, L("+ 元学习初始化（MAML）", "+ meta-learned init (MAML)"), "fig-small") +
      fig.arrow(421, 385, 431, 385) +
      fig.box(432, 340, 200, 90, "", "fig-box-accent") +
      fig.text(532, 358, L("COIN++（TMLR 2022）", "COIN++ (TMLR 2022)"), "fig-small fig-strong") +
      fig.text(532, 374, L("全数据集共享一个基网络", "one shared base network"), "fig-small") +
      fig.text(532, 390, L("每个样本只传调制向量", "per-sample modulations only"), "fig-small") +
      fig.text(532, 406, L("编码快约 300 倍", "≈ 300× faster encoding"), "fig-small") +
      fig.text(532, 422, L("图像、音频、MRI、气候", "image, audio, MRI, climate"), "fig-small"),
      L("COIN：训练一个小网络记住图像，把它的权重当码流发送", "COIN: train a tiny network to memorize the image and send its weights as the bitstream"));
  },
  caption: [
    "左上：编码就是训练。图中的网络是 0.3 bpp 时的配置：10 层，每层 28 个神经元。坐标 (x, y) 送进 SIREN，输出 RGB，与原图比较误差，再用 Adam 优化器调整权重，如此反复 5 万步（虚线回路）。训练完的权重从 32 位转成 16 位，排成码流，0.3 bpp 时约 14 kB。右上：解码端载入同样的网络结构和这些权重，把所有像素坐标一次送进网络，就得到重建图像。右中：接收方要存的东西，COIN 只有这十几 kB 权重，而对照的学习型解码器有 10–40 MB。左中：示意图（不是实测数据），在 Kodak 上 COIN 在低码率时高于 JPEG，在 0.3 bpp 附近与它相近，但两者都明显低于 BPG 和学习型编解码器。纵轴 PSNR 是峰值信噪比，单位 dB，越高画质越好；BPG 是借用视频编码技术的图像格式，是很强的传统对手。下方：两项直接后续工作各补上了 COIN 缺的东西。QAT（量化感知训练）指训练时就模拟取整，让网络适应低精度权重；MAML 是一种元学习方法，先在许多图像上学出一个好的起点，使每张新图只需少量训练；“调制向量”是每个样本自己的一小组数，用来微调共享网络。COIN++ 的“快约 300 倍”是作者在 CIFAR-10（32×32 小图）上的测量。",
    "Top left: encoding is training. The network shown is the 0.3 bpp setting: 10 layers, each 28 units wide. Coordinates (x, y) go into the SIREN, which outputs RGB; the error against the target image drives the Adam optimizer to adjust the weights, 50,000 times over (the dashed loop). The trained weights are cast from 32 to 16 bits and laid out as the bitstream, about 14 kB at 0.3 bpp. Top right: the decoder loads the same network shape and these weights, feeds in all pixel coordinates at once, and gets the rebuilt image. Middle right: what the receiver must store; for COIN it is these few kilobytes of weights, against 10–40 MB for the learned decoders it was compared with. Middle left: a sketch, not measured data. On Kodak, COIN sits above JPEG at low bitrates and meets it near 0.3 bpp, but both are clearly below BPG and learned codecs. The vertical axis, PSNR, is peak signal-to-noise ratio in decibels (dB); higher means better quality. BPG is an image format built on video-coding tools and was a strong traditional rival. Bottom: two direct follow-ups each added something COIN lacked. QAT (quantization-aware training) simulates rounding during training so the network adapts to low-precision weights. MAML is a meta-learning method: it learns a good starting point from many images, so each new image needs only a little training. “Modulations” are a small per-sample set of numbers that adjust a shared network. COIN++'s “≈ 300× faster” was measured by its authors on CIFAR-10 (tiny 32×32 images).",
  ],
  how: [
    ["网络：一个 MLP，输入是缩放到 [-1, 1] 的坐标 (x, y)，输出是缩放到 [0, 1] 的 RGB。除最后一层外，每层都用正弦激活，并采用 SIREN 的初始化方法。", "The network: an MLP whose input is the coordinate (x, y) scaled to [-1, 1] and whose output is RGB scaled to [0, 1]. Every layer except the last uses a sine activation, with SIREN's initialization."],
    () => [`编码：只用这一张图来训练网络，让输出颜色与真实颜色的${term("mse", "均方误差")}尽量小。优化器是 Adam（一种常用的梯度下降变体），学习率 2×10⁻⁴，迭代 5 万次，在一块 RTX 2080 Ti 显卡上完成。`, `Encoding: train the network on this one image only, making the ${term("mse", "mean squared error")} between output and true colors as small as possible. The optimizer is Adam (a common variant of gradient descent), with learning rate 2×10⁻⁴ for 50,000 iterations, on one RTX 2080 Ti graphics card.`],
    ["量化：先用 32 位浮点数训练，再把权重转成 16 位。作者报告这几乎不增加失真；转成 8 位则失真明显增加，得不偿失，所以没有采用。之后就直接发送，不做熵编码，也没有为权重学习概率模型。", "Quantization: train with 32-bit floating-point numbers, then convert the weights to 16 bits. The authors report this adds almost no distortion. Going to 8 bits added so much distortion that it outweighed the bits saved, so it was not used. The weights are then sent as they are: no entropy coding and no learned probability model for the weights."],
    ["控制码率靠选结构：对每个目标 bpp，先列出参数量刚好装得下的层数和宽度组合，再用贝叶斯优化（一种用少量试验搜索超参数的方法）在一张图上同时挑结构和学习率，结果可以直接用到其他图上。附录中选定的结构（层数 × 宽度）为：0.07 bpp 用 5×20，0.15 bpp 用 5×30，0.3 bpp 用 10×28，0.6 bpp 用 10×40，1.2 bpp 用 13×49。", "Rate control by choosing the architecture: for each target bpp, list the depth and width combinations whose parameter count fits the budget. Then Bayesian optimization (a way to search settings with few trials) picks the architecture and learning rate together on a single image, and the choice transfers well to the other images. The configurations in the appendix (layers × width) are 5×20 at 0.07 bpp, 5×30 at 0.15 bpp, 10×28 at 0.3 bpp, 10×40 at 0.6 bpp and 13×49 at 1.2 bpp."],
    ["评测：Kodak 图像集（24 张，768×512 像素）。传统对照有 JPEG、JPEG2000、BPG（借用 HEVC 视频编码技术的图像格式；HEVC 即 H.265 视频标准）和 VTM（新一代视频标准 VVC 的参考软件）；学习型对照是 Ballé 2018、Minnen 2018 和 Cheng 2020 三个模型，都取自 CompressAI 库中的预训练版本。", "Evaluation: the Kodak set (24 images, 768×512 pixels). Traditional baselines are JPEG, JPEG2000, BPG (an image format built on the tools of HEVC, the H.265 video standard) and VTM (the reference software for the newer VVC video standard). Learned baselines are the Ballé 2018, Minnen 2018 and Cheng 2020 models, all pretrained versions from the CompressAI library."],
  ],
  tradeoff: () => [
    `优点是解码端小而通用：0.3 bpp 时只有约 14 kB 权重，解码可以轻松并行。代价有三。第一，编码很慢：每张图都要从头训练 5 万步。COIN++ 论文说，压缩一张 Kodak 图在 1080Ti 显卡上要将近一小时；它还在 CIFAR-10（32×32 的小图）上测得 COIN 编码一张图约 3×10⁴ 毫秒（约 30 秒），而 BPG 只要约 5 毫秒。第二，压缩率不高：COIN 不做熵编码，也没有关于权重的${term("prior", "先验")}，量化只是 32 位转 16 位，所以${term("rate-distortion", "率失真")}表现远不如 BPG、VTM 和学习型自编码器。作者自己也说它还不能与最好的方法竞争。第三，码率只能靠换网络结构来调，粒度很粗。两项后续工作各自缓解了一部分问题，但都没有完全解决。Strümpler 等人仍承认，在全分辨率下 BPG 和 Xie 等人的学习型方法明显更好。COIN++ 需要先在整个数据集上做元训练（先在许多样本上学出共享的起点），这要计算“梯度的梯度”（二阶梯度），很占内存，训练偶尔不稳定；大图必须切块，在 Kodak 上它只比 COIN 略好。`,
    `The upside is a small, generic decoder: about 14 kB of weights at 0.3 bpp, and decoding parallelizes easily. There are three costs. First, encoding is slow: every image needs its own training run of 50,000 steps. The COIN++ paper says that compressing one Kodak image takes nearly an hour on a 1080Ti GPU; it also measured COIN at about 3×10⁴ milliseconds (about 30 seconds) per CIFAR-10 image (tiny 32×32 pictures), against about 5 milliseconds for BPG. Second, compression is weak. COIN has no entropy coding and no ${term("prior")} over the weights, and its only quantization is the 32-to-16-bit cast, so its ${term("rate-distortion")} performance is far from BPG, VTM and the learned autoencoders. The authors themselves say it is not yet competitive with the state of the art. Third, the rate can only be changed by switching architectures, which is coarse. The two follow-ups each eased part of this, but neither removed it. Strümpler et al. still note that at full resolution BPG and the learned method of Xie et al. clearly beat theirs. COIN++ needs meta-training over a whole dataset first (learning a shared starting point from many samples). This requires gradients of gradients (second-order gradients), which use a lot of memory and training is occasionally unstable. Large images must be cut into patches, and on Kodak it is only slightly better than COIN.`,
  ],
  legacy: () => [
    `COIN 开启了“隐式神经表示（INR）当编解码器”这条路线：码流不再是送进一个大型共享解码器的潜变量，而是一个函数的参数。两项直接后续定下了模板。Strümpler 等人（ECCV 2022，欧洲计算机视觉会议）在输入端加位置编码（先把坐标变成多组不同频率的正弦、余弦值），作者发现这让网络更经得起量化；权重量化到 8 位，元学习版用 7 位，先用 AdaRound（逐个权重决定向上还是向下取整）细调，再做量化感知训练，即训练时就模拟取整，并用“直通估计器”让梯度绕过取整；最后用${term("arithmetic-coding", "算术编码")}压缩权重。他们还用 MAML（一种“学会如何快速学习”的元学习方法）学出一个通用的初始权重，报告训练时间减少 90%。作者称，这是 INR 方法首次在 Kodak（分辨率减半时）上胜过 JPEG2000 和 Ballé 等人的率失真自编码器；BPG 和 Xie 等人的自编码器仍然更好。COIN++（发表于 TMLR 2022，即机器学习期刊 Transactions on Machine Learning Research）更进一步：整个数据集共享一个元学习得到的基网络，每个样本只存一个短向量，这个向量经线性变换后成为各层的“偏移调制”，即加到每层上的一组偏移量。这个向量只需几步梯度就能拟合出来，量化到 5–8 位后再做${term("entropy-coding", "熵编码")}。作者报告编码比 COIN 快约两个数量级，并把同一框架用到图像、音频、MRI 医学影像和气候数据上。之后的 <a class="text-link" href="#method/cool-chic-2023">Cool-chic</a>、<a class="text-link" href="#method/c3-2024">C3</a> 等方法保留了“每张图单独拟合一个小模型”的思路，并补上了 COIN 缺少的学习型熵模型（这一脉络是本站的概括）。`,
    `COIN started the line of work that uses an implicit neural representation (INR) as a codec: the bitstream is no longer latents fed to a big shared decoder but the parameters of a function. The two direct follow-ups set the template. Strümpler et al. (ECCV 2022, the European computer-vision conference) add positional encoding at the input, first turning each coordinate into sines and cosines at several frequencies, which the authors find makes the network more robust to quantization. They quantize the weights to 8 bits (7 bits in the meta-learned version), refine them with AdaRound, which decides for each weight whether to round up or down, and then fine-tune with quantization-aware training, which simulates rounding during training and uses a “straight-through estimator” to let gradients pass through the rounding. Finally they compress the weights with ${term("arithmetic-coding", "arithmetic coding")}. They also use MAML, a meta-learning method that “learns how to learn quickly”, to find a shared starting point for the weights, and report a 90% cut in training time. By the authors' account, this was the first time an INR method beat JPEG2000 and the rate-distortion autoencoder of Ballé et al. on Kodak (at half resolution); BPG and the autoencoder of Xie et al. were still better. COIN++ (TMLR 2022, the journal Transactions on Machine Learning Research) goes further. One meta-learned base network is shared across a whole dataset, and each sample is stored only as a short vector. A linear map turns this vector into “shift modulations”, a set of offsets added to each layer. The vector is fitted in just a few gradient steps, quantized to 5–8 bits and then ${term("entropy-coding", "entropy-coded")}. The authors report encoding about two orders of magnitude faster than COIN, and apply the same framework to images, audio, MRI medical scans and climate data. Later methods such as <a class="text-link" href="#method/cool-chic-2023">Cool-chic</a> and <a class="text-link" href="#method/c3-2024">C3</a> keep the idea of fitting a small model to each image, and add the learned entropy models that COIN lacked (this lineage is the site's own summary).`,
  ],
  modules: ["learned", "quantization", "entropy", "arithmetic"],
});


defineEntry("cool-chic-2023", {
  short: ["每图一个小解码器", "Per-image decoder"],
  parentNotes: {
    "coin-2021": () => [
      `继承 COIN 的基本做法：编码就是为这一张图训练一个小网络，再把网络本身发出去，解码器只需把它跑一遍。不同的是，COIN 只靠一个约 1 万参数的网络记住整张图，按 COOL-CHIC 论文的说法，效果只与 JPEG 相近（COIN 页：低码率略胜，0.3 bpp 附近相当）；COOL-CHIC 把大部分信息放进可以${term("quantization", "量化")}和熵编码的潜变量网格，网络本身只剩 629 个参数。`,
      `It inherits COIN's basic move: encoding means training a small network for this one image, then sending the network itself, so the decoder only has to run it. The difference is that COIN asks one network of about 10,000 parameters to memorise the whole image, which, by the COOL-CHIC paper's account, only performs about as well as JPEG (the COIN page: slightly better at low rates, level near 0.3 bpp). COOL-CHIC puts most of the information into latent grids that can be ${term("quantization", "quantised")} and entropy-coded, and its networks shrink to 629 parameters in total.`,
    ],
    "minnen-2018": () => [
      `借用 Minnen 等人的${term("context-model", "上下文模型")}思路：用已经解码的邻近潜变量，预测当前潜变量的分布，分布越准，比特越少。不同的是，这里的上下文模型不是一个为所有图像共用的大网络，而是一个只为这张图训练、随码流一起发送的极小网络。`,
      `It borrows the ${term("context-model", "context-model")} idea from Minnen et al.: predict the distribution of the current latent from neighbouring latents already decoded, since a sharper prediction costs fewer bits. The difference is that here the context model is not one large network shared by all images. It is a tiny network trained for this image alone and sent inside the bitstream.`,
    ],
  },
  hook: [
    "不训练一个通用的大解码器，而是为每张图训练一个只有几百个参数的小解码器，再把它连同数据一起发出去。",
    "Instead of one large decoder for all images, train a decoder of a few hundred parameters for each image, and send it along with the data.",
  ],
  problem: () => [
    `<a class="text-link" href="#method/hyperprior">超先验</a>这类学习型${term("codec", "编解码器")}由“自编码器”构成：一个编码网络把图像压成潜变量，一个解码网络把它还原。它们的${term("rate-distortion", "率失真")}表现（在同样画质下花多少比特）已经超过老一代格式。但解码网络很重：论文指出，当时最好的几种有数百万个参数，解码每个像素最多要做约一百万次乘法，比传统格式复杂好几个数量级，这可能妨碍实际采用。较早的超先验轻一些，论文测得每像素约 3.7 万到 8.2 万次。另一条路线是 <a class="text-link" href="#method/coin-2021">COIN</a>：给每张图单独训练一个小 MLP（多层感知机，即由几层“加权求和 + 简单非线性”组成的最基本的${term("neural-network", "神经网络")}），输入像素坐标，输出颜色。解码很轻，但按 COOL-CHIC 论文的说法，COIN 的 1 万参数 MLP 效果只接近 JPEG。`,
    `Learned ${term("codec", "codecs")} such as the <a class="text-link" href="#method/hyperprior">hyperprior</a> are built as autoencoders: an encoder network squeezes the image into latents, and a decoder network rebuilds it. Their ${term("rate-distortion")} performance (how many bits they need for a given quality) already beats older formats. But the decoders are heavy. The paper notes that the best ones of the time have millions of parameters and need up to about a million multiplications per pixel, orders of magnitude more than conventional codecs, which might hinder adoption. The older hyperprior is lighter: the paper measures about 37,000 to 82,000 per pixel. Another line of work is <a class="text-link" href="#method/coin-2021">COIN</a>: fit a small MLP to each image. An MLP (multilayer perceptron) is the most basic ${term("neural-network", "neural network")}, a few layers of “weighted sums plus a simple non-linearity”. COIN's MLP takes a pixel's coordinates and outputs its colour. Decoding is light, but according to the COOL-CHIC paper, COIN's 10,000-parameter MLP only performs close to JPEG.`,
  ],
  idea: () => [
    `把编码看成“过拟合”：对一张图反复训练，直到模型只对这张图拟合得很好，别的图一概不管。对每张图，学出三样东西并全部发送：一组多分辨率的${term("latent", "潜变量")}网格（从原尺寸一直缩小到 1/64）、一个把潜变量变成颜色的极小合成 MLP，以及一个极小的${term("autoregressive-model", "自回归")}熵模型（只看已解码的邻居来预测下一个值的分布）。两个 MLP 合起来只有 629 个参数。解码很便宜：先熵解码出潜变量，把各层放大到原图尺寸，然后在每个像素上跑一次宽度只有 12 的 MLP。论文用“每像素乘法次数”（MAC/px，MAC 是一次乘法加一次累加）来衡量解码复杂度，COOL-CHIC 只要 680 次，比 Ballé 的超先验自编码器低两个数量级。作者认为，COOL-CHIC 在概念上更像 HEVC、VVC 这样的传统视频标准（它们的帧内模式也用来压缩图片）：解码器简单，编码端花大力气为每张图寻找最合适的表示。`,
    `Treat encoding as overfitting: train on one image again and again until the model fits that image very well and ignores every other image. For each image, learn three things and send all of them: a set of multi-resolution ${term("latent")} grids (from full size down to 1/64), a tiny synthesis MLP that turns latents into colour, and a tiny ${term("autoregressive-model", "autoregressive")} entropy model (it predicts the distribution of the next value only from neighbours already decoded). The two MLPs together have 629 parameters. Decoding is cheap: entropy-decode the latents, enlarge every grid to the image size, then run an MLP only 12 units wide once per pixel. The paper measures decoding cost in multiplications per pixel (MAC/px; a MAC is one multiply-and-accumulate). COOL-CHIC needs 680, two orders of magnitude fewer than Ballé's hyperprior autoencoder. The authors see COOL-CHIC as conceptually closer to conventional standards such as HEVC and VVC (video standards whose intra mode also compresses still images): the decoder stays simple, and the encoder works hard to find the representation that suits each image.`,
  ],
  figure: () => {
    const sizes = [48, 34, 24, 17, 12, 9, 6];
    let pyr = "", x = 360;
    sizes.forEach((s, k) => { pyr += fig.box(x, 88 - s, s, s, "", k === 0 ? "fig-box-blue" : "fig-box-muted"); x += s + 8; });
    const px = v => Math.round(60 + 140 * Math.log10(v / 100));
    const axisY = 372;
    const pts = [
      [300, 272, L("Blard 2024 小模型，约 300：胜过 HEVC", "Blard 2024 small, ~300: beats HEVC"), ""],
      [680, 292, L("COOL-CHIC（ICCV 2023），680：高码率时接近 HEVC", "COOL-CHIC (ICCV 2023), 680: near HEVC at high rates"), "fig-accent-text"],
      [1300, 312, L("v3.4–4.1，约 1300：+3.4% / −2.3%", "v3.4–4.1, ~1,300: +3.4% / −2.3%"), ""],
      [2000, 332, L("5.0.1（2026），约 2000：−3.9% / −11.6%", "5.0.1 (2026), ~2,000: −3.9% / −11.6%"), "fig-strong"],
      [2300, 352, L("COOL-CHICv2（MMSP 2023），约 2300：较旧过拟合法 −14%", "COOL-CHICv2 (MMSP 2023), ~2,300: −14% vs earlier"), ""],
    ];
    let scatter = "";
    pts.forEach(([v, ty, label, cls]) => {
      const cx = px(v);
      scatter += fig.line(cx, axisY - 4, cx, ty + 4, "fig-dashed") + fig.circle(cx, axisY, 4, v === 680 ? "fig-box-accent" : "fig-box-blue") + fig.text(cx + 4, ty, label, "fig-small " + cls, "start");
    });
    const mx = px(500000);
    scatter += fig.line(mx, axisY - 4, mx, 276, "fig-dashed") + fig.circle(mx, axisY, 4, "fig-box-warn") +
      fig.text(630, 272, L("MLIC++：约为 5.0 的 250 倍", "MLIC++: ~250× the cost of 5.0"), "fig-small", "end");
    let ticks = "";
    [[100, "100"], [1000, "1k"], [10000, "10k"], [100000, "100k"], [1000000, "1M"]].forEach(([v, t]) => {
      ticks += fig.line(px(v), axisY - 3, px(v), axisY + 3) + fig.text(px(v), axisY + 16, t, "fig-small fig-muted-text");
    });
    return figSvg(640, 448,
      // decoder pipeline
      fig.text(8, 16, L("解码端：所有内容都在码流里", "Decoder side: everything comes from the bitstream"), "fig-small fig-strong", "start") +
      fig.box(8, 26, 150, 84, "") +
      fig.text(83, 44, L("码流", "bitstream"), "fig-small fig-strong") +
      fig.text(83, 64, L("整数潜变量", "integer latents"), "fig-small") +
      fig.text(83, 80, L("f_ψ 的量化权重", "weights of f_ψ"), "fig-small") +
      fig.text(83, 96, L("f_θ 的量化权重", "weights of f_θ"), "fig-small") +
      fig.arrow(158, 60, 178, 60) +
      fig.box(180, 40, 150, 40, L("熵模型 f_ψ", "entropy model f_ψ"), "fig-box-blue") +
      fig.text(255, 96, L("看 12 个已解码邻居", "12 decoded neighbours"), "fig-small fig-muted-text") +
      fig.text(255, 110, L("→ Laplace 分布", "→ a Laplace distribution"), "fig-small fig-muted-text") +
      fig.arrow(330, 60, 352, 60) +
      fig.text(456, 30, L("7 层潜变量（k = 0…6）", "7 latent grids (k = 0…6)"), "fig-small fig-muted-text") +
      pyr +
      fig.text(384, 102, "H×W", "fig-small fig-muted-text") +
      fig.text(555, 102, "H/64", "fig-small fig-muted-text") +
      fig.arrow(470, 96, 470, 140) +
      fig.box(370, 142, 262, 40, L("上采样（双三次）+ 叠起来", "upsample (bicubic) + stack")) +
      fig.text(501, 198, L("每个像素得到一个 7 维向量", "each pixel gets a 7-number vector"), "fig-small fig-muted-text") +
      fig.arrow(370, 162, 350, 162) +
      fig.box(190, 142, 158, 40, L("合成 MLP f_θ", "synthesis MLP f_θ"), "fig-box-accent") +
      fig.text(269, 198, L("2 个隐藏层，宽 12", "2 hidden layers, width 12"), "fig-small fig-muted-text") +
      fig.arrow(190, 162, 170, 162) +
      fig.box(8, 142, 160, 40, L("该像素的 RGB", "RGB of that pixel")) +
      fig.text(8, 222, L("两个 MLP 共 629 个参数，每像素 680 次乘法", "Both MLPs: 629 parameters, 680 multiplications per pixel"), "fig-small fig-strong", "start") +
      // lineage on a complexity axis
      fig.line(8, 234, 632, 234, "fig-dashed") +
      fig.text(8, 252, L("Orange 公司（法国电信运营商）各版本的解码复杂度（MAC/px）", "Orange (the French telecom company) releases: decoding cost (MAC/px)"), "fig-small fig-strong", "start") +
      scatter +
      fig.line(px(100), axisY, px(1000000), axisY) + ticks +
      fig.text(340, 404, L("每像素乘法次数（对数刻度）", "multiplications per pixel (log scale)"), "fig-small fig-muted-text") +
      fig.text(8, 424, L("百分比：对 VVC 的 BD-rate，前为 Kodak、后为 CLIC2020；负数 = 更省比特", "Percentages: BD-rate vs VVC, Kodak then CLIC2020; negative = fewer bits"), "fig-small", "start") +
      fig.text(8, 440, L("（v3.4 对 VTM 19.1，5.0.1 对 VTM 28.3）", "(v3.4 vs VTM 19.1, 5.0.1 vs VTM 28.3)"), "fig-small", "start"),
      L("COOL-CHIC 解码流程，以及后续版本的解码复杂度", "COOL-CHIC decoding pipeline and the decoding cost of later versions"));
  },
  caption: [
    "上半部分是解码流程。码流里装着三样东西：整数潜变量和两个小网络的量化权重。熵模型 f_ψ 每次看 12 个已解码的邻居，给出下一个潜变量的 Laplace 分布（一种中间尖、两侧指数下降的分布），据此把潜变量从比特里读出来。7 层潜变量从原尺寸 H×W 一直缩到 H/64，全部用双三次插值放大到原尺寸并叠起来，每个像素就有一个 7 维向量；合成 MLP f_θ 把它变成这个像素的颜色。下半部分是一条对数刻度的复杂度轴（每格是 10 倍）：圆点是 Orange 公司（法国电信运营商）研究团队各版本的解码乘法次数，标签里是各自报告的结果；BD-rate 是在相同画质下平均多用（正数）或少用（负数）的比特百分比，参照对象是 VVC。最右边的 MLIC++ 是一种很强的自编码器方法，位置按 Cool-chic 5.0 论文“低 250 倍”的说法推算。",
    "The top half is the decoding pipeline. The bitstream holds three things: integer latents and the quantised weights of two small networks. The entropy model f_ψ looks at 12 already-decoded neighbours and gives a Laplace distribution (peaked in the middle, falling off exponentially on both sides) for the next latent, which is then read out of the bits. The 7 latent grids shrink from full size H×W down to H/64. Each is enlarged to full size by bicubic interpolation and stacked, so every pixel gets a 7-number vector, and the synthesis MLP f_θ turns it into that pixel's colour. The bottom half is a log-scale cost axis (each step is 10×). Dots are the decoding multiplications of each version from the research team at Orange, the French telecom operator, and labels give what each reported. BD-rate is the average percentage of extra (positive) or saved (negative) bits at the same quality, here measured against VVC. MLIC++ on the far right is a strong autoencoder method; its position follows the Cool-chic 5.0 paper's “250× lower” claim.",
  ],
  how: [
    ["潜变量由 7 张整数网格组成，第 k 张的尺寸是 H/2^k × W/2^k（k = 0…6），最粗的一张只有原图的 1/64 宽。粗网格负责大片平滑区域，细网格负责边缘和纹理。", "The latents are 7 integer grids; grid k has size H/2^k × W/2^k (k = 0…6), so the coarsest is 1/64 of the image width. Coarse grids handle large smooth areas, and fine grids handle edges and texture."],
    ["解码时，每张网格用双三次插值（一种用周围 4×4 个点拟合平滑曲面的放大方法）放大到 H×W，叠成 7 个通道。每个像素取出自己的 7 个数，送进合成 MLP f_θ，输出 RGB。f_θ 有 2 个隐藏层，每层宽 12，用 ReLU（负数变 0、正数不变）作为非线性。", "To decode, each grid is enlarged to H×W by bicubic interpolation (a smooth upscaling that fits a surface through the nearby 4×4 points) and stacked into 7 channels. Each pixel takes its own 7 numbers into the synthesis MLP f_θ, which outputs RGB. f_θ has 2 hidden layers of width 12 and uses ReLU (negatives become 0, positives pass) as the non-linearity."],
    () => [`熵模型 f_ψ 也是同样大小的 MLP。它只看同一张网格里 12 个已解码的邻居，输出 Laplace 分布的中心和宽度；把分布在每个取整区间上积分，就得到每个整数值的${term("probability-model", "概率")}，${term("entropy-coding", "熵编码")}按它读写比特。它不跨网格取上下文，所以 7 张网格可以同时解码，同一张网格里的各行也能错开起步、斜着推进（称为“波前”顺序）。`, `The entropy model f_ψ is an MLP of the same size. It looks only at 12 already-decoded neighbours in the same grid and outputs the centre and width of a Laplace distribution. Integrating the distribution over each rounding interval gives the ${term("probability-model", "probability")} of each integer value, and ${term("entropy-coding")} reads and writes bits with it. It takes no context across grids, so all 7 grids can decode at the same time, and rows within a grid can start staggered and advance diagonally (a “wavefront” order).`],
    () => [`编码就是训练：对这一张图，同时调整潜变量和两个 MLP，让“${term("distortion", "失真")} + λ × 码率”最小（λ 越大越看重省比特）。注意：这里 λ 乘在码率上，与 Ballé、超先验页的写法相反，所以 λ 越大文件越小。取整（把实数变成最近的整数）几乎处处斜率为 0，梯度传不过去，所以训练时改为加上 [−0.5, 0.5] 内的均匀随机噪声来模拟它。原论文里一张 768×512 的图大约要 4 万次迭代、10 分钟左右。`, `Encoding is training: for this one image, adjust the latents and both MLPs together to minimise “${term("distortion")} + λ × rate” (a larger λ puts more weight on saving bits). Note: here λ multiplies the rate, the opposite of the Ballé and hyperprior pages, so a larger λ gives a smaller file. Rounding (snapping a real number to the nearest integer) has zero slope almost everywhere, so no gradient passes through it; training therefore imitates it by adding uniform random noise in [−0.5, 0.5]. In the original paper, a 768×512 image takes about 40,000 iterations, roughly 10 minutes.`],
    () => [`训练完后，两个 MLP 的权重（记作 θ 和 ψ）也要量化：两组权重各有自己的步长，从 0.1 到 0.00001 的候选里按率失真贪心挑选。量化后的权重按零均值的 Laplace 分布熵编码，和潜变量一起写进${term("bitstream", "码流")}。`, `After training, the MLP weights (written θ and ψ) are quantised too. Each set gets its own step size, picked greedily for rate-distortion from candidates between 0.1 and 0.00001. The quantised weights are entropy-coded under a zero-mean Laplace distribution and written into the ${term("bitstream")} together with the latents.`],
  ],
  tradeoff: () => [
    `代价从解码端搬到了编码端。每张图都要单独做一次梯度下降优化，原论文里 768×512 的图约需 4 万次迭代、10 分钟左右。不过优化可以随时停下：论文报告不到 100 次迭代（1.5 秒）就比 JPEG 省约 20% 的比特。发送 MLP 权重本身也要${term("bit", "比特")}，在低码率时可接近总码率的 20%，所以原版在低码率处较弱；它在较高码率时才接近 HEVC（论文测的是参考软件 HM）。在 Kodak 测试集上，680 MAC/px 的版本比 Ballé 超先验平均多用约 7% 的比特（而超先验的解码要贵约 100 倍）；把复杂度提到 2500 MAC/px，差距缩小到 3% 以内。论文在 arXiv 第一版里报告的是约 2000 个参数、每像素 2500 次乘法，从 2023 年 2 月的第二版起降到 629 和 680，ICCV 正式版也是这个数。之后追上 VVC 又花了好几个版本：3.3/3.4 版对 VVC 参考软件 VTM 19 的 BD-rate 在 CLIC2020（专业组高分辨率照片测试集）上约为 −2%，在 Kodak（24 张 768×512 的经典测试照片）上仍是 +3.4% 到 +4.5%（BD-rate 见图注：相同画质下平均多用或少用的比特百分比）。据项目网站，即使是 5.0.1 版，在 Kodak 上仍比 MLIC++（一种很强的学习型自编码器编解码器）多用 10.2% 的比特，在 CLIC2020 上大致持平（+0.5%）。此外，自回归熵解码在同一张网格内部仍是串行的，只能靠多网格并行和波前顺序缓解。`,
    `The cost moves from the decoder to the encoder. Every image needs its own gradient-descent optimisation; in the original paper a 768×512 image takes about 40,000 iterations, roughly 10 minutes. The optimisation can stop early, though: the paper reports that after fewer than 100 iterations (1.5 s) it already uses about 20% fewer bits than JPEG. Sending the MLP weights also costs ${term("bit", "bits")}, approaching 20% of the total rate at low bitrates, so the original is weaker at low rates; it gets close to HEVC (measured with the reference software HM) only at higher rates. On the Kodak test set, the 680 MAC/px version needs on average about 7% more bits than Ballé's hyperprior (whose decoder costs about 100 times more); raising the cost to 2,500 MAC/px brings the gap under 3%. The first arXiv version reported about 2,000 parameters and 2,500 multiplications per pixel; from the second version (February 2023) on, and in the ICCV paper, this is 629 and 680. Catching up with VVC took several more releases. Versions 3.3/3.4 reach about −2% BD-rate against the VVC reference software VTM 19 on CLIC2020 professional (a test set of high-resolution photos), but still +3.4% to +4.5% on Kodak (24 classic 768×512 test photos); as in the caption, BD-rate is the average percentage of bits saved or added at the same quality. According to the project website, even version 5.0.1 still needs 10.2% more bits on Kodak than MLIC++, a strong learned autoencoder codec, while it is roughly level on CLIC2020 (+0.5%). Finally, autoregressive entropy decoding is still serial inside each grid; decoding grids in parallel and rows in wavefront order only eases this.`,
  ],
  legacy: [
    "COOL-CHIC 开启了 Orange（法国电信运营商）研究团队一条“低复杂度、过拟合”的编解码器路线，代码在 GitHub 上开源。MMSP 2023 的版本 COOL-CHICv2（Leguay 等）在每像素约 2300 次乘法下，比此前的过拟合方法省 14% 的比特。Blard 等人（2024）报告，标准配置约 2000 MAC/px 时与 VVC 相当，缩小到 300 MAC/px 仍胜过 HEVC。同年的视频版（DCC 2024）总共约 800 个参数、每像素 900 次乘法，率失真接近更早的 AVC（H.264）标准。Cool-chic 5.0（arXiv 2605.02726，2026）加入了跨特征的熵建模和更快的编码。其摘要称：比 H.266/VVC 省 11% 的码率（正文说明这是在 CLIC2020 上；Kodak 上的收益小得多，项目网站给出 5.0.1 版在两者上分别为 −11.6% 和 −3.9%），解码复杂度低 250 倍却与很强的自编码器方法 MLIC++ 相当，并且所需编码迭代次数只有其他过拟合方法的十分之一。它的主要配置约为每像素 2000 次乘法；论文报告只需 1 万次迭代就能对 VVC 达到 −6.5%，而 LotteryCodec、MORIC 等方法要 11 万次才有相近效果。另一方面，Google DeepMind 的 <a class=\"text-link\" href=\"#method/c3-2024\">C3</a>（CVPR 2024）在摘要中明确说自己建立在 COOL-CHIC 之上，而 Cool-chic 5.0 又反过来沿用了 C3 的余弦学习率调度，以及“先软取整加噪声、再真取整”的训练思路（但噪声改用高斯分布，并重新调了各项超参数）。LotteryCodec、MORIC 等后来的过拟合编解码器则是 5.0 论文的对比对象。",
    "COOL-CHIC started a line of low-complexity overfitted codecs from the research team at Orange (the French telecom operator), released as open source on GitHub. The MMSP 2023 version, COOL-CHICv2 (Leguay et al.), saves 14% of the bits compared with earlier overfitted codecs at about 2,300 multiplications per pixel. Blard et al. (2024) report that the standard configuration, at about 2,000 MAC/px, is comparable to VVC, and that shrinking it to 300 MAC/px still beats HEVC. The video version of the same year (DCC 2024) has about 800 parameters in total and 900 multiplications per pixel, with rate-distortion close to the older AVC (H.264) standard. Cool-chic 5.0 (arXiv 2605.02726, 2026) adds entropy modelling across features and faster encoding. Its abstract claims 11% less rate than H.266/VVC (on CLIC2020, as the body of the paper shows; the gain on Kodak is much smaller, and the project website lists −11.6% and −3.9% respectively for version 5.0.1), performance competitive with the strong autoencoder method MLIC++ at 250× lower decoding complexity, and 10× fewer encoding iterations than other overfitted codecs. Its main configuration costs about 2,000 multiplications per pixel. The paper reports −6.5% against VVC after only 10,000 iterations, where LotteryCodec and MORIC need 110,000 for similar results. On another branch, Google DeepMind's <a class=\"text-link\" href=\"#method/c3-2024\">C3</a> (CVPR 2024) states in its abstract that it builds on COOL-CHIC, and Cool-chic 5.0 in turn adopts C3's cosine learning-rate schedule and its “soft-round with noise, then true rounding” training approach (though with Gaussian instead of Kumaraswamy noise and retuned hyperparameters). Later overfitted codecs such as LotteryCodec and MORIC appear as baselines in the 5.0 paper.",
  ],
  modules: ["learned", "entropy", "quantization", "arithmetic"],
});


defineEntry("c3-2024", {
  short: ["按图拟合追上 VVC", "Fitting matches VVC"],
  parentNotes: {
    "cool-chic-2023": () => [
      `整体结构几乎原样沿用 <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a>：每张图单独拟合几层不同分辨率的潜变量网格、一个小的自回归熵网络和一个小的合成网络，三者一起放进码流。C3 改的是“怎么拟合”：沿用 COOL-CHIC 的两阶段优化，但换了取整的近似方法和噪声，加了退火日程，再调了几处网络细节。论文报告，在 CLIC2020 上，C3 比 COOL-CHICv2（即 MMSP 2023 版）少用 22.2% 的比特（同等画质下）。`,
      `It keeps the <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a> architecture almost unchanged: for each image it fits a few latent grids at different resolutions, a small autoregressive entropy network and a small synthesis network, and all three go into the bitstream. What C3 changes is how the fitting is done: it keeps COOL-CHIC's two-stage optimization but uses a different stand-in for rounding and a different noise, adds annealing schedules, and adjusts a few network details. The paper reports that on CLIC2020, C3 needs 22.2% fewer bits than COOL-CHICv2 (the MMSP 2023 version) at the same quality.`,
    ],
  },
  hook: [
    "几乎不改结构，只把“按图训练小网络”的训练方法做细，就让极便宜的解码器在大尺寸图像上追平了最新的传统编码标准 VVC。",
    "With the structure almost unchanged, a more careful way of fitting a tiny network to each image let a very cheap decoder match the newest classical coding standard, VVC, on large images.",
  ],
  problem: () => [
    `主流的学习型${term("codec", "编解码器")}先在大量图片上训练一个大网络，再拿它压所有图片。要达到 VVC 的水平，这种解码器往往很重。VVC（H.266）是目前最新的传统视频编码标准，它的参考软件叫 VTM，常被当作图像压缩的强基准。衡量解码有多重，常用 MAC/像素：每个像素平均要做多少次“乘一次再加一次”（multiply-accumulate，MAC）。另一条路是按图过拟合：<a class="text-link" href="#method/coin-2021">COIN</a> 和 <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a> 为每张图单独训练一个很小的网络，解码很便宜（据 C3 论文，COOL-CHICv2（即 MMSP 2023 版，Leguay 等）约每像素 2300 次 MAC），但压缩效果仍落后于最新的传统编码器 VTM（据 C3 论文，COOL-CHICv2 已经超过 BPG/HEVC）。问题是：这条便宜的路能不能追上 VVC，还能不能用到视频上？`,
    `Mainstream learned ${term("codec", "codecs")} train one big network on many images and then use it for every image. To reach VVC-level quality, such decoders tend to be heavy. VVC (H.266) is the newest classical video-coding standard; its reference software, VTM, is a common strong baseline for image compression too. Decoder cost is often measured in MACs per pixel: how many multiply-accumulate operations (one multiply plus one add) are needed per pixel on average. The other route is per-image overfitting. <a class="text-link" href="#method/coin-2021">COIN</a> and <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a> train a tiny network for each image separately, so decoding is cheap (about 2,300 MACs per pixel for COOL-CHICv2, the MMSP 2023 version by Leguay et al., according to the C3 paper), but their compression still trailed the newest classical codec, VTM (per the C3 paper, COOL-CHICv2 already beat BPG/HEVC). The question was whether this cheap route could catch up with VVC, and whether it could work for video too.`,
  ],
  idea: () => [
    `C3（Kim、Bauer、Theis、Schwarz、Dupont，Google DeepMind，CVPR 2024）的回答是：结构不用大改，要改的是训练过程。拟合时最麻烦的一步是${term("quantization", "量化")}，也就是把${term("latent", "潜变量")}取整。取整的梯度几乎处处为 0，网络学不动，所以训练时要用一个能求导的“替身”。C3 的替身是<b>软取整</b>：一个光滑的取整函数，带一个“温度”参数，温度高时几乎不取整，温度低时几乎就是真取整。两次软取整之间还要加一份 <b>Kumaraswamy 噪声</b>。这是一种落在宽度为 1 的区间里、形状可调的随机噪声：开始时集中在中间，后来逐渐变成均匀噪声。温度和噪声形状都随训练慢慢调整，这叫<b>退火</b>。论文做了<b>消融实验</b>（每次去掉一项改动，看效果变差多少），测试图来自 Kodak（24 张 768×512 的经典测试照片）；结果是去掉软取整代价最大。另有一个可选的自适应版：每张图试几种网络设置，保留最好的。比较压缩效果常用 <b>BD-rate</b>：在同等画质下，平均要多用或少用百分之几的比特，负数表示更省。作者报告，在 CLIC2020（专业组高分辨率照片测试集）上，C3 相对 VTM 的 BD-rate 是 +1.4%，自适应版是 −2.0%，而解码不到每像素 3000 次 MAC。`,
    `The answer of C3 (Kim, Bauer, Theis, Schwarz, Dupont, Google DeepMind, CVPR 2024) is that the structure can stay; the training needs to change. The hardest step during fitting is ${term("quantization")}, that is, rounding the ${term("latent", "latents")}. Rounding has zero gradient almost everywhere, so the network cannot learn through it, and training needs a differentiable stand-in. C3's stand-in is <b>soft-rounding</b>: a smooth rounding function with a “temperature”. At high temperature it barely rounds; at low temperature it is almost true rounding. Between soft-rounding steps it adds <b>Kumaraswamy noise</b>, a random noise on an interval of width 1 whose shape can be tuned: it starts peaked in the middle and slowly becomes uniform. Both the temperature and the noise shape are changed gradually during training, which is called <b>annealing</b>. The paper runs an <b>ablation</b> (remove one change at a time and see how much worse the result gets) on Kodak, a classic set of 24 photos of 768×512 pixels; removing soft-rounding hurts the most. An optional adaptive version tries several network settings per image and keeps the best. Compression is compared with <b>BD-rate</b>: the average percentage of extra or saved bits at equal quality, where negative means fewer bits. The authors report that on CLIC2020 professional, a test set of high-resolution photos, C3's BD-rate against VTM is +1.4%, and −2.0% for the adaptive version, with decoding under 3000 MACs per pixel.`,
  ],
  figure: () => {
    const bars = [
      [L("软取整", "soft-rounding"), 22.18],
      [L("Kumaraswamy 噪声", "Kumaraswamy noise"), 3.90],
      ["GELU", 3.27],
      [L("平移 log 尺度", "shifted log-scale"), 0.87],
      [L("自适应学习率", "adaptive lr"), 0.68],
      [L("量化步长 < 1", "step size < 1"), 0.40],
    ];
    let ab = "";
    bars.forEach(([name, v], k) => {
      const y = 240 + k * 18, w = Math.max(2, v * 7.2);
      ab += fig.text(8, y + 10, name, "fig-small", "start") +
        fig.box(124, y, w, 12, "", k === 0 ? "fig-box-warn" : "fig-box-muted") +
        fig.text(124 + w + 4, y + 10, v.toFixed(2) + "%", "fig-small", "start");
    });
    const sx = 360, scale = 260 / 2925;
    const wE = 1889 * scale, wU = 48 * scale, wS = 978 * scale;
    return figSvg(640, 364,
      fig.text(8, 16, L("每张图单独拟合一个小模型（结构沿用 COOL-CHIC）", "A tiny model fitted to each image (structure from COOL-CHIC)"), "fig-small fig-strong", "start") +
      // multi-resolution grids
      fig.box(16, 32, 52, 52, "", "fig-box-blue") +
      fig.box(76, 40, 36, 36, "", "fig-box-blue") +
      fig.box(118, 48, 20, 20, "", "fig-box-blue") +
      fig.text(77, 100, L("多分辨率潜变量网格", "multi-res latent grids"), "fig-small") +
      fig.arrow(140, 58, 158, 58) +
      // quantize
      fig.box(160, 40, 120, 36, L("量化（取整）", "quantize"), "fig-box-accent") +
      fig.text(220, 94, L("C3：软取整 +", "C3: soft-rounding +"), "fig-small fig-accent-text") +
      fig.text(220, 110, L("Kumaraswamy 噪声", "Kumaraswamy noise"), "fig-small fig-accent-text") +
      fig.text(220, 126, L("两者都逐步退火", "both annealed"), "fig-small fig-accent-text") +
      fig.arrow(280, 58, 304, 58) +
      // synthesis
      fig.box(306, 40, 160, 36, L("上采样 + 合成网络", "upsample + synthesis")) +
      fig.arrow(466, 58, 482, 58) +
      fig.box(484, 40, 80, 36, L("重建图像", "image")) +
      // entropy branch
      fig.path("M292 58 V148") +
      fig.arrow(292, 148, 304, 148) +
      fig.box(306, 130, 160, 36, L("自回归熵网络", "entropy network")) +
      fig.arrow(466, 148, 482, 148) +
      fig.box(484, 130, 80, 36, L("比特", "bits"), "fig-box-blue") +
      fig.text(386, 182, L("网络权重也写进码流", "network weights go into the file too"), "fig-small fig-muted-text") +
      fig.text(8, 200, L("自适应版（C3 adaptive）：每张 CLIC 图用 6 种设置各拟合一遍，保留最好的", "C3 adaptive: fit each CLIC image with 6 settings, keep the best"), "fig-small", "start") +
      fig.line(8, 210, 632, 210, "fig-dashed") +
      // ablation
      fig.text(8, 228, L("去掉某一项后 BD-rate 变差多少（Kodak）", "BD-rate penalty when a part is removed (Kodak)"), "fig-small fig-strong", "start") +
      ab +
      // MACs
      fig.text(sx, 228, L("解码计算量（CLIC，MAC/像素）", "Decoding cost (CLIC, MACs per pixel)"), "fig-small fig-strong", "start") +
      fig.box(sx, 244, wE, 20, "", "fig-box-accent") +
      fig.box(sx + wE, 244, wU, 20, "", "fig-box-muted") +
      fig.box(sx + wE + wU, 244, wS, 20, "", "fig-box-blue") +
      fig.text(sx, 280, L("熵网络 1889", "entropy 1889"), "fig-small", "start") +
      fig.text(sx + 260, 280, L("合成 978", "synthesis 978"), "fig-small", "end") +
      fig.text(sx, 296, L("中间细条：上采样 48", "thin middle bar: upsampling 48"), "fig-small fig-muted-text", "start") +
      fig.text(sx, 318, L("合计 2925 MAC/像素", "total 2925 MACs per pixel"), "fig-small fig-strong", "start") +
      fig.text(sx, 336, L("CPU 解码 768×512 的图：< 100 ms", "CPU decode of a 768×512 image: < 100 ms"), "fig-small", "start") +
      fig.text(sx, 352, L("（不含区间解码那一步）", "(range decoding not included)"), "fig-small fig-muted-text", "start"),
      L("C3 的结构、各改动的作用和解码计算量", "C3's structure, what each change is worth, and its decoding cost"));
  },
  caption: [
    "上半部分：C3 为每张图拟合三样东西：几层不同分辨率的潜变量网格（蓝色方块）、一个合成网络（把网格上采样后变回图像）和一个自回归熵网络（预测每个潜变量的概率，决定要花多少比特）。绿色的量化步骤是 C3 主要改动的地方。左下：论文在 Kodak 上的消融实验，每一行是去掉一项改动后 BD-rate 增加多少，数字越大说明这一项越重要；软取整（浅橙色条）远比其他项重要。右下：在 CLIC2020 上解码每个像素要做的乘加次数（MAC），绿色段是熵网络，蓝色段是合成网络，中间极细的一段是上采样；这是所用设置中的最大值，合计不到 3000（论文表 7 的三项相加是 2915，比它给出的合计 2925 少 10，这里照录）。",
    "Top: for each image C3 fits three things: a few latent grids at different resolutions (blue squares), a synthesis network (which upsamples the grids and turns them back into an image) and an autoregressive entropy network (which predicts each latent's probability and so decides how many bits it costs). The green quantization step is where most of C3's changes sit. Bottom left: the paper's Kodak ablation; each row shows how much BD-rate rises when one change is removed, so a larger number means a more important change. Soft-rounding (light orange bar) matters far more than the rest. Bottom right: the multiply-accumulate operations (MACs) per pixel needed to decode on CLIC2020; the green segment is the entropy network, the blue one the synthesis network, and the very thin middle one upsampling. These are the maximum over the settings used, and the total is under 3000 (the three parts in the paper's Table 7 add up to 2915, 10 less than the 2925 it prints as the total; we copy both as printed).",
  ],
  how: [
    () => [`编码就是训练。对一张图，先把潜变量网格全部初始化为 0，再用梯度下降把它们和两个小网络一起调整，目标是让“${term("distortion", "失真")} + λ × 比特数”最小。λ 是一个权重，调大它就更看重省比特。这就是${term("rate-distortion", "率失真")}权衡。`, `Encoding is training. For one image, start with the latent grids at zero, use gradient descent to adjust them and both small networks together, and minimize “${term("distortion")} + λ × bits”. λ is a weight; a larger λ favors fewer bits. This is the ${term("rate-distortion")} trade-off.`],
    ["第一阶段：用“软取整 → 加 Kumaraswamy 噪声 → 再软取整”代替真取整，温度和噪声形状都按日程退火，学习率按余弦曲线逐渐下降。论文设的上限是 10 万步。", "Stage 1: replace true rounding with “soft-round, add Kumaraswamy noise, soft-round again”, anneal both the temperature and the noise shape on a schedule, and let the learning rate fall along a cosine curve. The paper sets a cap of 100k steps."],
    ["第二阶段：换成真取整再微调，上限 1 万步。取整的梯度用温度极低的软取整来估计，而不是 COOL-CHIC 那样直接把梯度原样穿过取整（直通估计）。损失不再下降时，自动调低学习率。", "Stage 2: switch to true rounding and fine-tune, with a cap of 10k steps. The gradient through rounding is estimated with very-low-temperature soft-rounding, instead of passing it straight through the rounding as COOL-CHIC does (the straight-through estimator). When the loss stops improving, the learning rate is lowered automatically."],
    () => [`几处小改：取整的步长小于 1，也就是潜变量落在比整数更密的格点上；网络里的激活函数（每层之后的非线性函数）从 ReLU（负数变 0）换成更平滑的 GELU；熵网络为每个潜变量预测分布的宽度，它输出的是宽度的对数（log 尺度），C3 先给它加一个固定平移再取指数。最后，潜变量按熵网络给出的概率做${term("entropy-coding", "熵编码")}，与量化后的网络权重一起写进文件。`, `Small tweaks: the rounding step size is below 1, so latents sit on a grid finer than the integers; the activation function (the nonlinearity after each layer) changes from ReLU (which sets negatives to 0) to the smoother GELU; and the entropy network, which predicts the width of each latent's distribution as a logarithm (the log-scale), adds a fixed shift to it before taking the exponential. Finally the latents are ${term("entropy-coding", "entropy-coded")} with the entropy network's probabilities and stored in the file together with the quantized network weights.`],
    ["视频：把二维网格和卷积换成三维（多了时间轴），把视频切成小块，每块单独拟合；熵网络的上下文可以看前一帧，看的范围在编码时学出来。论文报告，在 UVG（常用的高清测试视频集）上，它与 VCT（Video Compression Transformer，一种预先训练好的大型学习型视频编码器）效果相当，而解码约每像素 4400 次 MAC，不到 VCT 的千分之一。", "Video: 2D grids and convolutions become 3D (adding a time axis), the video is cut into patches and each patch is fitted separately, and the entropy network's context can look at the previous frame, over a window learned during encoding. The paper reports that on UVG, a common set of high-definition test videos, it matches VCT (Video Compression Transformer, a large pre-trained learned video codec) while decoding at about 4400 MACs per pixel, less than 0.1% of VCT's."],
  ],
  tradeoff: [
    "解码很便宜，编码却很贵：每张图、每段视频都要从头跑一次梯度下降。按论文给出的每千步耗时（一块 V100 显卡上，CLIC 中最大的 1370×2048 图约 21.5–48 秒，768×512 的 Kodak 图约 3.9–7.1 秒）粗算，如果跑满 11 万步，用一种设置编码，最大的 CLIC 图要大约 40–90 分钟，Kodak 图要大约 7–13 分钟；作者在附录中也提到，约 2–3 万步就已接近默认效果，并强调他们没有为编码速度做优化。自适应版还要把这个时间乘以试的设置数（CLIC 6 种，Kodak 12 种，视频每块 9 种）。收益本身也不大：相对 VTM 只是从 +1.4% 到 −2.0%；论文说在 Kodak 小图上相对 VTM 要稍差一些。视频上它与 VCT 相当，但压缩效果仍落后于 HiNeRV（另一种按视频拟合网络的方法）和 MIMT（一种学习型视频编码器）；不过 HiNeRV 解码要每像素 8.7 万到 120 万次 MAC。",
    "Decoding is cheap, but encoding is expensive: every image and every video runs gradient descent from scratch. A rough estimate from the paper's per-1k-step timings (on one V100 GPU, about 21.5–48 seconds for the largest CLIC image, 1370×2048, and 3.9–7.1 seconds for a 768×512 Kodak image) gives, per setting and for the full 110k steps, about 40–90 minutes for the largest CLIC image and about 7–13 minutes for a Kodak image. The authors note in an appendix that about 20–30k steps already come close to the default result, and they stress that they did not optimize for encoding speed. The adaptive version multiplies this by the number of settings tried (6 for CLIC, 12 for Kodak, 9 per video patch). The gain itself is small: from +1.4% to −2.0% against VTM, and the paper says C3 does slightly worse relative to VTM on the small Kodak images. On video it matches VCT but still trails HiNeRV (another method that fits a network to each video) and MIMT (a learned video codec) in compression; HiNeRV, however, needs 87k to 1.2M MACs per pixel to decode.",
  ],
  legacy: [
    "C3 说明了一件事：解码只要每像素几千次乘加的按图过拟合编码器，可以在高分辨率图像上追平 VVC 的参考编码器。这让“极低复杂度的神经解码器”成了一个可信的目标。它的退火软取整和 Kumaraswamy 噪声，以及三维潜变量的视频扩展，看起来成了后续 COOL-CHIC/C3 类方法的常用参照，也让如何缩短编码时间成为一个突出的问题（这是本站的解读，未逐一核对）。代码已公开：github.com/google-deepmind/c3_neural_compression。",
    "C3 showed that an overfitted per-image codec whose decoder needs only a few thousand multiply-accumulates per pixel can match the VVC reference encoder on high-resolution images. That made very-low-complexity neural decoding a credible goal. Its annealed soft-rounding and Kumaraswamy noise, and its 3D-latent video extension, appear to have become a common reference point for later COOL-CHIC/C3-style methods, and they made cutting the encoding time a prominent open problem (this is the site's reading and has not been checked source by source). The code is public at github.com/google-deepmind/c3_neural_compression.",
  ],
  modules: ["learned", "quantization", "entropy", "arithmetic"],
});


defineEntry("gaussianimage-2024", {
  short: ["二维高斯拼图像", "2D Gaussian images"],
  parentNotes: {
    "coin-2021": () => [
      `沿用 COIN 的思路：不训练一个通用编码器，而是为每一张图单独拟合一个表示，再把这个表示的参数压缩后存下来。不同的是，COIN 的表示是一个小型神经网络（多层感知机，MLP），GaussianImage 把它换成了一堆显式的二维高斯，每个高斯只有 8 个数。`,
      `It keeps COIN's approach: instead of training one general encoder, fit a separate representation to each image, then compress that representation's parameters and store them. The difference is that COIN's representation is a small neural network (a multilayer perceptron, MLP), while GaussianImage replaces it with a set of explicit 2D Gaussians, each described by only 8 numbers.`,
    ],
  },
  hook: [
    "不用神经网络，用几万个彩色椭圆斑点叠出一张图，解码极快。",
    "Instead of a neural network, stack up tens of thousands of coloured elliptical blobs to form an image, and decode it very fast.",
  ],
  problem: () => [
    `<a class="text-link" href="#method/coin-2021">COIN</a> 一类方法把图像存成一个“隐式神经表示”（INR）：一个小${term("neural-network", "神经网络")}，输入像素坐标 (x, y)，输出这个位置的颜色。<a class="text-link" href="#method/siren-2020">SIREN</a>（用正弦函数作激活的网络）、WIRE（用小波形状激活函数的网络）、I-NGP（Instant-NGP，用多分辨率查找表加速的网络）、NeuRBF（用径向基函数，即以某点为中心向外衰减的函数，搭成的网络）都属于这一类。它们画质可以很高，但为一张图拟合网络要花很长时间，还要占很多显存（GPU，即图形处理器上的内存），难以放到低端设备上。</p><p>用 INR 做压缩时，解码也慢：解码器要对每个像素跑一遍网络。论文的表 2 里，COIN 在 DIV2K 数据集上的解码速度只有每秒 166 帧和 94 帧（两个码率点，即压缩到两种不同文件大小的设定；FPS 即每秒能画出的图像数）。`,
    `Methods like <a class="text-link" href="#method/coin-2021">COIN</a> store an image as an "implicit neural representation" (INR): a small ${term("neural-network")} that takes a pixel coordinate (x, y) and outputs the colour there. <a class="text-link" href="#method/siren-2020">SIREN</a> (a network with sine activations), WIRE (a network with wavelet-shaped activations), I-NGP (Instant-NGP, a network sped up by multi-resolution lookup tables) and NeuRBF (a network built from radial basis functions, i.e. functions that fade outward from a centre point) are all of this kind. They can reach high quality, but fitting the network to one image takes a long time and a lot of GPU memory (memory on the graphics processor), which keeps them off low-end devices.</p><p>When an INR is used for compression, decoding is slow too: the decoder has to run the network once for every pixel. In the paper's Table 2, COIN decodes only 166 and 94 frames per second on the DIV2K dataset (at two rate points, i.e. two settings for how small the file is; FPS, frames per second, is how many images can be drawn each second).`,
  ],
  idea: () => [
    `把图像看成许多个半透明的彩色椭圆斑点叠加而成。每个斑点是一个二维高斯：中心最浓，向外按钟形曲线变淡。一个高斯只要 8 个数：中心位置 μ（2 个数）；形状 l（3 个数，决定椭圆的长短轴和倾斜方向）；加权颜色 c′（3 个数，即红绿蓝颜色已经乘上了不透明度）。三维场景里的同类方法叫 3D 高斯泼溅（3D Gaussian Splatting，3DGS），它的每个高斯有 59 个数。</p><p>画一个像素时，把所有覆盖它的高斯的贡献直接<b>相加</b>。加法与顺序无关，所以不需要 3DGS 那样先按远近排序、再从前往后一层层做透明混合。这一步可以在 GPU 上大规模并行，速度很快。再把这些参数${term("quantization", "量化")}并压缩，这套表示就变成了一个图像${term("codec", "编解码器")}。论文最终版摘要报告，解码速度约为每秒 2000 帧；标题和早期版本写的是 1000 帧。`,
    `Think of the image as many semi-transparent coloured elliptical blobs laid on top of each other. Each blob is a 2D Gaussian: strongest at its centre, fading outward along a bell curve. One Gaussian needs only 8 numbers: a centre position μ (2 numbers); a shape l (3 numbers that set the ellipse's long axis, short axis and tilt); and a weighted colour c′ (3 numbers: the red, green and blue colour already multiplied by an opacity). The related 3D method, 3D Gaussian Splatting (3DGS), uses 59 numbers per Gaussian.</p><p>To draw a pixel, the contributions of all Gaussians that cover it are simply <b>added up</b>. A sum does not depend on order, so there is no need, as in 3DGS, to sort by depth first and then blend transparent layers from front to back. This step runs massively in parallel on a GPU and is very fast. ${term("quantization", "Quantizing")} and compressing these parameters turns the representation into an image ${term("codec")}. The final version of the paper's abstract reports decoding at about 2000 FPS; the title and an earlier version say 1000 FPS.`,
  ],
  figure: () => {
    const ell = (cx, cy, rx, ry, a, cls) => '<ellipse class="fig-box ' + cls + '" cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill-opacity="0.55" transform="rotate(' + a + " " + cx + " " + cy + ')"/>';
    // Kodak Table 1: fitting time (s) vs rendering FPS, both on log scales.
    const px = t => 370 + (Math.log10(t) - 2) / 2.3 * 250;
    const py = f => 200 - (Math.log10(f) - 1) / 2.5 * 160;
    const dot = (t, f, cls, r = 5) => fig.circle(px(t).toFixed(1), py(f).toFixed(1), r, cls);
    const bar = (y, label, v, cls) => fig.text(416, y + 10, label, "fig-small", "end") +
      fig.box(420, y, Math.max(2, v / 1971 * 150).toFixed(1), 12, "", cls) +
      fig.text(424 + Math.max(2, v / 1971 * 150), y + 10, String(v), "fig-small fig-muted-text", "start");
    return figSvg(640, 350,
      // Top left: the image as a sum of Gaussians.
      fig.text(8, 14, L("图像 ≈ 许多彩色椭圆斑点之和", "image ≈ a sum of coloured blobs"), "fig-small fig-strong", "start") +
      '<rect class="fig-box fig-dash" x="8" y="24" width="140" height="130" rx="6"/>' +
      ell(40, 50, 26, 12, 20, "fig-box-blue") +
      ell(110, 48, 30, 10, -15, "fig-box-warn") +
      ell(36, 118, 22, 18, 0, "fig-box-warn") +
      ell(112, 122, 26, 14, 35, "fig-box-blue") +
      ell(60, 132, 30, 8, -10, "fig-box-muted") +
      ell(80, 88, 36, 14, -30, "fig-box-accent") +
      fig.circle(80, 88, 2.5, "fig-box-dark") +
      fig.arrow(112, 74, 154, 52) +
      fig.text(160, 40, L("一个高斯 = 8 个数", "one Gaussian = 8 numbers"), "fig-small fig-strong", "start") +
      fig.text(160, 62, L("μ：中心位置（2）", "μ: centre position (2)"), "fig-small", "start") +
      fig.text(160, 80, L("l：形状（3）", "l: shape (3)"), "fig-small", "start") +
      fig.text(172, 96, L("协方差 Σ = L Lᵀ", "covariance Σ = L Lᵀ"), "fig-small fig-muted-text", "start") +
      fig.text(160, 116, L("c′：加权颜色（3）", "c′: weighted colour (3)"), "fig-small", "start") +
      fig.text(172, 132, L("= 颜色 × 不透明度", "= colour × opacity"), "fig-small fig-muted-text", "start") +
      fig.text(160, 150, L("3DGS 每个高斯 59 个数", "3DGS: 59 per Gaussian"), "fig-small fig-accent-text", "start") +
      // Bottom left: sort-and-blend vs plain sum.
      fig.line(8, 168, 312, 168, "fig-dashed") +
      fig.text(8, 186, L("3DGS：要排序", "3DGS: needs sorting"), "fig-small fig-strong", "start") +
      fig.box(8, 196, 120, 26, "", "fig-box-muted") +
      fig.text(68, 213, L("按远近排序", "sort by depth"), "fig-small") +
      fig.arrow(128, 209, 146, 209) +
      fig.box(148, 196, 120, 26, "", "fig-box-muted") +
      fig.text(208, 213, L("逐层透明混合", "α-blend in order"), "fig-small") +
      fig.arrow(268, 209, 286, 209) +
      fig.box(290, 199, 20, 20, "", "fig-box-dark") +
      fig.text(300, 192, L("像素", "pixel"), "fig-small fig-muted-text") +
      fig.text(8, 244, L("GaussianImage：直接相加", "GaussianImage: just add"), "fig-small fig-strong", "start") +
      fig.box(8, 254, 120, 26, "", "fig-box-blue") +
      fig.text(68, 271, L("任意顺序", "any order"), "fig-small") +
      fig.arrow(128, 267, 146, 267) +
      fig.box(148, 254, 120, 26, "", "fig-box-accent") +
      fig.text(208, 271, L("把贡献相加", "add contributions"), "fig-small") +
      fig.arrow(268, 267, 286, 267) +
      fig.box(290, 257, 20, 20, "", "fig-box-dark") +
      fig.text(300, 250, L("像素", "pixel"), "fig-small fig-muted-text") +
      fig.text(8, 300, "Cᵢ = Σₙ c′ₙ · exp(−σₙ)", "fig-small fig-strong", "start") +
      fig.text(8, 318, L("σₙ：按形状缩放的距离平方的一半", "σₙ: half the shape-scaled squared distance"), "fig-small fig-muted-text", "start") +
      fig.text(8, 336, L("加法与顺序无关，所以不用排序", "a sum ignores order, so no sorting"), "fig-small fig-muted-text", "start") +
      // Divider.
      fig.line(322, 8, 322, 342, "fig-dashed") +
      // Right top: scatter of fitting time vs rendering FPS (Kodak, Table 1).
      fig.text(332, 14, L("Kodak 图像表示（论文表 1）", "Kodak, representation (Table 1)"), "fig-small fig-strong", "start") +
      fig.line(365, 205, 625, 205) + fig.line(365, 205, 365, 34) +
      fig.text(360, 38, "FPS", "fig-small fig-muted-text", "end") +
      fig.text(360, 204, "10", "fig-small fig-muted-text", "end") +
      fig.text(360, 140, "100", "fig-small fig-muted-text", "end") +
      fig.text(360, 76, "1000", "fig-small fig-muted-text", "end") +
      fig.text(px(100), 220, "100", "fig-small fig-muted-text") +
      fig.text(px(1000), 220, "1000", "fig-small fig-muted-text") +
      fig.text(px(10000), 220, "10⁴", "fig-small fig-muted-text") +
      fig.text(495, 238, L("拟合时间（秒，对数刻度）", "fitting time (s, log scale)"), "fig-small fig-muted-text") +
      dot(14339, 11, "fig-box-blue") + fig.text(597, 194, "WIRE", "fig-small", "end") +
      dot(6582, 29, "fig-box-blue") + fig.text(576, 174, "SIREN", "fig-small", "start") +
      dot(992, 663, "fig-box-blue") + fig.text(486, 88, "NeuRBF", "fig-small", "start") +
      dot(491, 1297, "fig-box-blue") + fig.text(452, 63, "I-NGP", "fig-small", "start") +
      dot(340, 859, "fig-box-warn") + fig.text(420, 81, "3DGS", "fig-small", "end") +
      dot(107, 2092, "fig-box-accent", 6) + fig.text(380, 45, "GaussianImage", "fig-small fig-strong", "start") +
      // Right bottom: codec decoding speed on DIV2K (Table 2, low rate).
      fig.text(332, 260, L("DIV2K 编解码：解码 FPS（低码率，表 2）", "DIV2K codec: decoding FPS (low rate)"), "fig-small fig-strong", "start") +
      bar(268, "GaussianImage", 1971, "fig-box-accent") +
      bar(286, "JPEG", 615, "fig-box-muted") +
      bar(304, "COIN", 166, "fig-box-blue") +
      bar(322, "Ballé 2018", 16, "fig-box-blue"),
      L("GaussianImage：用二维高斯相加画图，以及它的拟合时间、渲染速度和解码速度", "GaussianImage: drawing an image by adding 2D Gaussians, with its fitting time, rendering speed and decoding speed"));
  },
  caption: [
    "左上：虚线框是一张图，里面的每个彩色椭圆是一个二维高斯；高亮的那个标出了它的 8 个数（中心 μ、形状 l、加权颜色 c′）。左下：3DGS 画一个像素前要按远近排序再逐层混合；GaussianImage 把所有高斯的贡献直接相加。黑色小方块代表要画的那个像素。公式中的 σₙ 是像素到第 n 个高斯中心、按椭圆形状缩放后的距离平方的一半；σₙ 越大，这个高斯对该像素的贡献越小。右上：论文表 1 在 Kodak 数据集上的结果，横轴是为一张图拟合表示所需的秒数，纵轴是每秒能渲染多少次，两轴都是对数刻度；越靠左上越好。蓝点是隐式神经表示（INR），橙点是 3DGS，绿点是 GaussianImage。右下：论文表 2 在 DIV2K 上作为编解码器时的解码速度（低码率点）；Ballé 2018 指 Ballé 等人的<a class='text-link' href='#method/hyperprior'>超先验</a>学习型编解码器。注意右侧只比速度，不比压缩率；而且硬件不同：学习型方法在 V100 显卡上跑，JPEG 只用一个 CPU 线程。",
    "Top left: the dashed frame is an image, and each coloured ellipse in it is one 2D Gaussian; the highlighted one lists its 8 numbers (centre μ, shape l, weighted colour c′). Bottom left: before drawing a pixel, 3DGS sorts by depth and blends layer by layer; GaussianImage simply adds the contributions of all Gaussians. The small black square is the pixel being drawn. In the formula, σₙ is half the squared distance from the pixel to the n-th Gaussian's centre, scaled by the ellipse's shape; the larger σₙ, the less that Gaussian adds to the pixel. Top right: the paper's Table 1 on the Kodak dataset; the horizontal axis is the seconds needed to fit a representation to one image, the vertical axis is how many times per second it can be rendered, both on log scales; up and to the left is better. Blue dots are implicit neural representations (INRs), the orange dot is 3DGS, and the green dot is GaussianImage. Bottom right: decoding speed when used as a codec on DIV2K (paper's Table 2, low-rate point); Ballé 2018 is the learned <a class='text-link' href='#method/hyperprior'>hyperprior</a> codec of Ballé et al. Note that the right side compares speed only, not compression, and that the hardware differs: the learned methods run on a V100 GPU, JPEG on a single CPU thread.",
  ],
  how: [
    [
      "设定一组高斯（数量事先固定；论文的消融实验用 3 万个，表 1 的 56 万个参数相当于 7 万个）。每个高斯存 μ（2 个数）、l（3 个数）、c′（3 个数）。协方差矩阵 Σ 是一个 2×2 矩阵，决定椭圆的大小、长短轴和朝向。l 存的是它的 Cholesky 分解：把 Σ 写成 L Lᵀ，其中 L 是一个下三角 2×2 矩阵，正好有 3 个数。这样无论 l 取什么值，Σ 都是合法的协方差矩阵（半正定），训练时不会算出无效的形状。",
      "Set up a fixed number of Gaussians (the paper's ablations use 30,000; the 560,000 parameters in its Table 1 correspond to 70,000). Each one stores μ (2 numbers), l (3 numbers) and c′ (3 numbers). The covariance matrix Σ is a 2×2 matrix that sets the ellipse's size, axes and orientation. l stores its Cholesky factor: Σ is written as L Lᵀ, where L is a lower-triangular 2×2 matrix with exactly 3 numbers. Whatever values l takes, Σ is a valid covariance matrix (positive semi-definite), so training never produces an invalid shape.",
    ],
    [
      "渲染：对每个像素 i，算出 σₙ，即它到第 n 个高斯中心、按形状缩放后的距离平方的一半，再把 c′ₙ·exp(−σₙ) 全部加起来，得到颜色 Cᵢ。负责光栅化（把图形转换成像素）的程序改编自 3DGS 的光栅化，基于开源库 gsplat，并用自写的 CUDA（英伟达 GPU 编程接口）内核实现。",
      "Rendering: for each pixel i, compute σₙ, half the shape-scaled squared distance from the pixel to the n-th Gaussian's centre, then add up c′ₙ·exp(−σₙ) over all Gaussians to get the colour Cᵢ. The rasterizer (the code that turns shapes into pixels) is adapted from 3DGS rasterization, built on the open-source gsplat library with custom CUDA kernels (CUDA is NVIDIA's GPU programming interface).",
    ],
    () => [
      `拟合：用梯度下降调整所有高斯的参数，让渲染结果接近原图。损失是 L2 损失，即${term("mse", "均方误差")}这一类逐像素误差；用 Adan 优化器（一种改进的梯度下降算法）跑 50,000 步，学习率从 0.001 开始，每 20,000 步减半。3DGS 中自动增删高斯的步骤（自适应密度控制）被去掉了。`,
      `Fitting: gradient descent adjusts all Gaussian parameters so the rendering matches the original. The loss is an L2 loss, a pixel-error measure of the ${term("mse", "mean squared error")} kind. The Adan optimizer (an improved gradient-descent algorithm) runs 50,000 steps, with a learning rate starting at 0.001 and halved every 20,000 steps. 3DGS's step that adds and removes Gaussians automatically (adaptive density control) is dropped.`,
    ],
    () => [
      `变成编解码器：先按上一步拟合，再做“量化感知微调”，也就是在训练中模拟量化误差，让参数提前适应。位置用 16 位浮点数存。形状 l 用 6 ${term("bit", "比特")}量化，缩放和偏移是学出来的、所有高斯共用。颜色用残差矢量量化：矢量量化是把一组数换成一张小表（码本）里最接近那一项的编号；残差版本分两级，第二级专门编码第一级留下的${term("residual", "残差")}。每级码本只有 8 项，用 K-means 聚类初始化。`,
      `Turning it into a codec: first fit as above, then run quantization-aware fine-tuning, which simulates the quantization error during training so the parameters adapt to it in advance. Positions are stored as 16-bit floats. The shape l is quantized to 6 ${term("bit", "bits")}, with a learned scale and offset shared by all Gaussians. Colour uses residual vector quantization: vector quantization replaces a group of numbers by the index of the closest entry in a small table (a codebook); the residual version has two stages, and the second stage codes only the ${term("residual")} the first stage left behind. Each codebook has just 8 entries, initialized by K-means clustering.`,
    ],
    [
      "可选：论文还试了部分 <a class=\"text-link\" href=\"#method/bits-back\">bits-back 编码</a>。高斯的排列顺序本身不携带信息，bits-back 可以把这部分“白占”的比特省回来。作者称这只是初步的概念验证，速度很慢，不属于快速解码的那条流程。",
      "Optional: the paper also tries partial <a class=\"text-link\" href=\"#method/bits-back\">bits-back coding</a>. The order in which the Gaussians are listed carries no information, and bits-back coding can win back the bits that this order would otherwise waste. The authors call it a preliminary proof of concept; it is slow and not part of the fast-decoding pipeline.",
    ],
  ],
  tradeoff: () => [
    `GaussianImage 赢在速度和内存，不在压缩率。在 Kodak 上，它拟合一张图约 107 秒，渲染约每秒 2092 次，占用 419 MiB（约 440 兆字节）显存；I-NGP 要约 491 秒、1525 MiB，WIRE 要约 14,339 秒。不过画质并非全面领先：3DGS 的 MS-SSIM（多尺度结构相似度，一种比较局部结构的画质分数）略高（0.9991 对 0.9985）。作为编解码器，在 DIV2K 上它的 PSNR（峰值信噪比，按像素误差算的画质分数，单位分贝 dB）只和 COIN 相当（与 COIN++ 的比较只在 Kodak 上做，也是相当），MS-SSIM 则明显高于 COIN。同样的表 2 里，<a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> 用更少的 ${term("bpp", "bpp（每像素比特数）")}，PSNR 和 MS-SSIM 都更高（低码率时 27.28 dB 对 25.66 dB）；Ballé 等人 2018 年的学习型编解码器（<a class="text-link" href="#method/hyperprior">超先验</a>）在低码率时达到 28.75 dB；高码率时连 JPEG 的 PSNR 也比它高。编码端仍是逐图优化：单是拟合表示，每张图就要约 107 到 121 秒，表 2 里作为编解码器的编码速度约为每秒 0.004–0.005 张，即每张图 200 多秒。高斯数量固定，不会随图像内容自动增减。bits-back 带来的增益只存在于那个很慢的验证版本里。`,
    `GaussianImage wins on speed and memory, not on compression. On Kodak it fits an image in about 107 s, renders about 2092 times per second and uses 419 MiB (about 440 megabytes) of GPU memory; I-NGP needs about 491 s and 1525 MiB, and WIRE about 14,339 s. Quality is not ahead everywhere, though: 3DGS has a slightly higher MS-SSIM (multi-scale structural similarity, a quality score that compares local structure), 0.9991 against 0.9985. As a codec on DIV2K, its PSNR (peak signal-to-noise ratio, a quality score based on pixel error, in decibels, dB) is only on par with COIN (COIN++ was compared only on Kodak, also on par), although its MS-SSIM is clearly higher than COIN's. In the same Table 2, <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> uses fewer ${term("bpp", "bpp (bits per pixel)")} and scores higher on both PSNR and MS-SSIM (27.28 dB against 25.66 dB at the low rate); the 2018 learned <a class="text-link" href="#method/hyperprior">hyperprior</a> codec of Ballé et al. reaches 28.75 dB at the low rate; and at the high rate even JPEG has a higher PSNR. Encoding is still per-image optimization: fitting the representation alone takes about 107 to 121 s per image, and Table 2 lists a codec encoding speed of about 0.004–0.005 images per second, that is, over 200 s per image. The number of Gaussians is fixed and does not adapt to the content. The gain from bits-back coding exists only in the slow proof-of-concept version.`,
  ],
  legacy: [
    "这篇论文让“二维高斯泼溅”成为隐式神经表示之外一种实用的显式选择，可以用来表示和压缩图像。它还说明，3DGS 那套为三维场景写的 GPU 光栅化工具（通过 gsplat）可以直接拿来处理二维信号，并换来极快的解码。此后出现了一系列用高斯表示和压缩图像、视频的工作；具体哪些后续论文直接继承了它，本页没有逐一核实。与它同属“逐图拟合”路线、但更看重压缩率的方法，可以对照 <a class=\"text-link\" href=\"#method/cool-chic-2023\">Cool-chic</a> 和 <a class=\"text-link\" href=\"#method/c3-2024\">C3</a>。",
    "This paper made 2D Gaussian splatting a practical explicit alternative to implicit neural representations for representing and compressing images. It also showed that the GPU rasterization machinery written for 3D scenes in 3DGS (via gsplat) can be reused for 2D signals, with very fast decoding as the reward. A line of Gaussian-based image and video representation and compression work followed; which later papers build on it directly has not been checked one by one here. For per-image fitted methods that put more weight on compression efficiency, compare <a class=\"text-link\" href=\"#method/cool-chic-2023\">Cool-chic</a> and <a class=\"text-link\" href=\"#method/c3-2024\">C3</a>.",
  ],
  modules: ["quantization", "learned", "entropy"],
});


defineEntry("elic-2022", {
  short: ["ELIC 快且超 VVC", "ELIC beats VVC"],
  parentNotes: {
    "minnen-2018": () => [
      `沿用 Minnen 2018 的整体框架：编码网络 + 超先验 + 上下文模型，由它们一起给出每个潜变量的均值和宽度。ELIC 改掉的正是它的弱点：那个逐个位置的串行上下文。ELIC 把它换成“按通道分组 + 组内棋盘格”，解码可以在图形处理器上并行。`,
      `It keeps the overall frame of Minnen 2018: an encoder network, a hyperprior and a context model that together give the mean and width of every latent. What ELIC changes is that model's weak point, the serial context that goes one position at a time. ELIC replaces it with “channel groups + a checkerboard inside each group”, so decoding can run in parallel on a graphics processor.`,
    ],
  },
  hook: [
    "把潜变量的通道分成大小不等的五组，组内用棋盘格两遍解码：压缩率超过 VVC，解码也够快。",
    "Split the latent channels into five groups of unequal size and decode each group in two checkerboard passes: better compression than VVC, and fast enough to use.",
  ],
  problem: () => [
    `学习型编码器把图像变成一个三维的${term("latent", "潜变量")}数组：宽 × 高 × 通道，每个通道是一层数字。<a class="text-link" href="#method/minnen-2018">Minnen 2018</a> 除了${term("hyperprior", "超先验")}（先传一小段关于潜变量的概括信息），还用一个${term("context-model", "上下文模型")}，根据已经解码的邻居来猜下一个值，这样做省比特，但它是${term("autoregressive-model", "自回归")}的：一次只能解一个位置。Cheng 等人（CVPR 2020；CVPR 是计算机视觉的主要年会）在此基础上换上更灵活的分布和注意力模块（一种让网络自己决定重点看哪些位置的结构），据他们的摘要，这是第一个在 PSNR（峰值信噪比，衡量逐像素误差）上与 VVC 相当的学习型方法。VVC（Versatile Video Coding，又名 H.266）是 2020 年定稿的视频编码标准，用来压单张图时是当时最强的传统编码器之一。可是这类串行模型很慢：按 ELIC 论文表 2，解码一张 Kodak 测试图（一个常用的 24 张照片测试集）要超过 1000 毫秒。`,
    `A learned codec turns an image into a three-dimensional array of ${term("latent", "latents")}: width × height × channels, where each channel is one layer of numbers. <a class="text-link" href="#method/minnen-2018">Minnen 2018</a> uses, besides a ${term("hyperprior")} (a short summary of the latents sent first), a ${term("context-model", "context model")} that guesses the next value from neighbors already decoded. This saves bits, but it is ${term("autoregressive-model", "autoregressive")}: only one position can be decoded at a time. Cheng et al. (CVPR 2020; CVPR is a major annual computer-vision conference) built on it with a more flexible distribution and attention modules (parts of a network that learn where to look). Their abstract presents it as the first learned method to match VVC in PSNR (peak signal-to-noise ratio, a measure of pixel-by-pixel error). VVC (Versatile Video Coding, also called H.266) is a video standard finalized in 2020; used on single images, it was among the strongest traditional codecs. But such serial models are slow. In Table 2 of the ELIC paper they take more than 1000 ms to decode one Kodak image (Kodak is a common test set of 24 photos).`,
  ],
  idea: () => [
    `已有两种并行办法，各有短板。<b>棋盘格上下文</b>（He 等，CVPR 2021）把潜变量的位置像棋盘一样分成黑白两类：先解黑格，再用黑格猜白格，只要两遍；作者报告解码快 40 倍以上，率失真表现（同样比特数下误差有多小）几乎不变。但在 ELIC 的表 2 中，并行版 Cheng2020 比串行版略差（相对 VVC +3.89% 对 +3.35%）。<b>按通道分组</b>（Minnen 与 Singh 2020）把 320 个通道等分成 10 组，每组以前面的组为条件；但它估计分布参数的部分很慢，65.75 毫秒的解码里占了 48.80 毫秒。ELIC 的出发点是一个观察：少数几个通道占了大部分能量（数值的平方和），而${term("entropy", "熵")}（编码所需的平均比特数）大致跟着能量走。在按通道条件编码时，排在前面的组会自然地承担最多的熵。于是 ELIC 把 320 个通道分成大小不等的五组：16、16、32、64、192。前面的组通道少，但每个通道信息多；后面的组通道多，但每个通道平均信息少。每组以前面所有组为条件（通道上下文），组内再用棋盘格（空间上下文）。两者合起来，论文称为空间-通道上下文模型（SCCTX）。`,
    `Two parallel options already existed, and each fell short. The <b>checkerboard context</b> (He et al., CVPR 2021) splits latent positions into two classes like the squares of a chessboard: decode the “black” squares first, then use them to guess the “white” ones, in just two passes. The authors report decoding more than 40 times faster with almost the same rate-distortion performance (how small the error is for a given number of bits). Still, in ELIC's Table 2 the parallel Cheng2020 is slightly worse than the serial one (+3.89% versus +3.35% against VVC). <b>Channel groups</b> (Minnen and Singh 2020) split the 320 channels into 10 equal groups, each conditioned on the groups before it. But the part that estimates the distribution parameters is slow: 48.80 of its 65.75 ms decode. ELIC starts from an observation. A few channels hold most of the energy (the sum of squared values), and the ${term("entropy")} (the average number of bits needed) roughly follows the energy. When channels are coded conditionally, the earliest groups end up carrying the most entropy. So ELIC splits the 320 channels into five groups of unequal size: 16, 16, 32, 64 and 192. The early groups have few channels, each carrying much information; the late groups have many channels, each carrying little on average. Each group is conditioned on all earlier groups (channel context), and inside each group a checkerboard is used (spatial context). The paper calls the combination the space-channel context model (SCCTX).`,
  ],
  figure: () => {
    const bx = 16, by = 100, bh = 28, sc = 0.875;
    const sizes = [16, 16, 32, 64, 192];
    const cls = ["fig-box-accent", "fig-box-accent", "fig-box-blue", "fig-box-blue", "fig-box-muted"];
    let x = bx, bar = "", arcs = "", labels = "", icons = "";
    const cx = [];
    sizes.forEach((n, k) => {
      const w = n * sc;
      bar += '<rect class="fig-box ' + cls[k] + '" x="' + x + '" y="' + by + '" width="' + w + '" height="' + bh + '"/>';
      cx.push(x + w / 2);
      x += w;
    });
    for (let k = 0; k < 4; k++) {
      const a = cx[k] + 2, b = cx[k + 1] - 2, top = by - 8 - Math.min(26, (b - a) / 4);
      arcs += '<path class="fig-arrow" d="M' + a + " " + (by - 2) + " Q" + ((a + b) / 2) + " " + top + " " + b + " " + (by - 2) + '" marker-end="url(#fig-head)"/>';
    }
    const lab = ["16", "16", "32", "64", L("192 = 320 − 128", "192 = 320 − 128")];
    lab.forEach((t, k) => { labels += fig.text(cx[k], k % 2 === 0 ? 142 : 155, t, "fig-small"); });
    cx.forEach(c => {
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++)
        icons += '<rect class="fig-box ' + ((i + j) % 2 === 0 ? "fig-box-blue" : "fig-box-warn") + '" x="' + (c - 5 + i * 5) + '" y="' + (163 + j * 5) + '" width="5" height="5"/>';
    });
    // right panel: Kodak BD-rate vs VVC against decode time (ELIC Table 2)
    const X = ms => 385 + Math.log10(ms / 15) / Math.log10(100 / 15) * 150;
    const Y = v => 40 + (44 - v) * (260 / 56);
    const SX = 575;
    const pt = (px, py, c) => fig.circle(px.toFixed(1), py.toFixed(1), 4, c);
    let plot = "";
    plot += '<rect class="fig-box fig-box-accent fig-dash" x="385" y="' + Y(0).toFixed(1) + '" width="150" height="' + (300 - Y(0)).toFixed(1) + '" style="opacity:0.35"/>';
    plot += fig.line(385, 40, 385, 300) + fig.line(385, 300, 545, 300) + fig.line(565, 300, 600, 300);
    [40, 20, 0, -10].forEach(v => { plot += fig.line(381, Y(v), 385, Y(v)) + fig.text(378, Y(v) + 4, (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v) + "%", "fig-small", "end"); });
    [20, 30, 50, 100].forEach(ms => { plot += fig.line(X(ms), 300, X(ms), 304) + fig.text(X(ms).toFixed(1), 314, String(ms), "fig-small"); });
    plot += fig.text(SX, 314, "&gt;1000", "fig-small") + fig.text(SX + 14, 328, L("串行", "serial"), "fig-small fig-muted-text");
    plot += fig.line(385, Y(0), 562, Y(0), "fig-dashed") + fig.text(390, Y(0) - 4, "VVC", "fig-small fig-strong", "start");
    // parallel models
    plot += pt(X(17.24), Y(40.85), "fig-box-blue") + fig.text(X(17.24) + 7, Y(40.85) + 4, "Ballé18", "fig-small", "start");
    plot += pt(X(24.52), Y(20.00), "fig-box-blue") + fig.text(X(24.52) + 7, Y(20.00) + 4, "Minnen18 P", "fig-small", "start");
    plot += pt(X(53.01), Y(3.89), "fig-box-blue") + fig.text(X(53.01) - 6, Y(3.89) - 6, "Cheng20 P", "fig-small", "end");
    plot += pt(X(65.75), Y(1.11), "fig-box-blue") + fig.text(X(65.75) + 7, Y(1.11) - 3, "Minnen20", "fig-small", "start");
    plot += pt(X(27.80), Y(-1.07), "fig-box-accent") + fig.text(X(27.80), Y(-1.07) + 15, "ELIC-sm", "fig-small fig-strong");
    plot += pt(X(49.16), Y(-7.88), "fig-box-accent") + fig.text(X(49.16) + 7, Y(-7.88) - 6, "ELIC", "fig-small fig-strong", "start");
    // serial models, all > 1000 ms
    [["Cheng20", 3.35], ["Minnen18", 14.92], ["Xie21", -0.54], ["Guo21", -7.02]].forEach(([n, v]) => {
      plot += pt(SX, Y(v), "fig-box-warn") + fig.text(SX + 7, Y(v) + 4, n, "fig-small", "start");
    });
    plot += fig.text(530, 296, L("并行且优于 VVC", "parallel and beats VVC"), "fig-small fig-accent-text", "end");
    return figSvg(640, 340,
      // left panel
      fig.text(8, 16, L("① 通道不均匀分组 + 组内棋盘格", "① Uneven channel groups + checkerboard"), "fig-small fig-strong", "start") +
      fig.path("M16 34 C40 58 80 62 296 66", "fig-dashed") +
      fig.text(110, 42, L("每个通道的熵（示意）", "entropy per channel (sketch)"), "fig-small fig-muted-text", "start") +
      arcs + bar + labels + icons +
      fig.text(8, 196, L("第 k 组以第 1…k−1 组为条件（通道上下文）", "group k is coded given groups 1…k−1"), "fig-small", "start") +
      fig.text(8, 212, L("组内：棋盘格两遍（蓝先，橙后）", "inside a group: checkerboard, 2 passes"), "fig-small", "start") +
      fig.text(8, 228, L("共 5 组；Minnen 2020 用 10 个等宽组", "5 groups; Minnen 2020 used 10 equal ones"), "fig-small", "start") +
      fig.text(8, 252, L("越靠前的组熵越大：这个顺序是", "Earlier groups carry more entropy: an order"), "fig-small fig-muted-text", "start") +
      fig.text(8, 268, L("按通道条件编码时自然出现的", "that channel-conditional coding induces"), "fig-small fig-muted-text", "start") +
      fig.line(316, 8, 316, 332, "fig-dashed") +
      // right panel
      fig.text(330, 16, L("② 速度与压缩率（论文表 2）", "② Speed vs compression (paper's Table 2)"), "fig-small fig-strong", "start") +
      fig.text(330, 32, L("Kodak 上相对 VVC 的 BD-rate（越低越好）", "BD-rate vs VVC on Kodak (lower is better)"), "fig-small fig-muted-text", "start") +
      plot +
      fig.text(460, 332, L("解码时间（毫秒，对数刻度）", "decode time (ms, log scale)"), "fig-small fig-muted-text"),
      L("左：ELIC 的五个通道组与组内棋盘格；右：各模型的 BD-rate 与解码时间", "Left: ELIC's five channel groups with a checkerboard inside each; right: BD-rate against decode time"));
  },
  caption: [
    "左：横条是 320 个潜变量通道，按比例画成五组（16、16、32、64、192）。上方的弧形箭头表示每组都以前面已解码的组为条件；虚线曲线示意每个通道的熵从左到右下降。每组下面的小棋盘表示组内分两遍解码：蓝格先解，橙格再用蓝格来猜。右：纵轴是在 Kodak 上相对 VVC 的 BD-rate（Bjøntegaard 差值码率：在同等 PSNR 下，比特数平均相差的百分比），负数表示比 VVC 省比特。VVC 用的是参考软件 VTM-12.1；横轴是论文报告的网络解码时间，对数刻度。蓝点是并行模型（P = 用棋盘格的并行版），橙点是串行模型，解码都超过 1000 毫秒，统一画在右侧一列。虚线是 VVC 的位置。左下的浅色区域是“并行且优于 VVC”，只有 ELIC 和 ELIC-sm 落在里面。",
    "Left: the bar is the 320 latent channels, drawn to scale as five groups (16, 16, 32, 64, 192). The arcs above show each group conditioned on the groups already decoded; the dashed curve sketches per-channel entropy falling from left to right. The small checkerboard under each group means two passes inside it: blue cells first, then orange cells guessed from the blue ones. Right: the vertical axis is BD-rate (Bjøntegaard delta rate: the average percentage difference in bits at equal PSNR) against VVC on Kodak; a negative number means fewer bits than VVC. VVC here is the reference software VTM-12.1. The horizontal axis is the paper's network decode time on a log scale. Blue dots are parallel models (P = the parallel checkerboard version); orange dots are serial models, which all take more than 1000 ms and are drawn in one column on the right. The dashed line is VVC. The shaded lower-left region is “parallel and beats VVC”; only ELIC and ELIC-sm fall in it.",
  ],
  how: [
    () => [
      `编码网络把图像变成 320 个通道的潜变量 y，超先验先发送一小段${term("side-information", "边信息")}。ELIC 的编码网络不再用早期常见的 GDN（一种专为图像压缩设计的归一化层），而是堆叠残差瓶颈块（输出 = 输入 + 一小段卷积的修正），并加入 Cheng 等人的注意力模块。`,
      `The encoder network turns the image into latents y with 320 channels, and the hyperprior sends a short piece of ${term("side-information")} first. ELIC's encoder no longer uses GDN (a normalization layer designed for image compression and common in early learned codecs). Instead it stacks residual bottleneck blocks (output = input + a small convolutional correction) and adds the attention modules of Cheng et al.`,
    ],
    [
      "把 320 个通道按顺序切成 16、16、32、64、192 五组。解码第 k 组时，前面 k−1 组已经全部解出，它们作为通道上下文。",
      "Cut the 320 channels, in order, into five groups of 16, 16, 32, 64 and 192. When group k is decoded, groups 1 to k−1 are already fully decoded and serve as its channel context.",
    ],
    [
      "在每组内部用棋盘格：先解一半位置（锚点），再用它们去猜另一半。一个按位置计算的汇合网络把空间上下文、通道上下文和超先验合在一起，给出每个潜变量高斯分布的均值和宽度，再交给熵编码器。整张图因此只需 5 组 × 2 遍，每一遍都在整张图上并行。",
      "Inside each group, use the checkerboard: decode half of the positions first (the anchors), then use them to guess the other half. A location-wise aggregation network combines the spatial context, the channel context and the hyperprior into the mean and width of each latent's Gaussian, which go to the entropy coder. The whole image therefore takes 5 groups × 2 passes, and each pass runs over the whole image in parallel.",
    ],
    () => [
      `训练目标是常见的${term("rate-distortion", "率失真")}折中：比特数 + λ × ${term("mse", "均方误差")}。作者用 8 个 λ 值得到 8 个模型，在 Kodak 上覆盖约 0.04–1.0 ${term("bpp", "bpp")}（每像素比特数）。训练数据是 ImageNet（一个大型公开照片库）里最大的 8000 张图；报告的模型训练 4000 轮，再以较小学习率多训 100 轮。`,
      `Training uses the usual ${term("rate-distortion")} trade-off: bits + λ × ${term("mse", "mean squared error")}. With 8 values of λ the authors get 8 models covering about 0.04–1.0 ${term("bpp")} (bits per pixel) on Kodak. The training data are the 8000 largest images in ImageNet (a large public photo collection); the reported models train for 4000 epochs (passes over the data), then 100 more at a lower learning rate.`,
    ],
    [
      "分组还带来两个副产品：只解前 4 组（128 个通道），再用一个另外训练的小网络，就能生成缩略预览；还没解到的组先填 0，就能做渐进式解码。另有一个瘦身版 ELIC-sm：去掉注意力模块、减少残差块，换取更快的速度。",
      "The grouping has two side benefits. Decoding only the first 4 groups (128 channels) is enough for a small, separately trained network to make a thumbnail preview. Filling the groups not yet decoded with 0 gives progressive decoding. There is also a slim variant, ELIC-sm, with the attention modules removed and fewer residual blocks, traded for speed.",
    ],
  ],
  tradeoff: [
    "按论文表 2，ELIC 在 Kodak 上相对 VVC 的 BD-rate 为 −7.88%，即同等 PSNR 下平均少用约 7.9% 的比特。它的网络编码/解码时间为 42.44/49.16 毫秒，略低于并行版 Cheng2020 的 45.43/53.01 毫秒。比较条件要看清：VVC 基准 VTM-12.1 的色彩格式为 YUV 4:4:4（亮度和两个色度分量都保持全分辨率），论文没有给出编码配置；其他论文常用 YUV 4:2:0 或 RGB 基准，数字不能直接互比。最终模型与 VVC 的对比在正文里只有 Kodak（在 CLIC Professional（CLIC 挑战赛专业组的高分辨率照片测试集）上，只给了“消融”模型的数字，即逐项去掉或替换某个部件来检验其作用的模型，例如 −14.51%）。计时是“网络总延迟”，补充材料写明用的是 NVIDIA TITAN Xp 图形处理器（GPU）；论文没有和 VVC 比速度，因为论文说传统编码器不能在 GPU 上运行。ELIC 快在跟串行模型和 10 组等宽模型（解码 65.75 毫秒）相比；它并不比只用超先验的 Ballé2018（17.24 毫秒）或并行版 Minnen2018（24.52 毫秒）快。ELIC-sm 解码 27.80 毫秒，代价是 BD-rate 只剩 −1.07%。串行的 Gao2021 压得更好（−10.94%），但据其作者报告每张图要超过 1 秒（Gao2021 未画在右图中；图里的 Guo21 是另一篇串行方法）。组的大小是人工选的，训练也很长。",
    "In the paper's Table 2, ELIC reaches a BD-rate of −7.88% against VVC on Kodak, that is, about 7.9% fewer bits on average at equal PSNR. Its network encode/decode time is 42.44/49.16 ms, slightly below the parallel Cheng2020 at 45.43/53.01 ms. Read the conditions carefully. The VVC anchor VTM-12.1 runs in YUV 4:4:4 (brightness and both color components kept at full resolution), and the paper gives no encoder configuration. Other papers often use YUV 4:2:0 or RGB anchors, so the numbers are not directly comparable. In the main text the final model is compared with VVC only on Kodak (on CLIC Professional, the high-resolution photo test set of the CLIC challenge's professional track, numbers are given only for ablation models, which remove or swap one part to test its effect, e.g. −14.51%). The timings are “total network latency”; the supplement gives the graphics processor (GPU) as an NVIDIA TITAN Xp, and VVC's speed is not compared because, the paper says, traditional codecs cannot run on a GPU. ELIC is fast compared with serial models and with the 10-equal-group model (65.75 ms decode). It is not faster than the hyperprior-only Ballé2018 (17.24 ms) or the parallel Minnen2018 (24.52 ms). ELIC-sm decodes in 27.80 ms, at the cost of a BD-rate of only −1.07%. The serial Gao2021 compresses better (−10.94%), but its authors report more than 1 second per image (Gao2021 is not in the right-hand plot; Guo21 there is a different serial model). The group sizes are chosen by hand, and training is long.",
  ],
  legacy: [
    "ELIC 和 Cheng2020、棋盘格上下文一起，标志着一次转向：从“不计代价地超过 VVC”变成“在图形处理器上以实用的速度超过 VVC”。“通道不均匀分组 × 组内棋盘格”的上下文模型后来常被当作默认的熵模型，ELIC 本身也成了实用学习型图像编码的常用基线，例如 <a class=\"text-link\" href=\"#method/tcm-2023\">TCM（2023）</a> 就把它列为主要对照之一（Kodak 上 −7.49%）。它也推动了用残差块代替 GDN 的做法。（这些影响是领域的一般情况，未逐条核对出处。）",
    "Together with Cheng2020 and the checkerboard context, ELIC marks a shift: from beating VVC at any cost to beating VVC at a speed that is practical on a GPU. Its context model, “uneven channel groups × a checkerboard inside each”, later became a common default entropy model, and ELIC itself became a standard baseline for practical learned image codecs; <a class=\"text-link\" href=\"#method/tcm-2023\">TCM (2023)</a>, for example, lists it among its main comparisons (−7.49% on Kodak). It also helped spread residual blocks in place of GDN. (These influence claims describe the field in general and were not checked source by source.)",
  ],
  modules: ["learned", "entropy", "arithmetic", "quantization"],
});


defineEntry("tcm-2023", {
  short: ["TCM 卷积+注意力", "TCM: CNN+attention"],
  parentNotes: {
    "elic-2022": () => [
      `与 ELIC 共用同一个思路：把${term("latent", "潜变量")}的通道切成几组，一组接一组地解码，前面解出的组和超先验一起帮助预测后面的组。两者都源自 Minnen 与 Singh（2020）的按通道分组模型；TCM 直接沿用后者，用 5 个等宽的组，并在每组的参数网络前加了窗口注意力模块 SWAtten。ELIC 也是 TCM 的主要对照之一：在 Kodak 测试集上，TCM 论文列出 ELIC 相对 VTM-12.1 的 BD-rate 为 −7.49%（ELIC 论文自己报告 −7.88%；两篇论文的数字略有不同），TCM 大模型为 −12.30%。`,
      `It shares one idea with ELIC: the channels of the ${term("latent", "latents")} are cut into groups that are decoded one after another, and earlier groups, together with the hyperprior, help predict later ones. Both come from the channel-wise model of Minnen and Singh (2020). TCM follows that model directly, with 5 equal groups, and puts a window-attention module, SWAtten, in front of each group's parameter networks. ELIC is also one of TCM's main baselines: on the Kodak test set, the TCM paper lists ELIC at −7.49% BD-rate against VTM-12.1 (ELIC's own paper reports −7.88%; the two papers differ slightly), and TCM's large model at −12.30%.`,
    ],
  },
  hook: [
    "每个网络块里，一半通道用卷积看局部细节，另一半用窗口注意力看更远处，两者并行再合并。",
    "In every block, half the channels use convolution for local detail and half use window attention to see further; the two run side by side and are merged.",
  ],
  problem: () => [
    `到 2022 年，学习型图像${term("codec", "编解码器")}大致有两种写法。一种用卷积${term("neural-network", "神经网络")}（CNN）：卷积每次只看一个小邻域（例如 3×3 个位置），擅长局部纹理，但看不远。另一种用 Transformer：它的核心是“注意力”，每个位置可以参考远处的位置，但计算更贵，对局部细节也不如卷积敏感。TCM 论文还指出，此前用于压缩的注意力模块要么很耗时，要么只抓到局部信息，要么让模型复杂很多。</p><p>问题是：能不能做一个网络块，同时干好这两件事，代价又可控，并让学习型编码器明显超过 VVC？VVC（Versatile Video Coding，2020 年定稿的视频编码标准）的帧内模式（每帧单独压缩）常被当作静态图像压缩的强对手；VTM 是它的官方参考软件，后面的版本号（如 VTM-12.1）指软件版本。比较时常用 BD-rate：在同样画质下，平均要多用或少用百分之多少的${term("bit", "比特")}，负数表示更省。本页的 BD-rate 都用 PSNR（峰值信噪比，数值越高说明和原图越接近）衡量画质。`,
    `By 2022, learned image ${term("codec", "codecs")} came in two styles. One used convolutional ${term("neural-network", "neural networks")} (CNNs): a convolution looks at only a small neighbourhood at a time (for example 3×3 positions), so it is good at local texture but cannot see far. The other used Transformers, whose core operation is “attention”: each position can draw on positions far away, but this costs more and is less sensitive to local detail than convolution. The TCM paper also says that earlier attention modules for compression were either slow, captured only local information, or added a lot of complexity.</p><p>The question was whether one network block could do both jobs at a controllable cost, and push a learned codec clearly past VVC. VVC (Versatile Video Coding, a video-coding standard finalised in 2020) has an intra mode, which compresses each frame on its own, and that mode is often used as a strong rival for still images. VTM is its official reference software; a suffix such as VTM-12.1 is the software version. Comparisons usually use BD-rate: the average percentage of ${term("bit", "bits")} saved or added at equal quality, where a negative number means savings. All BD-rates on this page measure quality with PSNR (peak signal-to-noise ratio; higher means closer to the original).`,
  ],
  idea: () => [
    `先用大白话说“注意力”：对每个位置，网络算出它和其他位置有多相似，再按相似程度给其他位置的特征加权平均。这样一处的纹理可以借用远处相似纹理的信息。如果每个位置都和整张图比，计算量会随像素数的平方增长。Swin Transformer 的办法是把特征图切成不重叠的小方窗（TCM 主干里是 8×8，超先验里是 4×4），只在窗内做注意力，计算量就只随图像大小线性增长。为了让信息跨过窗口边界，下一层把窗口网格平移半个窗口再算一次。</p><p>TCM（Transformer-CNN Mixture，Liu、Sun、Katto，CVPR 2023）的块很简单：把输入特征按通道均分两半，一半走残差卷积支路看局部（“残差”指支路的输出会加回它的输入，网络只需学习改动的部分），一半走 Swin 窗口注意力支路看更远。两条支路并行，最后拼接起来，用 1×1 卷积（只在单个位置上混合通道）融合，再加上跳连，也就是把块的输入直接加到输出上。这个块遍布编码器、解码器和${term("hyperprior", "超先验")}网络。熵模型是给每个潜变量估计概率、好让编码器按概率写出比特的那部分网络。TCM 的熵模型按通道分组${term("autoregressive-model", "自回归")}：分 5 组依次解码，每组用注意力模块 SWAtten 改进对均值和尺度的预测。作者报告，最大的模型在三个常用测试图集 Kodak、Tecnick 和 CLIC Professional（CLIC 挑战赛专业组的高分辨率照片验证集）上，相对 VTM-12.1 的 BD-rate 分别为 −12.30%、−13.71% 和 −11.85%。`,
    `First, attention in plain words: for each position, the network computes how similar it is to other positions, then takes a weighted average of their features, with more weight on the similar ones. Texture in one place can thus borrow from similar texture far away. If every position is compared with the whole image, the cost grows with the square of the number of pixels. Swin Transformer's fix is to cut the feature map into small non-overlapping square windows (8×8 in TCM's main path, 4×4 in its hyperprior) and run attention only inside each window, so the cost grows only linearly with image size. To let information cross window borders, the next layer shifts the window grid by half a window and runs again.</p><p>The TCM block (Transformer-CNN Mixture; Liu, Sun and Katto, CVPR 2023) is simple. Split the input features evenly by channel. One half goes through a residual convolution branch that sees local detail (“residual” means the branch's output is added back to its input, so the network only learns the change). The other half goes through a Swin window-attention branch that sees further. The two run in parallel, are concatenated, and are fused by a 1×1 convolution (which mixes channels at a single position). Finally a skip connection adds the block's input straight to its output. These blocks are placed throughout the encoder, the decoder and the ${term("hyperprior")} networks. The entropy model is the part of the network that estimates a probability for each latent, so the coder can write bits according to it. TCM's entropy model is channel-wise ${term("autoregressive-model", "autoregressive")}: 5 groups are decoded in turn, and in each group an attention module, SWAtten, improves the prediction of the mean and scale. The authors report BD-rates of −12.30%, −13.71% and −11.85% against VTM-12.1 for their largest model on three common test image sets, Kodak, Tecnick and CLIC Professional (the high-resolution photo validation set of the CLIC challenge's professional track).`,
  ],
  figure: () => {
    const px = v => 386 + (Math.log10(v) - 2) * 48;
    const py = v => 100 - v * 9;
    const tcm = [["S", 211.54e9 / 393216, -7.39], ["M", 415.20e9 / 393216, -9.65], ["L", 700.96e9 / 393216, -12.30]];
    let pts = "";
    tcm.forEach(([n, c, b]) => {
      pts += fig.circle(px(c), py(b), 4.5, "fig-box-accent") +
        fig.text(px(c) - 8, py(b) + 4, n + " " + b.toFixed(2).replace("-", "−") + "%", "fig-small", "end");
    });
    const ticks = [[1e3, "1k"], [1e4, "10k"], [1e5, "100k"], [1e6, "1M"]].map(([v, t]) =>
      fig.line(px(v), 236, px(v), 244) + fig.text(px(v), 256, t, "fig-small fig-muted-text")).join("");
    return figSvg(640, 340,
      // ---- Left: one TCM block ----
      fig.text(8, 14, L("一个 TCM 块：两条支路并行", "One TCM block: two branches in parallel"), "fig-small fig-strong", "start") +
      fig.box(8, 118, 36, 30, "F") +
      fig.arrow(44, 133, 56, 133) +
      fig.box(58, 118, 44, 30, "1×1") +
      fig.text(8, 172, L("均分通道", "split channels"), "fig-small fig-muted-text", "start") +
      fig.curve(102, 133, 128, 66) +
      fig.curve(102, 133, 148, 186) +
      fig.box(130, 46, 112, 40, L("残差 CNN", "residual CNN"), "fig-box-blue") +
      fig.text(186, 102, L("局部：3×3 邻域", "local 3×3 view"), "fig-small fig-muted-text") +
      fig.box(150, 150, 72, 72, "", "fig-box-blue") +
      fig.line(186, 150, 186, 222) + fig.line(150, 186, 222, 186) +
      fig.line(168, 150, 168, 222, "fig-dashed") + fig.line(204, 150, 204, 222, "fig-dashed") +
      fig.line(150, 168, 222, 168, "fig-dashed") + fig.line(150, 204, 222, 204, "fig-dashed") +
      fig.text(142, 202, L("Swin 窗口注意力", "Swin window attn"), "fig-small fig-strong", "end") +
      fig.text(142, 218, L("实线：8×8 窗口", "solid: 8×8 windows"), "fig-small", "end") +
      fig.text(142, 234, L("虚线：平移半个窗口", "dashed: half-shift"), "fig-small", "end") +
      fig.curve(242, 66, 262, 126) +
      fig.curve(222, 186, 262, 140) +
      fig.box(262, 118, 58, 30, L("拼接", "concat")) +
      fig.arrow(291, 148, 291, 170) +
      fig.box(262, 172, 58, 28, "1×1") +
      fig.arrow(291, 200, 291, 222) +
      fig.circle(291, 234, 11) +
      fig.text(291, 239, "+", "fig-strong") +
      fig.path("M26 118 V34 H334 V234", "fig-dashed") +
      fig.arrow(334, 234, 304, 234, "fig-dashed") +
      fig.text(300, 28, L("跳连", "skip"), "fig-small fig-muted-text") +
      fig.arrow(291, 245, 291, 268) +
      fig.text(291, 282, L("输出", "output"), "fig-small") +
      fig.text(8, 312, L("编码器、解码器、超先验里反复使用", "repeated in encoder, decoder, hyperprior"), "fig-small", "start") +
      fig.text(8, 328, L("熵模型：5 组通道 + SWAtten", "entropy model: 5 slices + SWAtten"), "fig-small fig-muted-text", "start") +
      fig.line(344, 8, 344, 332, "fig-dashed") +
      // ---- Right: compute vs BD-rate ----
      fig.text(356, 14, L("BD-rate（对 VTM，越低越好）", "BD-rate vs VTM (lower is better)"), "fig-small fig-strong", "start") +
      fig.arrow(386, 240, 630, 240) +
      fig.arrow(386, 240, 386, 24) +
      fig.line(386, 60, 626, 60, "fig-dashed") + fig.text(382, 64, "≈HEVC", "fig-small fig-muted-text", "end") +
      fig.text(436, 77, L("约 +50%（对 VTM，纵轴截断）", "≈ +50% vs VTM; axis broken"), "fig-small fig-muted-text", "start") +
      fig.line(379, 84, 393, 77) + fig.line(379, 90, 393, 83) +
      fig.line(386, 100, 626, 100, "fig-dashed") + fig.text(382, 104, "0%", "fig-small fig-muted-text", "end") +
      fig.text(382, 149, "−5%", "fig-small fig-muted-text", "end") +
      fig.text(382, 194, "−10%", "fig-small fig-muted-text", "end") +
      ticks +
      fig.text(508, 272, L("每像素计算量（对数刻度）", "compute per pixel (log scale)"), "fig-small") +
      fig.circle(px(680), 60, 4.5, "fig-box-warn") +
      fig.text(420, 46, L("Cool-chic v1：680 次乘法/像素", "Cool-chic v1: 680 mult/px"), "fig-small", "start") +
      fig.circle(px(2900), 100, 4.5, "fig-box-warn") +
      fig.text(465, 118, L("C3：< 3k MAC/像素", "C3: < 3k MAC/px"), "fig-small", "start") +
      fig.text(465, 132, L("≈ VTM（CLIC2020）", "≈ VTM (CLIC2020)"), "fig-small fig-muted-text", "start") +
      fig.text(578, 152, "TCM", "fig-small fig-strong") +
      pts +
      fig.text(356, 296, L("TCM 横坐标：GFLOPs ÷ Kodak 像素，约值", "TCM x: GFLOPs ÷ Kodak pixels (approx.)"), "fig-small fig-muted-text", "start") +
      fig.text(356, 312, L("单位不同：FLOPs / MAC / 乘法次数", "units differ: FLOPs / MACs / mults"), "fig-small fig-muted-text", "start") +
      fig.text(356, 328, L("TCM 对 VTM-12.1；纵向位置仅示意", "TCM vs VTM-12.1; others placed roughly"), "fig-small fig-muted-text", "start"),
      L("左：TCM 块的两条并行支路；右：每像素计算量与 BD-rate 的粗略对比", "Left: the two parallel branches of a TCM block; right: a rough comparison of compute per pixel and BD-rate"));
  },
  caption: [
    "左半部分是一个 TCM 块。输入特征 F 先经过 1×1 卷积，再按通道均分成两半：上面一半走残差卷积支路，只看 3×3 的小邻域；下面一半走 Swin 窗口注意力支路。蓝色方块里的实线把特征图切成窗口（实际是 8×8 个位置一个窗口），注意力只在窗内计算；虚线是下一层平移半个窗口后的网格，原来被边界隔开的位置这时落进了同一个窗口。两条支路的结果拼接后再过一次 1×1 卷积，最后与沿虚线绕过来的输入 F 相加（跳连）。右半部分横轴是每像素计算量（对数刻度，每格差 10 倍），纵轴是相对 VTM 的 BD-rate，越往下越省比特。TCM 的三个点（小、中、大三档模型）是论文表 1 的总 GFLOPs（十亿次浮点运算）除以 Kodak 图像像素数（768×512），这是本站自己算的约值，可能同时包含编码和解码。Cool-chic 和 C3 是“过拟合”编码器：为每张图单独训练一个很小的网络，再把网络的参数和它读取的少量潜变量一起写进文件。它们的计算量用每像素乘法次数或 MAC（一次乘法加一次加法）计。它们的位置只按论文的定性说法放置：Cool-chic v1 接近 HEVC（比 VVC 早一代的标准），C3 在 CLIC2020 上与 VTM 相当。“≈HEVC”这条线上方的纵轴已截断，位置仅示意：Cool-chic v1 比 Ballé 超先验约差 7%，而 ELIC 页显示超先验相对 VVC 约 +41%，粗算下来它实际在约 +50% 处（1.41 × 1.07 ≈ 1.51）。三者的计算量单位并不相同（FLOPs 与 MAC 不同，只是粗算），所以图只说明数量级：两边大约相差 2.3 到 3.4 个数量级。MLIC++ 未画出：它的计算量只能从 Cool-chic 5.0 论文“低 250 倍”的说法推算（约 50 万 MAC/像素，见 Cool-chic 页）。",
    "The left half is one TCM block. The input features F pass through a 1×1 convolution and are split evenly by channel. The upper half goes through a residual convolution branch that sees only a 3×3 neighbourhood; the lower half goes through a Swin window-attention branch. In the blue square, the solid lines cut the feature map into windows (in the real model each window is 8×8 positions), and attention is computed only inside a window. The dashed lines are the next layer's grid, shifted by half a window, so positions that a border used to separate now share a window. The two results are concatenated, passed through another 1×1 convolution, and added to the input F that loops around along the dashed path (the skip connection). In the right half, the horizontal axis is compute per pixel (log scale, each tick 10× the last) and the vertical axis is BD-rate against VTM; lower means fewer bits. The three TCM points (Small, Medium and Large models) are the total GFLOPs (billions of floating-point operations) from the paper's Table 1 divided by the number of pixels in a Kodak image (768×512). This division is this site's own approximation, and the figure may cover encoding and decoding together. Cool-chic and C3 are “overfitted” codecs: they train a tiny network for each image and store its weights, together with the few latents it reads, as the compressed file. Their compute is counted in multiplications or MACs (one multiply plus one add) per pixel. They are placed only from their papers' qualitative statements: Cool-chic v1 is close to HEVC (the standard one generation before VVC), and C3 matches VTM on CLIC2020. The vertical axis is broken above the “≈HEVC” line, so that position is only a sketch: Cool-chic v1 is about 7% worse than the Ballé hyperprior, which the ELIC page shows at about +41% against VVC, so a rough estimate puts it near +50% (1.41 × 1.07 ≈ 1.51). The three use different units of compute, so the plot shows orders of magnitude only: roughly 2.3 to 3.4 orders of magnitude apart (FLOPs vs MACs, so only rough). MLIC++ is not plotted: its cost can only be inferred from the Cool-chic 5.0 paper's “250× lower” claim (about 500k MACs/px; see the Cool-chic page).",
  ],
  how: [
    ["TCM 块：输入 F 经过 1×1 卷积（C 个通道），均分成两份各 C/2 个通道；一份过残差块，一份过 Swin Transformer 块，两者并行；拼接后再过 1×1 卷积，并加上从 F 直接连过来的跳连。每个 TCM 块分两段，第一段用普通窗口注意力，第二段用平移窗口注意力。", "TCM block: the input F goes through a 1×1 convolution (C channels) and is split evenly into two parts of C/2 channels. One part goes through a residual block and the other through Swin Transformer blocks, in parallel. The results are concatenated, passed through another 1×1 convolution, and added to a skip connection straight from F. Each TCM block has two stages: the first uses plain window attention and the second uses shifted-window attention."],
    () => [`主干网络沿用 Cheng 等人（2020）的结构：编码器里是一串带步长的残差块（每块把分辨率减半），解码器里是一串上采样残差块。除了最后一层，每个这样的块后面都接一个 TCM 块；超先验网络里也加了 TCM 块。窗口大小在主干里是 8，在超先验里是 4。潜变量 y 有 320 个通道，超先验的摘要 z 有 192 个通道。`, `The main networks follow Cheng et al. (2020): the encoder is a chain of strided residual blocks (each halves the resolution) and the decoder a chain of upsampling residual blocks. Except at the last layer, each such block is followed by a TCM block, and TCM blocks are added to the hyperprior networks too. The window size is 8 in the main networks and 4 in the hyperprior. The latents y have 320 channels and the hyperprior summary z has 192.`],
    () => [`熵模型：沿用 Minnen 与 Singh（2020）的按通道分组${term("context-model", "上下文模型")}，组数从 10 减到 5。每组在预测均值和尺度的参数网络之前放一个 SWAtten 模块：它是基于 Swin 窗口的注意力，先把输入通道压缩到 128 个，算完再展开回去，以减少参数。均值和尺度描述每个潜变量的${term("probability-model", "概率分布")}，${term("arithmetic-coding", "算术编码")}按这个分布写入比特。每组还有一个“潜变量残差预测”模块，用来补回取整造成的误差。`, `Entropy model: a channel-wise ${term("context-model", "context model")} after Minnen and Singh (2020), with the number of groups cut from 10 to 5. In each group, a SWAtten module sits in front of the parameter networks that predict the mean and scale. It is Swin-window attention that first squeezes its input to 128 channels and expands them again afterwards, to save parameters. The mean and scale describe each latent's ${term("probability-model", "probability distribution")}, and ${term("arithmetic-coding")} writes the bits according to it. Each group also has a “latent residual prediction” module that helps undo the error caused by rounding.`],
    () => [`三档模型（小、中、大）把 TCM 的通道数 C 设为 128、192、256。训练用约 30 万张 ImageNet 图片，随机裁成 256×256 的小块，共 200 万步；目标是常见的“码率 + λ × ${term("distortion", "失真")}”，失真用 ${term("mse", "均方误差（MSE）")} 或 MS-SSIM（多尺度结构相似度）衡量，每个 λ 训练一个模型（λ 是权重，决定更看重省比特还是保画质）。`, `Three model sizes (Small, Medium, Large) set the TCM channel count C to 128, 192 and 256. Training uses about 300k ImageNet images, cut into random 256×256 crops, for 2M steps. The objective is the usual “rate + λ × ${term("distortion")}”, with distortion measured by ${term("mse", "mean squared error (MSE)")} or MS-SSIM (multi-scale structural similarity), and one model per λ (λ is a weight that sets how much quality matters relative to bits).`],
    ["后续工作 MLIC++（Jiang 等，2023）专攻熵模型：从三处取上下文，包括已解码的通道组、一个局部的棋盘格窗口注意力，以及一个“线性复杂度”的全局注意力。（注意力里，每个位置算出一个“查询”Q 去和其他位置的“键”K 比相似度，再按相似度对它们的“值”V 加权平均。）后者把 softmax（把分数变成权重的归一化函数）拆到查询和键两侧分别做，先算 softmax(K)ᵀV，计算量和显存因此只随分辨率线性增长。它报告在 Kodak 上相对 VTM-17.0 的 BD-rate 为 −13.39%。", "The follow-up MLIC++ (Jiang et al., 2023) focuses on the entropy model. It draws context from three places: already-decoded channel groups, a local checkerboard window attention, and a global attention with “linear complexity”. (In attention, each position's query Q is compared with every position's key K, and their values V are averaged with those similarity weights.) The latter splits the softmax (the normalization that turns scores into weights) into separate softmaxes over queries and keys and computes softmax(K)ᵀV first, so compute and GPU memory grow only linearly with resolution. It reports a BD-rate of −13.39% against VTM-17.0 on Kodak."],
  ],
  tradeoff: () => [
    `TCM 的提升靠的是很重的网络。大模型有 7589 万个参数，一张 Kodak 图约 701 GFLOPs（十亿次浮点运算），在 RTX 3090 显卡上解码一张图约 140 毫秒。粗算下来约每像素 180 万次运算；这个数可能同时包含编码和解码，单位也和 MAC（一次乘加）不完全相同，但和 Cool-chic v1（每像素 680 次乘法）、C3（每像素少于 3000 次 MAC）相比，仍大约相差两个半到三个半数量级（FLOPs 与 MAC 单位不同，只是粗算）。Cool-chic 和 C3 走的是反方向：解码器极小，代价是每张图都要花很长时间单独拟合编码。窗口注意力的计算量虽然随图像大小线性增长，显存仍涨得很快：MLIC++ 论文报告，在 A100 显卡上处理 3584×3584 的图，TCM 需要 45.95 GB 显存，MLIC++ 约 12.3 GB。TCM 为控制复杂度把通道组减到 5 组、把 SWAtten 压缩到 128 个通道，也让出了一点${term("rate-distortion", "率失真")}性能：不压缩的大模型能到 −12.54%（压缩后为 −12.30%），但参数约多一倍（1.6045 亿对 7589 万）。另外，基准会变：在 MLIC++ 论文里，TCM 对 VTM-17.0 的成绩是 Kodak 上 −10.14%，比它自己报告的小；MLIC++ 没有解释原因，换了更新的 VTM 版本可能是原因之一，但这是本站的推测。`,
    `TCM's gains come from heavy networks. The Large model has 75.89M parameters, needs about 701 GFLOPs (billions of floating-point operations) on a Kodak image, and takes about 140 ms to decode on an RTX 3090 graphics card. That works out to roughly 1.8 million operations per pixel. This figure may cover both encoding and decoding, and its unit is not exactly the same as a MAC (one multiply-add), but it is still roughly 2.5 to 3.5 orders of magnitude above Cool-chic v1 (680 multiplications per pixel) and C3 (fewer than 3k MACs per pixel) (FLOPs vs MACs, so only rough). Cool-chic and C3 go the opposite way: tiny decoders, paid for with a long fitting step for every image at encoding time. Window attention costs grow only linearly with image size, but memory still climbs fast: the MLIC++ paper reports that TCM needs 45.95 GB of GPU memory for a 3584×3584 image on an A100 card, against about 12.3 GB for MLIC++. To keep complexity down, TCM cut the channel groups to 5 and squeezed SWAtten to 128 channels, which gave up a little ${term("rate-distortion")} performance: the unsqueezed Large model reaches −12.54% instead of −12.30%, but has about twice the parameters (160.45M vs 75.89M). The baseline also moves: in the MLIC++ paper, TCM against VTM-17.0 scores −10.14% on Kodak, smaller than its own figure. MLIC++ does not say why; a newer VTM version is a likely reason, but that is this site's guess.`,
  ],
  legacy: [
    "TCM 的开源代码（LIC_TCM 仓库，作者说明这是核心代码与原版几乎相同的重新实现）成了学习型图像压缩里常用的强基线。它确立了两种做法：在每个网络块里让卷积支路和窗口注意力支路并行；把 Swin 式注意力放进按通道分组的熵模型。MLIC 和 MLIC++（2023）沿着熵模型这条线继续推进，同时利用通道、局部和全局三种上下文，并用线性注意力控制显存；在 MLIC++ 自己的对比中，它在三个测试集上对 VTM-17.0 的 BD-rate 都是最好的。另一方面，<a class=\"text-link\" href=\"#method/cool-chic-2023\">Cool-chic</a> 和 <a class=\"text-link\" href=\"#method/c3-2024\">C3</a> 这类过拟合编码器瞄准的是成本：用每像素几千次甚至更少的运算，达到 HEVC 到 VTM 的水平。把它们看作对 TCM 这类重型编码器的回应，是本站的编排角度，不是那些论文自己的说法。",
    "TCM's open-source code (the LIC_TCM repository, which its authors describe as a re-implementation whose core code is almost the same as the original) became a widely used strong baseline for learned image compression. It set two patterns: run a convolution branch and a window-attention branch in parallel inside every block, and put Swin-style attention into the channel-wise entropy model. MLIC and MLIC++ (2023) pushed the entropy-model side further, drawing on channel, local and global context at once and using linear attention to keep memory in check; in MLIC++'s own comparison it has the best BD-rate against VTM-17.0 on all three test sets. On the other side, overfitted codecs such as <a class=\"text-link\" href=\"#method/cool-chic-2023\">Cool-chic</a> and <a class=\"text-link\" href=\"#method/c3-2024\">C3</a> target cost, aiming for HEVC- to VTM-level results with a few thousand operations per pixel or fewer. Reading them as a response to heavy codecs like TCM is this site's framing, not a claim made in those papers.",
  ],
  modules: ["learned", "entropy", "arithmetic"],
});


defineEntry("cdc-2023", {
  short: ["条件扩散模型做解码器", "Diffusion decoders"],
  parentNotes: {
    hific: () => [
      `沿用 <a class="text-link" href="#method/hific">HiFiC</a> 的思路：码流只带图像的主要内容，细节纹理交给解码端“画”出来；并且有意在失真和真实感之间取舍（率–失真–感知）。不同之处是，负责“画”的不再是靠对抗训练的 GAN 生成器，而是一个条件扩散模型。HiFiC 也是这篇论文在感知指标上最主要的对照。`,
      `It keeps the approach of <a class="text-link" href="#method/hific">HiFiC</a>: the bitstream carries the main content of the image, and the decoder “draws” the fine texture; distortion is deliberately traded against realism (rate–distortion–perception). The difference is who does the drawing: not a GAN generator trained against a discriminator, but a conditional diffusion model. HiFiC is also the paper's main baseline on perceptual metrics.`,
    ],
    vae: () => [
      `从 <a class="text-link" href="#method/vae">VAE</a> 借来两样东西。其一是整体框架：编码器给出潜变量，码率由潜变量的${term("prior", "先验")}计算。其二是训练扩散模型所用的损失：去噪目标可以看成一种${term("elbo", "证据下界（ELBO）")}，也就是对数${term("likelihood", "似然")}的一个下界。论文把这一项当作失真度量来用。`,
      `It borrows two things from the <a class="text-link" href="#method/vae">VAE</a>. First, the overall frame: an encoder produces latents, and the rate is computed from their ${term("prior")}. Second, the loss used to train diffusion models: the denoising objective can be read as an ${term("elbo", "evidence lower bound (ELBO)")}, a lower bound on the log ${term("likelihood")}. The paper uses this term as its distortion measure.`,
    ],
  },
  hook: [
    "只传图像的“内容”，让一个扩散模型从噪声出发、一步步去噪，把细节画回来。",
    "Send only the “content” of an image, and let a diffusion model start from noise and denoise step by step to draw the detail back.",
  ],
  problem: () => [
    `像 <a class="text-link" href="#method/balle-2017">Ballé 等</a>和 <a class="text-link" href="#method/minnen-2018">Minnen 等</a>那样的学习型${term("codec", "编解码器")}，常被称为基于${term("vae", "变分自编码器（VAE）")}的编码器。它们的解码器是确定性的：同一串比特，永远解出同一张图。训练时它们主要按${term("mse", "均方误差（MSE）")}这类逐像素${term("distortion", "失真")}来优化。码率低时，这样的解码器只能给出“许多可能图像的平均”，结果就是发糊。</p><p><a class="text-link" href="#method/hific">HiFiC</a> 用 GAN（生成对抗网络：一个生成器和一个判别真假的网络相互对抗来训练）让输出变清晰。不过对抗训练往往不稳定，需要仔细调参。另一类生成模型，扩散模型，当时已经能生成质量很高的图像。于是问题来了：能不能让扩散模型来当解码器？码流只传必要的“内容”，逼真的细节由解码器自己生成；并且最好能用一个旋钮，在“逼真”和“忠实”之间调节。`,
    `Learned ${term("codec", "codecs")} such as those of <a class="text-link" href="#method/balle-2017">Ballé et al.</a> and <a class="text-link" href="#method/minnen-2018">Minnen et al.</a> are often called ${term("vae", "variational autoencoder (VAE)")}-based codecs. Their decoder is deterministic: the same bits always decode to the same image. They are trained mainly on pixel-wise ${term("distortion")} such as ${term("mse", "mean squared error (MSE)")}. At low bitrates such a decoder can only output “the average of many possible images”, which looks blurry.</p><p><a class="text-link" href="#method/hific">HiFiC</a> made outputs sharp with a GAN (generative adversarial network: a generator trained against a second network that tells real from fake). But adversarial training is often unstable and needs careful tuning. Another family of generative models, diffusion models, could already generate very high-quality images. So the question was: can a diffusion model serve as the decoder? The bitstream would carry only the essential “content”, the decoder would generate realistic detail itself, and ideally one knob would move it between “realistic” and “faithful”.`,
  ],
  idea: () => [
    `先说扩散模型是什么。想象一张图被一点点加上噪声，加到最后只剩一片雪花。扩散模型学的是反过来的过程：从一片噪声（或一张空白画布）出发，每一步用一个${term("neural-network", "神经网络")}去掉一点噪声，重复很多步，最后得到一张清晰的图。它不是一次画完，而是一遍遍修改草稿。</p><p>Yang 与 Mandt 的“条件扩散压缩”（Conditional Diffusion Compression，下文简称 CDC；论文 2022 年挂上 arXiv，2023 年发表于机器学习会议 NeurIPS）保留了学习型编码的前半段：编码器把图像变成${term("latent", "潜变量")}，${term("quantization", "量化")}（取整）成 ẑ 后熵编码传出去。改动在后半段：解码器换成一个条件扩散模型，它每去一步噪声都要“看着” ẑ。论文把 ẑ 叫作<b>内容</b>变量，它记录图像的主要信息；其余的<b>纹理</b>不传，而是在解码时生成。训练损失里还有一个权重 ρ（读作 rho），用来混入感知损失 LPIPS（一种用神经网络特征比较两张图、更贴近人眼感受的距离）。ρ 越大，结果越清晰逼真，但和原图逐像素的差距也越大。`,
    `First, what a diffusion model is. Picture an image getting a little more noise at each step until only static is left. A diffusion model learns the reverse: start from noise (or a blank canvas), use a ${term("neural-network", "neural network")} to remove a little noise, repeat many times, and end with a clean image. It does not draw in one go; it revises a draft again and again.</p><p>Yang and Mandt's Conditional Diffusion Compression (CDC below; posted on arXiv in 2022 and published at the machine-learning conference NeurIPS in 2023) keeps the first half of a learned codec: the encoder turns the image into ${term("latent", "latents")}, which are ${term("quantization", "quantized")} (rounded) to ẑ and entropy-coded. The change is in the second half: the decoder becomes a conditional diffusion model that “looks at” ẑ in every denoising step. The paper calls ẑ the <b>content</b> variable; it holds the main information of the image. The remaining <b>texture</b> is not sent but generated at decoding time. A weight ρ (read “rho”) in the training loss mixes in a perceptual loss, LPIPS (a distance that compares images through neural-network features and tracks human judgment more closely). A larger ρ gives sharper, more realistic output, but a larger pixel-by-pixel gap to the original.`,
  ],
  figure: () => {
    // 4×4 tiles: noise blended toward a simple target image (a bright diagonal region).
    const noise = [[200, 30, 150, 90], [60, 220, 20, 170], [140, 80, 240, 40], [10, 190, 110, 230]];
    const target = [[40, 40, 90, 220], [40, 90, 220, 230], [90, 220, 230, 230], [220, 230, 230, 230]];
    const tile = (x, a) => fig.pixels(x, 120, noise.map((row, j) => row.map((v, i) => Math.round((1 - a) * v + a * target[j][i]))), 10);
    let chain = "";
    for (let k = 0; k < 6; k++) {
      const x = 96 + k * 70;
      chain += tile(x, k / 5);
      if (k < 5) chain += fig.arrow(x + 44, 140, x + 66, 140);
    }
    const bar = (y, label, w, value) =>
      fig.text(340, y + 10, label, "fig-small", "start") +
      fig.box(452, y, Math.max(w, 2), 12, "", "fig-box-accent") +
      fig.text(458 + Math.max(w, 2), y + 10, value, "fig-small fig-muted-text", "start");
    return figSvg(640, 344,
      // Sender lane.
      fig.text(8, 18, L("发送端", "Sender"), "fig-small fig-strong", "start") +
      fig.box(8, 30, 64, 36, L("图像 x", "image x")) +
      fig.arrow(72, 48, 90, 48) +
      fig.box(92, 30, 80, 36, L("编码器", "encoder"), "fig-box-blue") +
      fig.arrow(172, 48, 190, 48) +
      fig.box(192, 30, 126, 36, L("内容潜变量 ẑ", "content latent ẑ"), "fig-box-accent") +
      fig.arrow(318, 48, 336, 48) +
      fig.box(338, 30, 86, 36, L("比特流", "bitstream")) +
      fig.text(436, 44, L("只传“内容”", "only the content is sent"), "fig-small fig-accent-text", "start") +
      fig.text(436, 60, L("（量化后熵编码）", "(quantized, entropy-coded)"), "fig-small fig-muted-text", "start") +
      fig.line(8, 84, 632, 84, "fig-dashed") +
      // Receiver lane.
      fig.path("M381 66 L381 100 L36 100", "fig-dashed") +
      fig.arrow(36, 100, 36, 120, "fig-dashed") +
      fig.text(210, 114, L("解码出 ẑ", "decode ẑ"), "fig-small fig-muted-text") +
      fig.box(8, 122, 56, 36, "ẑ", "fig-box-accent") +
      fig.arrow(64, 140, 92, 140) +
      chain +
      fig.text(116, 176, L("噪声", "noise"), "fig-small fig-muted-text") +
      fig.text(466, 176, L("重建图像", "output"), "fig-small fig-strong") +
      fig.text(96, 194, L("每一步：去噪网络看着 ẑ，去掉一点噪声", "each step: a denoising network, guided by ẑ, removes a little noise"), "fig-small", "start") +
      fig.text(504, 128, L("纹理在解码时", "texture is"), "fig-small fig-accent-text", "start") +
      fig.text(504, 144, L("生成，不占比特", "generated at decode"), "fig-small fig-accent-text", "start") +
      fig.text(504, 160, L("", "time: costs no bits"), "fig-small fig-accent-text", "start") +
      fig.line(8, 210, 632, 210, "fig-dashed") +
      // Bottom left: the rho knob.
      fig.text(8, 232, L("权重 ρ：在忠实与逼真之间调节", "Weight ρ: faithful vs realistic"), "fig-small fig-strong", "start") +
      fig.line(30, 262, 280, 262) +
      fig.circle(30, 262, 6, "fig-box-blue") +
      fig.circle(280, 262, 6, "fig-box-accent") +
      fig.text(30, 284, "ρ = 0", "fig-small", "middle") +
      fig.text(280, 284, "ρ = 0.9", "fig-small", "middle") +
      fig.text(8, 304, L("像素更忠实", "faithful pixels"), "fig-small", "start") +
      fig.text(8, 320, L("（PSNR 更高）", "(higher PSNR)"), "fig-small fig-muted-text", "start") +
      fig.text(302, 304, L("更清晰逼真", "sharper, more realistic"), "fig-small", "end") +
      fig.text(302, 320, L("（FID 更低）", "(lower FID)"), "fig-small fig-muted-text", "end") +
      // Bottom right: decoding time.
      fig.text(340, 232, L("解码时间（Kodak 每张平均）", "Decoding time per Kodak image"), "fig-small fig-strong", "start") +
      bar(244, L("超先验编码器", "hyperprior codec"), 0, "≈1 ms") +
      bar(264, "HiFiC", 1, "≈5 ms") +
      bar(284, L("CDC，1 步", "CDC, 1 step"), 2, "0.015 s") +
      bar(304, L("CDC，17 步", "CDC, 17 steps"), 130, "1.04 s") +
      fig.text(340, 338, L("RTX A6000 显卡，不含熵编码", "RTX A6000 GPU, entropy coding excluded"), "fig-small fig-muted-text", "start"),
      L("CDC：只传内容潜变量，由条件扩散模型逐步去噪生成图像", "CDC: send only the content latent; a conditional diffusion model generates the image by repeated denoising"));
  },
  caption: [
    "上半部分是发送端：编码器把图像变成内容潜变量 ẑ，量化后熵编码成比特流。中间是接收端：从比特流解出 ẑ，然后从一张噪声图出发，每一步由去噪网络参考 ẑ 去掉一点噪声，几步之后得到重建图像。图中的 6 个小方块只是示意，真实的步数从几步到几百步不等。码流里没有纹理，纹理是在这些去噪步骤里生成的。左下：训练权重 ρ 决定结果偏向哪一端；ρ = 0 时更忠实于原图像素（PSNR，峰值信噪比，按像素误差算的分数，越高越好），ρ = 0.9 时更清晰逼真（FID 更低；FID 比较一批生成图和一批真实图在图像识别网络特征上的统计差异，越低越像真图）。右下：论文报告的解码时间，条形长度按线性比例画，只有 17 步的 CDC 明显可见。",
    "The top is the sender: the encoder turns the image into the content latent ẑ, which is quantized and entropy-coded into bits. The middle is the receiver: it decodes ẑ, then starts from a noise image; in each step a denoising network, consulting ẑ, removes a little noise, and after a few steps the output appears. The six tiles are only a sketch; real step counts range from a handful to hundreds. The bitstream holds no texture; texture is generated during these denoising steps. Bottom left: the training weight ρ sets which end the output leans toward. ρ = 0 is more faithful to the original pixels (PSNR, peak signal-to-noise ratio, a score from pixel error; higher is better); ρ = 0.9 is sharper and more realistic (lower FID; FID compares the statistics of a set of generated images and a set of real ones, using features of an image-recognition network; lower means more real-looking). Bottom right: decoding times reported in the paper, drawn to a linear scale, so only 17-step CDC is clearly visible.",
  ],
  how: [
    () => [`编码器把图像 x 变成潜变量 z。训练时用加均匀噪声来模拟取整；测试时 ẑ = round(编码器(x))，再用两层的${term("hyperprior", "超先验")}模型做${term("entropy-coding", "熵编码")}，做法沿用 <a class="text-link" href="#method/minnen-2018">Minnen 等（2018）</a>。`, `The encoder turns image x into latents z. Training simulates rounding by adding uniform noise; at test time ẑ = round(Enc(x)) is ${term("entropy-coding", "entropy-coded")} with a two-level ${term("hyperprior")}, following <a class="text-link" href="#method/minnen-2018">Minnen et al. (2018)</a>.`],
    ["解码器是一个以 ẑ 为条件的去噪网络，结构是 U-Net（一种先把图像逐级缩小、再逐级放大，并在同尺度之间直接连线的卷积网络），和 DDIM（一种常用的扩散采样方法）里的网络类似。去噪可以是确定性的：从全零图出发，同一串比特总解出同一张图。也可以是随机的：从方差为 γ² 的高斯（正态分布）噪声出发，每次解码结果略有不同。", "The decoder is a denoising network conditioned on ẑ. It is a U-Net (a convolutional network that shrinks the image level by level, then enlarges it again, with direct links between levels of the same size), similar to the one in DDIM (a common diffusion sampling method). Denoising can be deterministic: start from an all-zero image, so the same bits always give the same image. Or it can be stochastic: start from Gaussian (normally distributed) noise with variance γ², so each decode differs slightly."],
    ["网络有两种预测方式。ε 预测：网络预测“图里混入了什么噪声”，训练用 20,000 个扩散步，解码要几百步。X 预测：网络直接预测干净的图，训练用 8,193 步；论文报告，这样只需几步就能解出质量不错的图（例如 DIV2K 数据集上的比较用了 17 步）。", "The network can predict two things. ε-prediction: it predicts the noise mixed into the image; training uses 20,000 diffusion steps and decoding takes hundreds. X-prediction: it predicts the clean image directly; training uses 8,193 steps, and the paper reports good reconstructions in only a handful of steps (the comparison on the DIV2K dataset uses 17)."],
    () => [`训练损失是 L = (1 − ρ)·L_D + ρ·LPIPS(x̂₀, x₀) − λ·log₂ P(ẑ)。L_D 是加权的去噪误差，当作失真；LPIPS 项把重建图 x̂₀ 和原图 x₀ 按感知距离比较；最后一项是码率，即按概率模型 P 编码 ẑ 要花的比特数。所以这又是一个${term("rate-distortion", "率失真")}权衡，只是多了感知一项。注意 λ 乘在码率上：λ 越大，比特越少。ρ 取 0 到 1 之间（不含 1）。`, `The training loss is L = (1 − ρ)·L_D + ρ·LPIPS(x̂₀, x₀) − λ·log₂ P(ẑ). L_D is a weighted denoising error used as the distortion; the LPIPS term compares the output x̂₀ with the original x₀ perceptually; the last term is the rate, the bits needed to code ẑ under the probability model P. So this is again a ${term("rate-distortion")} tradeoff, with a perceptual term added. Note that λ multiplies the rate: larger λ means fewer bits. ρ lies in [0, 1).`],
    ["论文用两个典型设置。ρ = 0 配确定性解码，追求低失真；ρ = 0.9 配随机解码（γ = 0.8），追求感知质量。作者说 ρ 超过 0.9 不可行，感知质量不再提高。模型在 Vimeo-90k 视频帧上训练（随机裁成 256×256），在 Kodak（24 张标准测试照片）、Tecnick、DIV2K、COCO2017 这几个常用图像集上测试，共报告了十六种指标（正文给出八种）。", "The paper uses two typical settings. ρ = 0 with deterministic decoding aims at low distortion; ρ = 0.9 with stochastic decoding (γ = 0.8) aims at perceptual quality. The authors describe ρ above 0.9 as not viable, with no further perceptual gain. The model is trained on Vimeo-90k video frames (random 256×256 crops) and tested on the common image sets Kodak (24 standard test photos), Tecnick, DIV2K and COCO2017, with sixteen metrics in total (eight in the main paper)."],
  ],
  tradeoff: [
    "按论文的结果，好处有几条。ρ = 0.9 时，CDC 的 FID 比基于 GAN 的 HiFiC 更好；在正文的四种感知指标里，它有三种最好，HiFiC 是最接近的对手（从图上看，HiFiC 在 LPIPS 上仍领先；论文只以曲线图报告，没有给出 FID 的具体数值表）。ρ = 0 时，它在 FSIM、SSIM、MS-SSIM（三种比较局部结构或特征的相似度分数）上与最好的基线相当。论文的示例中，CDC 用 0.205 bpp（比特每像素）对 HiFiC 的 0.207 bpp，用 0.398 bpp 对 HiFiC 的 0.456 bpp，作者认为第一例中 CDC 的细节更多，第二例中 CDC 略好且比特更少。参数量 5380 万，少于 HiFiC 的 1.8147 亿。代价也很明显。第一，PSNR 不如只按 MSE 训练的 VAE 类编码器。第二，解码慢：17 步时每张 Kodak 图约 1.04 秒，而 HiFiC 约 5 毫秒，超先验编码器约 1 毫秒。第三，生成的细节是“编”的，低码率下可能编错，作者举的例子是压缩后的人脸可能看起来不像本人。第四，随机解码的结果不唯一。γ 也有取舍：论文在一张示例图上的扫描中，γ 从 0 增到 0.8，LPIPS 从 0.078 降到 0.054（越低越好），MS-SSIM 从 0.979 降到 0.973；γ = 1 时 LPIPS 反而回升到 0.058。",
    "By the paper's results, there are several gains. At ρ = 0.9, CDC has better FID than the GAN-based HiFiC, and it is best on three of the four perceptual metrics in the main plots, with HiFiC the closest competitor (the plots suggest HiFiC still leads on LPIPS; the paper reports these only as curves, with no table of FID values). At ρ = 0, it is on par with the best baselines on FSIM, SSIM and MS-SSIM (three similarity scores that compare local structure or features). In the paper's examples, CDC at 0.205 bpp (bits per pixel) is set against HiFiC at 0.207 bpp, and CDC at 0.398 bpp against HiFiC at 0.456 bpp; the authors see more detail from CDC in the first and a slightly better image with fewer bits in the second. It has 53.8 million parameters, fewer than HiFiC's 181.47 million. The costs are clear too. First, its PSNR trails VAE-style codecs trained only on MSE. Second, decoding is slow: at 17 steps about 1.04 s per Kodak image, versus about 5 ms for HiFiC and about 1 ms for the hyperprior codec. Third, the generated detail is invented, and at low bitrates it can be wrong; the authors' example is a compressed face that may not look like the actual person. Fourth, stochastic decoding gives non-unique outputs. γ is a tradeoff as well: in the paper's sweep on one example image, raising γ from 0 to 0.8 lowers LPIPS from 0.078 to 0.054 (lower is better) while MS-SSIM drops from 0.979 to 0.973; at γ = 1, LPIPS rises again to 0.058.",
  ],
  legacy: [
    "以下是本站的概括，并非出自论文。CDC 是最早一批端到端训练（编码器、熵模型和解码器一起训练）、用条件扩散模型做解码器的图像编码器之一。它说明“传内容、生成纹理”的思路在扩散模型上同样可行，并且在 FID 上可以胜过 GAN 编码器。它还把 Blau 与 Michaeli 提出的失真–感知取舍，落实成一个可以直接调的权重 ρ。之后的扩散类和生成先验类压缩工作沿着几个方向推进：减少解码步数、在潜空间里做扩散、借用大型预训练图像生成模型（例如本站的 <a class=\"text-link\" href=\"#method/perco-2024\">PerCo</a>），以及想办法降低解码成本。",
    "What follows is this site's summary, not a claim from the paper. CDC was one of the first end-to-end trained image codecs (encoder, entropy model and decoder trained together) to use a conditional diffusion model as its decoder. It showed that “send the content, generate the texture” works with diffusion models too, and can beat a GAN codec on FID. It also turned the distortion–perception tradeoff of Blau and Michaeli into a weight, ρ, that can be tuned directly. Later diffusion and generative-prior codecs pushed in several directions: fewer decoding steps, diffusion in a latent space, reuse of large pretrained image generators (for example <a class=\"text-link\" href=\"#method/perco-2024\">PerCo</a> on this site), and other ways to cut decoding cost.",
  ],
  modules: ["learned", "quantization", "entropy", "bayes"],
});


defineEntry("perco-2024", {
  short: ["PerCo 极低码率", "PerCo ultra-low rate"],
  parentNotes: {
    "cdc-2023": [
      "同样让一个扩散模型当解码器（这条承接关系是我们的理解；论文自己说最接近的工作是 Lei 等 2023 年的 Text-Sketch）：扩散模型从噪声出发，一步步去噪，画出一张图，压缩码只作为条件。PerCo 把它推到更大的规模：直接拿一个预训练好的、能按文字作画的大型扩散模型来当解码器，只微调其中一小部分权重。",
      "Here too the decoder is a diffusion model (the lineage is our reading; the paper calls Text-Sketch, Lei et al. 2023, closely related work): a model that starts from noise and removes it step by step to draw an image, with the compressed code used only as a condition. PerCo scales this up: the decoder is a large, pretrained text-to-image diffusion model, and only a small part of its weights is finetuned.",
    ],
    hific: [
      "沿用“低码率下宁要真实感、不要模糊”的目标，以及率–失真–感知理论（研究码率、失真和真实感三者如何互相牵制的理论）的解读：要求解码图在统计上像真图，就得接受更大的失真。HiFiC 也是 PerCo 论文里的对照方法之一（取其能拿到的最低码率）。PerCo 把这个目标推到极致：在所有码率下都追求“完美真实感”。",
      "It keeps the goal of realism over blur at low bitrates, and the reading of rate–distortion–perception theory (the theory of how rate, distortion and realism limit one another) behind it: asking decoded images to be statistically like real ones means accepting more distortion. HiFiC is also one of the baselines in the PerCo paper (at its lowest available bitrate). PerCo pushes the goal to its limit: “perfect realism” at every rate.",
    ],
  },
  hook: [
    "只传一张极小的布局码和一句文字说明，让文生图扩散模型把整张图“画”回来。",
    "Send only a tiny layout code and a one-line caption, and let a text-to-image diffusion model draw the whole image back.",
  ],
  problem: () => [
    `${term("codec", "编解码器")}通常在码率和${term("distortion", "失真")}（重建图和原图逐点比的差距）之间做取舍。码率很低时，它们会产生很显眼的严重瑕疵。大多数已有工作的码率远高于 0.01 ${term("bpp", "bpp（比特每像素）")}；PerCo 论文说，据作者所知，此前只有一种名为 Text-Sketch 的方法在 0.01 bpp 以下做过评测。</p><p>问题出在解码方式上。普通的前馈解码器（输入一次走完网络就输出，不做反复采样）手里只有这么少的比特，要么交出模糊的图，要么交出满是瑕疵的图，画不出像真照片那样的细节。`,
    `A ${term("codec")} is usually tuned to trade bitrate against ${term("distortion")} (the point-by-point gap between output and original). At very low bitrates it produces severe, easy-to-see artefacts. Most prior work stays well above 0.01 ${term("bpp", "bpp (bits per pixel)")}; the PerCo paper says that, to the authors' knowledge, a method called Text-Sketch is the only earlier work evaluated below 0.01 bpp.</p><p>The trouble is the decoder. An ordinary feed-forward decoder (the input passes through the network once, with no repeated sampling) that holds so few bits gives either a blurry image or one full of artefacts. It cannot draw the kind of detail a real photo has.`,
  ],
  idea: () => [
    `把解码器换成一个“按条件作画”的生成器：一个预训练好的文生图<b>潜空间扩散模型</b>（LDM，latent diffusion model）。它不直接在像素上作画，而是在一个压缩过的${term("latent", "潜变量")}网格上从噪声开始逐步去噪，最后再还原成图像。PerCo（perceptual compression，“感知压缩”）只给它两条线索：一是一张很小的<b>局部码</b>，用向量量化（VQ，把每个向量换成码本里最近那一项的编号）得到，负责固定画面布局；二是一句经过${term("lossless", "无损")}压缩的<b>文字说明</b>，负责固定整体语义（画面里是什么）。解码器采样出一张同时符合这两条线索、看起来真实的图。</p><p>作者的目标叫“完美真实感”：解码图的分布和真实图像的分布完全一致，也就是两者的差异为零，在任何码率下 FID 都是 0（FID，Fréchet Inception Distance，比较大量真图和解码图在一个图像网络中的特征统计，越低表示两批图越像）。论文引用率–失真–感知理论（研究码率、失真和真实感三者如何互相牵制的理论）说明代价：在同样码率下，${term("mse", "均方误差（MSE）")}最多是只追求最小 MSE 的解码器的两倍。作者声称的是朝这个目标迈进了一步，不是已经达到。`,
    `Replace the decoder with a generator that draws from a condition: a pretrained text-to-image <b>latent diffusion model</b> (LDM). It does not paint pixels directly; it starts from noise on a compressed grid of ${term("latent", "latents")}, removes the noise step by step, and then turns the result back into an image. PerCo (short for perceptual compression) gives it just two clues. One is a tiny <b>local code</b>, made by vector quantization (VQ: each vector is replaced by the index of its nearest entry in a codebook), which fixes the layout. The other is a ${term("lossless", "losslessly")} compressed text <b>caption</b>, which fixes the global meaning (what is in the scene). The decoder samples a realistic-looking image that matches both.</p><p>The authors call their goal “perfect realism”: the distribution of decoded images equals the distribution of real images, so the gap between them is zero and the FID is 0 at every rate (FID, Fréchet Inception Distance, compares feature statistics of many real and decoded images inside an image network; lower means the two sets are more alike). The paper cites rate–distortion–perception theory (the theory of how rate, distortion and realism limit one another) for the cost: at the same rate, the ${term("mse", "mean squared error (MSE)")} is at most twice that of the best decoder optimized for MSE alone. The authors claim progress toward this goal, not that they reach it.`,
  ],
  figure: () => {
    const x0 = 20, k = 2; // bar scale: 2 px per byte
    const bx = (b) => x0 + b * k;
    // A toy scene: a barn with a window and a cloud; decodes move the details.
    const scene = (x, win, cloud, cls) =>
      fig.box(x, 172, 74, 60, "", cls) +
      fig.box(x + 14, 200, 34, 26, "", "fig-box-muted") +
      fig.path("M" + (x + 10) + " 200 L" + (x + 31) + " 184 L" + (x + 52) + " 200") +
      fig.box(x + 18 + win, 207, 8, 8, "", "fig-box-blue") +
      fig.circle(x + cloud, 184, 6, "fig-box-muted");
    return figSvg(640, 344,
      // Top: the byte budget of one image.
      fig.text(8, 18, L("一张 768×512 的 Kodak 图，最低码率（约 0.003 bpp）：总共不到 153 字节", "One 768×512 Kodak image at the lowest rate (about 0.003 bpp): under 153 bytes in all"), "fig-small fig-strong", "start") +
      fig.box(x0, 34, 600, 30, "", "fig-box-muted") +
      fig.box(x0, 34, 69 * k, 30, L("文字说明 ≈69 B", "caption ≈69 B"), "fig-box-accent") +
      fig.box(bx(69), 34, 78 * k, 30, L("局部码（估计）", "local code (est.)"), "fig-box-blue") +
      fig.line(bx(153), 28, bx(153), 70, "fig-dashed") +
      fig.text(bx(153), 84, L("&lt; 153 B", "&lt; 153 B"), "fig-small fig-strong") +
      fig.line(bx(280), 28, bx(280), 70, "fig-dashed") +
      fig.text(bx(280) + 6, 84, L("一条推文最多 280 字符", "tweet limit: 280 chars"), "fig-small fig-muted-text", "end") +
      fig.text(x0, 84, "0 B", "fig-small fig-muted-text", "start") +
      fig.text(x0, 106, L("说明示例（示意）：“a red barn beside a field”", "example caption (illustrative): “a red barn beside a field”"), "fig-small fig-muted-text", "start") +
      fig.text(x0, 122, L("局部码：例如 8×8 个格子，每格一个码本编号（V=256 时 8 比特）", "local code: e.g. an 8×8 grid, one codebook index per cell (8 bits if V=256)"), "fig-small fig-muted-text", "start") +
      fig.line(8, 134, 632, 134, "fig-dashed") +
      // Bottom left: stochastic decodes.
      fig.text(8, 156, L("同一串比特，解码三次", "Same bits, decoded three times"), "fig-small fig-strong", "start") +
      scene(8, 0, 62, "") +
      fig.arrow(84, 202, 98, 202) +
      scene(100, 0, 60, "fig-box-accent") +
      scene(180, 16, 14, "fig-box-accent") +
      scene(260, 8, 36, "fig-box-accent") +
      fig.text(45, 250, L("原图", "original"), "fig-small") +
      fig.text(137, 250, L("解码 1", "decode 1"), "fig-small") +
      fig.text(217, 250, L("解码 2", "decode 2"), "fig-small") +
      fig.text(297, 250, L("解码 3", "decode 3"), "fig-small") +
      fig.text(100, 274, L("都清晰，但细节不同", "all sharp, but details differ"), "fig-small fig-accent-text", "start") +
      fig.text(100, 292, L("（窗户、云的位置）", "(window, cloud position)"), "fig-small fig-muted-text", "start") +
      // Bottom right: schematic FID vs bpp.
      fig.text(380, 156, L("示意，非实测：码率降低时", "Sketch, not data: as bpp falls"), "fig-small fig-strong", "start") +
      fig.arrow(400, 300, 622, 300) +
      fig.arrow(400, 300, 400, 170) +
      fig.text(406, 176, L("FID ↑ 越不像真图", "FID (higher = less realistic)"), "fig-small fig-muted-text", "start") +
      fig.path("M410 196 C450 244, 520 262, 610 266", "fig-dashed") +
      fig.path("M410 272 L610 268") +
      fig.text(446, 198, L("MS-ILLM（虚线）", "MS-ILLM (dashed)"), "fig-small", "start") +
      fig.text(500, 288, "PerCo", "fig-small fig-accent-text", "start") +
      fig.text(400, 318, L("← 极低码率", "← ultra-low"), "fig-small fig-muted-text", "start") +
      fig.text(620, 318, "bpp →", "fig-small fig-muted-text", "end") +
      fig.text(380, 338, L("PSNR 则相反：PerCo 低于 MS-ILLM", "On PSNR it flips: PerCo below MS-ILLM"), "fig-small", "start"),
      L("PerCo：码流的字节预算、随机解码，以及码率下降时的真实感", "PerCo: the byte budget, stochastic decoding, and realism as the rate falls"));
  },
  caption: [
    "Kodak 是图像压缩常用的一组 24 张测试照片。上方是其中一张 768×512 的图在最低码率下的字节预算，每段的长度与字节数成正比。作者报告总量不到 153 字节（虚线标出 153 字节处；按 0.003 bpp × 393,216 像素 ÷ 8 算约 147 字节）。绿色段是 BLIP-2 生成的文字说明经 zlib 压缩后的大小，按 Kodak 上的平均值 0.00141 bpp 折算约 69 字节；蓝色段是局部码，论文只给出 512×512 图上的网格设置（8×8 网格、码本大小 256 时为 64 字节），768×512 图的网格大小和这两段的具体划分都是估计，图中蓝色段只是用总量减去说明后的余量。右边的虚线是一条推文的 280 字符上限，用来感受尺度。下方左侧：解码是随机的，同一串比特解码多次，每次都清晰，但细节各不相同。下方右侧是示意图，不是论文数据（论文的 FID 曲线只以图的形式给出，没有数值表）。对照对象 MS-ILLM 是论文的主要基线，一种基于 GAN（生成对抗网络：生成器和一个判别真假的网络相互对抗着训练）的前馈编码器。码率越低，MS-ILLM 的 FID 升高，PerCo 的 FID 基本保持在低位；而在 PSNR（峰值信噪比，按逐像素误差算的分数，越高越接近原图）上，PerCo 低于 MS-ILLM。",
    "Kodak is a standard set of 24 test photos used in image compression. The top shows the byte budget of one 768×512 Kodak image at the lowest rate; each segment's length is proportional to its bytes. The authors report under 153 bytes in all (the dashed line marks 153 bytes; 0.003 bpp × 393,216 pixels ÷ 8 is about 147 bytes). The green segment is the BLIP-2 caption after zlib compression: the Kodak average of 0.00141 bpp works out to about 69 bytes. The blue segment is the local code. The paper gives grid settings only for 512×512 images (an 8×8 grid with a codebook of 256 entries costs 64 bytes), so the grid size for a 768×512 image and the exact split between the two segments are estimates; the blue segment is just the total minus the caption. The dashed line on the right is the 280-character limit of a tweet, for scale. Bottom left: decoding is random, so decoding the same bits several times gives images that are all sharp but differ in detail. Bottom right is a sketch, not the paper's data (its FID curves are given only as plots, with no table of values). The comparison is MS-ILLM, the paper's main baseline: a feed-forward codec built on a GAN (generative adversarial network: a generator trained against a second network that tells real from fake). As the rate falls, MS-ILLM's FID rises while PerCo's stays low; on PSNR (peak signal-to-noise ratio, a score from pixel error; higher means closer to the original), PerCo sits below MS-ILLM.",
  ],
  how: [
    () => [
      `<b>局部码。</b>LDM 自带一个冻结的（即权重固定、不再训练的）自编码器，把 512×512 的图变成 64×64 的潜变量网格。一个轻量的“超编码器”再把它变成 h×w 个 32 维向量，网格大小按目标码率来定。每个向量用一个大小为 V 的码本做向量${term("quantization", "量化")}（码本用滑动平均 EMA 更新，代替额外的码本损失），所以局部码一共花 h×w×log₂V 个${term("bit", "比特")}。论文表 2 的设置（针对 512×512 图）：64×64、V=256 时为 0.1250 bpp；16×16、V=1024 时为 0.0098 bpp；8×8、V=1024 时为 0.0024 bpp；8×8、V=256 时为 0.0019 bpp。`,
      `<b>Local code.</b> The LDM comes with a frozen autoencoder (its weights are fixed and not trained further) that turns a 512×512 image into a 64×64 grid of latents. A lightweight “hyper-encoder” turns that into an h×w grid of 32-dimensional vectors, with the grid size chosen for the target rate. Each vector is vector-${term("quantization", "quantized")} with a codebook of size V (the codebook is updated by a moving average, EMA, instead of an extra codebook loss), so the local code costs h×w×log₂V ${term("bit", "bits")}. Settings from the paper's Table 2 (for 512×512 images): 64×64 with V=256 gives 0.1250 bpp; 16×16 with V=1024 gives 0.0098 bpp; 8×8 with V=1024 gives 0.0024 bpp; 8×8 with V=256 gives 0.0019 bpp.`,
    ],
    [
      "<b>全局码。</b>用图像描述模型 BLIP-2 为图像写一句说明，最多 32 个 token（token 是模型处理文字的最小单位，大致是一个词或词的一部分），再用 zlib 库实现的 Lempel-Ziv 方法无损压缩。在 Kodak 上平均花 0.00141 bpp。",
      "<b>Global code.</b> The captioning model BLIP-2 writes one caption for the image, capped at 32 tokens (a token is the smallest unit of text a model handles, roughly a word or part of one), which is then compressed losslessly with Lempel-Ziv coding as implemented in the zlib library. On Kodak this averages 0.00141 bpp.",
    ],
    [
      "<b>解码器。</b>一个有 14 亿参数的预训练 LDM，结构和文生图模型 GLIDE 相近，在约 3 亿对专有的图像–文字数据上预训练。只在 OpenImages（v6）数据集上微调其中约 15% 的权重（只动线性层）。局部码放大到 64×64，沿通道方向拼接到去噪网络（它预测每一步要去掉的噪声；结构是 U-Net，即先把特征图缩小再放大、中间有跨层连接的卷积网络）的输入上；文字说明则通过原有的交叉注意力层（让图像特征去“查询”文字特征的模块）进入。",
      "<b>Decoder.</b> A pretrained 1.4-billion-parameter LDM with an architecture close to the text-to-image model GLIDE, pretrained on about 300 million proprietary image–caption pairs. Only about 15% of its weights (the linear layers) are finetuned, on the OpenImages (v6) dataset. The local code is upsampled to 64×64 and concatenated along the channels to the input of the denoising network (it predicts the noise to remove at each step; it is a U-Net, a convolutional network that shrinks then enlarges its feature maps, with skip connections across). The caption enters through the existing cross-attention layers (modules that let image features “look up” text features).",
    ],
    [
      "<b>引导。</b>无分类器引导（classifier-free guidance：把“有条件”和“无条件”两次预测之差放大，让输出更贴合条件）只作用在文字上，强度为 3；训练时有 10% 的迭代会丢掉文字。论文表 1 的消融实验（每次只改动一个设计，看结果怎么变）中，只对文字引导的 FID 是 4.42，不引导是 7.89，对文字和局部码都引导是 13.84。这组实验的码率在论文里前后不一：表注写 0.0112 bpp，表格行写 0.012 bpp。",
      "<b>Guidance.</b> Classifier-free guidance (amplifying the difference between a conditioned and an unconditioned prediction so the output follows the condition more closely) is applied to the text only, with scale 3; text is dropped in 10% of training iterations. In the paper's Table 1 ablation (a test that changes one design choice at a time), text-only guidance gives FID 4.42, versus 7.89 with no guidance and 13.84 with guidance on both text and local code. The paper is inconsistent about the rate of this experiment: the caption says 0.0112 bpp, the table row 0.012 bpp.",
    ],
    [
      "<b>随机解码。</b>解码从随机噪声开始，所以同一串比特每次解出来的图都不一样。论文预期码率越低，样本之间差别越大，因为比特越少，符合条件的图就越多。",
      "<b>Stochastic decoding.</b> Decoding starts from random noise, so the same bits give a different image each time. The paper expects more variety between samples at lower rates, because fewer bits leave more images that fit the condition.",
    ],
  ],
  tradeoff: [
    "PerCo 用像素保真度换真实感。论文报告，在约 0.04 bpp 以下，它的 FID 和 KID（Kernel Inception Distance，与 FID 类似的分布差异指标）明显优于其他方法，而且画质受码率的影响更小。但它的 PSNR 一直高于 Text-Sketch、低于 MS-ILLM（Muckley 等人发表于 2023 年机器学习会议 ICML）；MS-SSIM（多尺度结构相似度）胜过 Text-Sketch，但落后于其他方法；在 0.01 bpp 以上，LPIPS（借助神经网络特征、更贴近人眼感受的距离）好于 Text-Sketch 和 VTM（2020 年视频标准 VVC，即通用视频编码 Versatile Video Coding 的参考软件），但比其他对照方法稍差。论文图 15 的一个 Kodak 例子：PerCo 在 0.0031 bpp 时 PSNR 为 17.21，MS-ILLM 在 0.0065 bpp 时为 20.54。解码也慢：在一块 A100 显卡上，5 步去噪要 0.665 秒，20 步要 2.551 秒，而 MS-ILLM 只要 0.080 秒，慢了约 8 到 32 倍。方法只针对最大 512×768 的中等尺寸图像。最大的风险是语义漂移：解码器会补出原图里没有、但看起来合理的内容（常被称为“幻觉”，不过论文本身没用这个词）。文字条件甚至能改变场景含义，论文图 13 里，作者故意把说明换成“一座古老的城堡”，灯塔就变成了城堡。码率极低时，图看着真实，不代表它和原图一致；凡是需要忠实于原内容的用途，都要格外小心。",
    "PerCo trades pixel fidelity for realism. The paper reports that below about 0.04 bpp its FID and KID (Kernel Inception Distance, a distribution-gap measure similar to FID) are clearly better than other methods', and its visual quality depends less on the bitrate. But its PSNR stays above Text-Sketch's and below MS-ILLM's (MS-ILLM is by Muckley et al., published at the machine-learning conference ICML in 2023). Its MS-SSIM (multi-scale structural similarity) beats Text-Sketch but trails the other methods. Above 0.01 bpp its LPIPS (a distance computed from neural-network features that tracks human judgment) beats Text-Sketch and VTM (the reference software of VVC, Versatile Video Coding, a 2020 video standard) but is somewhat worse than the other baselines. One Kodak example in the paper's Fig. 15: PerCo at 0.0031 bpp has PSNR 17.21, while MS-ILLM at 0.0065 bpp has 20.54. Decoding is also slow: on an A100 GPU, 5 denoising steps take 0.665 s and 20 steps take 2.551 s, versus 0.080 s for MS-ILLM, about 8 to 32 times slower. The method targets medium-sized images up to 512×768. The main risk is semantic drift: the decoder adds plausible content that is not in the original (often called “hallucination”, though the paper itself does not use that word). Text conditioning can even change what the scene is; in the paper's Fig. 13 the authors deliberately swap the caption for “An old castle”, and a lighthouse turns into a castle. At very low rates, an image that looks real need not match the original, so any use that must stay faithful to the content calls for great care.",
  ],
  legacy: [
    "PerCo 让“预训练文生图扩散模型当解码器，只传很小的布局码加一句说明”成为极低码率、真实感优先的图像压缩的一个参照点。它把率–失真–感知理论的结论变得很具体：码率极低时，你得在“看着合理”和“逐像素忠实”之间做选择，而它选了前者。后来的扩散式编码器常拿它作对照，不过本页没有逐篇核对具体是哪些论文，也不介绍更晚的后续工作。",
    "PerCo made “a pretrained text-to-image diffusion model as the decoder, fed a tiny layout code plus a caption” a reference point for ultra-low-bitrate, realism-first image compression. It made the rate–distortion–perception argument concrete: at extreme rates you choose between looking plausible and matching pixel by pixel, and PerCo picks the first. Later diffusion codecs are often compared against it, though this page has not checked which specific papers do, and it does not cover later follow-up work.",
  ],
  modules: ["learned", "quantization", "entropy"],
});


defineEntry("lmic-2023", {
  short: ["语言模型即压缩器", "LMs as compressors"],
  parentNotes: {
    pixelcnn: () => [
      `同一个配方：按顺序逐个预测下一个符号，把预测出的概率交给算术编码器。PixelCNN 预测的是像素，这里预测的是文本词元；这个模型主要用文本训练，却被拿来预测由图像、音频字节转换成的词元。`,
      `The same recipe: predict the next symbol in order, then hand the predicted probabilities to an arithmetic coder. PixelCNN predicts pixels; here the model predicts text tokens, and a model trained mostly on text is asked to predict tokens made from image and audio bytes.`,
    ],
    arithmetic: () => [
      `算术编码是把“预测”变成“压缩”的那一步：模型给整段数据的概率是 p，编码长度就约为 −log₂ p 比特，误差不超过一两个比特。正因如此，论文可以把模型的对数损失直接读成压缩率。`,
      `Arithmetic coding is the step that turns prediction into compression: if the model gives the whole sequence probability p, the code is about −log₂ p bits, within a bit or two. That is why the paper can read a model's log-loss directly as a compression rate.`,
    ],
    png: () => [
      `PNG 是图像这一侧的无损对照。论文摘要里引用的 PNG 数字是 58.5%（整个数据集一起压，不切块）；在和语言模型相同的 2048 字节切块设置下，PNG 是 61.7%。`,
      `PNG is the lossless baseline on the image side. The PNG number quoted in the abstract is 58.5% (the whole dataset compressed at once, unchunked); in the same 2048-byte chunked setting the language models use, PNG gets 61.7%.`,
    ],
  },
  hook: [
    "一个主要读文字长大的大语言模型，配上算术编码，就能无损压缩图像和音频；但把模型本身也算进文件，它就输了。",
    "A large language model trained mostly on text, paired with arithmetic coding, losslessly compresses images and audio; count the model itself as part of the file, and it loses.",
  ],
  problem: () => [
    `“会预测”和“会压缩”是一回事，这在香农（Shannon）的信息论里早已成立：一个能给下一个符号打出${term("probability", "概率")}的模型，配上${term("arithmetic-coding", "算术编码")}，就是一个${term("lossless", "无损")}压缩器。2020 年代出现了大语言模型（LLM，large language model：用海量文本训练、专门预测下一个词元的${term("neural-network", "神经网络")}；词元，token，是模型处理文本的基本单位，通常是一个词或词的一部分）。此前已有不少用神经网络（包括 Transformer）做无损压缩的工作，同期也有人用 Llama 2 压缩文本；这篇论文用大语言模型比较了文本、图像和音频三种数据。</p><p>几个问题悬而未决。一个主要用文本训练的模型，压缩文本、图像和音频时，能比通用压缩工具 gzip、LZMA2，以及专门的无损格式 PNG（图像）、FLAC（音频）好多少？如果把模型本身的大小也算进压缩结果，结论会不会变？这种“压缩视角”又能对缩放规律（模型越大、数据越多，效果如何变化的经验规律）和上下文学习说些什么？`,
    `That predicting well and compressing well are the same thing has been known since Shannon's information theory: a model that assigns a ${term("probability")} to the next symbol, paired with ${term("arithmetic-coding", "arithmetic coding")}, is a ${term("lossless")} compressor. The 2020s brought large language models (LLMs: ${term("neural-network", "neural networks")} trained on huge amounts of text to predict the next token; a token is the unit a model reads, usually a word or part of a word). Neural networks, Transformers included, had already been used for lossless compression, and concurrent work compressed text with Llama 2; this paper compares large language models across text, images and audio.</p><p>Several questions were open. How much better than the general-purpose tools gzip and LZMA2, or the dedicated lossless formats PNG (images) and FLAC (audio), can a mostly text-trained model compress text, images and audio? Does the answer change if the model's own size is counted as part of the compressed output? And what does this compression view say about scaling laws (empirical rules for how results change as models and data grow) and about in-context learning?`,
  ],
  idea: () => [
    `任何${term("autoregressive-model", "自回归模型")} ρ(x<sub>i</sub> | x<sub>&lt;i</sub>)（按顺序、用前面的符号预测下一个符号的模型）都能经算术编码变成压缩器，码长约为 −log₂ ρ(x) ${term("bit", "比特")}。所以模型的对数损失（训练时最小化的那个量）<b>就是</b>它的压缩率。这样一看，大语言模型就是一个通用压缩器。Google DeepMind 的团队（Delétang、Ruoss 等；发表于机器学习会议 ICLR 2024）用 Chinchilla（DeepMind 的一组语言模型，有 10 亿、70 亿、700 亿参数三个版本）来压缩数据。它主要用文本训练，却能在一段 2048 字节的输入<b>之内</b>临时适应图像和音频的字节规律，不更新任何参数，这就是“上下文学习”。只看压缩后的数据，700 亿参数的版本在图像块上得到 48.0%，低于同样设置下 PNG 的 61.7%。</p><p>第二个要点是“怎么记账”。解码方必须拥有同一个模型才能解码。如果把模型参数也算进文件（每个参数按 16 位浮点数记 2 字节），这个 700 亿参数的模型约占 140 GB，而测试数据只有 1 GB，压缩率变成约 14000%，经典工具反而胜出。这把压缩和缩放规律连到一起：数据集多大，决定了多大的模型才划算。`,
    `Any ${term("autoregressive-model", "autoregressive model")} ρ(x<sub>i</sub> | x<sub>&lt;i</sub>) (one that predicts each symbol from the symbols before it) becomes a compressor through arithmetic coding, with a code length of about −log₂ ρ(x) ${term("bit", "bits")}. So a model's log-loss (the quantity it minimizes in training) <b>is</b> its compression rate. Seen this way, a large language model is a general-purpose compressor. A Google DeepMind team (Delétang, Ruoss et al.; published at the machine-learning conference ICLR 2024) compressed data with Chinchilla (a family of DeepMind language models with 1, 7 and 70 billion parameters). Chinchilla was trained mostly on text, yet <b>within</b> a single 2048-byte input it adapts to the byte patterns of images and audio without updating any parameters. This is called in-context learning. Counting only the compressed data, the 70-billion-parameter model reaches 48.0% on image patches, below PNG's 61.7% in the same setting.</p><p>The second point is bookkeeping. The decoder needs the same model to decode. If the model's parameters are counted as part of the file (2 bytes per parameter, as 16-bit floats), the 70B model takes about 140 GB against only 1 GB of test data. The rate becomes about 14,000%, and the classical tools win. This ties compression to scaling laws: the size of the dataset decides how large a model is worth using.`,
  ],
  figure: () => {
    const stages = [
      [L("图块", "patch"), L("32×64 灰度", "32×64 gray"), ""],
      [L("2048 字节", "2048 bytes"), L("1 字节 = 1 像素", "1 byte/pixel"), ""],
      [L("÷2 → ASCII", "÷2 → ASCII"), L("丢掉的位", "dropped bit"), L("另外补传", "sent as extra")],
      [L("词元", "tokens"), "SentencePiece", "T = 32000"],
      [L("语言模型", "LLM"), L("取前 100 个", "top-100 probs"), L("重新归一化", "renormalized")],
      [L("算术编码器", "arith. coder"), L("→ 比特", "→ bits"), ""],
    ];
    let pipe = "";
    stages.forEach(([name, sub1, sub2], i) => {
      const x = 8 + i * 105;
      pipe += fig.box(x, 10, 94, 32, name, i === 4 ? "fig-box-accent" : i === 5 ? "fig-box-blue" : "");
      if (i < 5) pipe += fig.arrow(x + 94, 26, x + 105, 26);
      pipe += fig.text(x + 47, 58, sub1, "fig-small");
      if (sub2) pipe += fig.text(x + 47, 72, sub2, "fig-small fig-muted-text");
    });
    // Left panel: raw rates on ImageNet patches, chunk 2048 (Table 1).
    const raw = [
      ["gzip", 68.6, "fig-box-muted"],
      ["LZMA2", 62.4, "fig-box-muted"],
      ["PNG", 61.7, "fig-box-muted"],
      ["Chinchilla 1B", 62.2, "fig-box-blue"],
      ["Chinchilla 7B", 54.7, "fig-box-blue"],
      ["Llama 2 7B", 53.4, "fig-box-blue"],
      ["Chinchilla 70B", 48.0, "fig-box-accent"],
    ];
    let left = fig.line(104, 114, 104, 254);
    raw.forEach(([name, v, cls], i) => {
      const y = 120 + i * 19, w = v * 2.3;
      left += fig.text(98, y + 10, name, "fig-small", "end") +
        fig.box(104, y, w, 12, "", cls) +
        fig.text(108 + w, y + 10, v.toFixed(1) + "%", "fig-small" + (i === 6 ? " fig-strong" : ""), "start");
    });
    // Right panel: adjusted rates on a log axis (10% to 100,000%).
    const adj = [
      ["PNG", 61.7, "fig-box-muted"],
      ["Chinchilla 1B", 262.2, "fig-box-blue"],
      ["Chinchilla 7B", 1454.7, "fig-box-blue"],
      ["Chinchilla 70B", 14048.0, "fig-box-accent"],
    ];
    const lx = v => 426 + (Math.log10(v) - 1) * 40;
    let right = fig.line(426, 114, 426, 196) + fig.line(lx(100), 114, lx(100), 196, "fig-dashed") +
      fig.text(lx(100), 206, "100%", "fig-small fig-muted-text");
    adj.forEach(([name, v, cls], i) => {
      const y = 120 + i * 19, w = lx(v) - 426;
      right += fig.text(420, y + 10, name, "fig-small", "end") +
        fig.box(426, y, w, 12, "", cls) +
        fig.text(430 + w, y + 10, v.toFixed(1) + "%", "fig-small" + (i === 3 ? " fig-strong" : ""), "start");
    });
    right += fig.text(330, 224, L("70B 权重约 140 GB，", "70B weights ≈ 140 GB,"), "fig-small fig-accent-text", "start") +
      fig.text(330, 238, L("测试数据只有 1 GB", "test data only 1 GB"), "fig-small fig-accent-text", "start");
    return figSvg(640, 296,
      pipe +
      fig.line(8, 86, 632, 86, "fig-dashed") +
      fig.text(8, 104, L("原始压缩率：ImageNet 图块（越低越好）", "Raw rate, ImageNet patches (lower = better)"), "fig-small fig-strong", "start") +
      fig.text(330, 104, L("调整后：加上模型大小（对数轴）", "Adjusted: + model size (log axis)"), "fig-small fig-strong", "start") +
      left + right +
      fig.text(8, 272, L("LibriSpeech 音频（同样设置）：FLAC 30.3%，Chinchilla 70B 21.0%", "LibriSpeech audio (same setup): FLAC 30.3%, Chinchilla 70B 21.0%"), "fig-small", "start") +
      fig.text(8, 288, L("经典工具没有模型要传，所以它们的调整后压缩率等于原始压缩率。", "Classical codecs carry no model, so their adjusted rate equals their raw rate."), "fig-small fig-muted-text", "start"),
      L("语言模型压缩图像：字节流水线，以及计入模型前后的压缩率", "Compressing images with a language model: the byte pipeline, and rates before and after counting the model"));
  },
  caption: [
    "上排是图像如何喂给语言模型：取一块 32×64 的灰度图块，逐行展平成 2048 字节（一字节一个像素）；每个字节除以 2 以落入 ASCII 文本字符的范围 0–127，被丢掉的最低位另外补传；再用 SentencePiece 分词器切成词元（词表大小 T = 32000）；模型只给出概率最高的前 100 个候选词元，重新归一化后交给算术编码器。左下：只算压缩后数据的“原始压缩率”（压缩后大小占原始大小的百分比，越低越好），数字取自论文表 1，所有方法都按 2048 字节一块、块与块之间互不参考。右下：同样的指标，但把模型参数按每个 2 字节计入，横轴是对数刻度，虚线是 100%（等于没压缩）。注意：论文摘要写的是 Chinchilla 70B 43.4%（图像）和 16.4%（音频），与同一篇论文表 1 的 48.0% 和 21.0% 不一致，论文没有解释这个差别；本图用表 1。",
    "The top row shows how an image reaches the language model: a 32×64 grayscale patch is flattened row by row into 2048 bytes (one byte per pixel); each byte is divided by 2 to fit the ASCII text range 0–127, and the dropped lowest bit is sent separately; a SentencePiece tokenizer then splits the text into tokens (vocabulary size T = 32000); the model exposes only its 100 most likely next tokens, which are renormalized and passed to the arithmetic coder. Bottom left: the raw rate, counting only the compressed data (compressed size as a percentage of original size, lower is better), from Table 1 of the paper, with every method run on independent 2048-byte chunks. Bottom right: the same measure with the model's parameters added at 2 bytes each, on a log axis; the dashed line is 100% (no compression at all). Note: the abstract reports 43.4% (images) and 16.4% (audio) for Chinchilla 70B, which disagrees with the paper's own Table 1 (48.0% and 21.0%); the paper does not explain the gap, and this figure uses Table 1.",
  ],
  how: [
    () => [`理论起点：香农证明，平均码长不能低于数据的${term("entropy", "熵")}（数据平均含有的信息量）。算术编码的码长约为 −log₂ ρ(x) 比特，只多一两个比特。所以把压缩做好，就等于让模型的交叉熵（也叫对数损失，模型平均“意外”的程度）尽量小。`, `Theory first: Shannon showed that the average code length cannot go below the ${term("entropy")} of the data (its average information content). Arithmetic coding gets about −log₂ ρ(x) bits, only a bit or two more. So compressing well is the same as making the model's cross-entropy (also called log-loss: how surprised the model is on average) as small as possible.`],
    ["参赛者：经典压缩工具 gzip、LZMA2、PNG、FLAC；以及“模型 + 算术编码”。模型有两类：一类是在维基百科文本 enwik8 上训练的小型 Transformer（当今语言模型通用的网络结构），参数从 20 万到 320 万；另一类是现成的 Chinchilla 1B/7B/70B（B 表示十亿参数）。论文第二版又加入了 Meta 的 Llama 2 7B。", "The contestants: the classical tools gzip, LZMA2, PNG and FLAC, versus model + arithmetic coding. There are two kinds of model: small Transformers (the network design behind today's language models) with 200K to 3.2M parameters, trained on the Wikipedia text enwik8; and the pretrained Chinchilla 1B/7B/70B (B means billion parameters). The paper's second version adds Meta's Llama 2 7B."],
    ["数据：三份各 1 GB。文本是 enwik9（维基百科的前 10⁹ 字节）。图像来自 ImageNet（一个大型照片数据集）：取 32×64 的连续图块，转成灰度，共 488,821 块，每块 2048 字节。音频来自 LibriSpeech（朗读英语有声书的数据集），每个采样压成 1 字节，每段 2048 字节（论文写约 64 毫秒；按 16 kHz、每采样 1 字节计算应为 128 毫秒）。", "The data: three sets of 1 GB each. Text is enwik9 (the first 10⁹ bytes of Wikipedia). Images come from ImageNet (a large photo dataset): contiguous 32×64 patches, converted to grayscale, 488,821 patches of 2048 bytes each. Audio comes from LibriSpeech (recordings of English audiobooks read aloud), with each sample reduced to 1 byte, in 2048-byte chunks (the paper says about 64 ms; at 16 kHz and 1 byte per sample it works out to 128 ms)."],
    ["切块：所有数据都切成 2048 字节一段，每段单独压缩，不看前面的内容。原因是逐段运行大模型本来就很慢，让窗口滑动会让时间成倍增加。经典工具的文件头只算一次，另外也报告了它们不切块时的结果。", "Chunking: all data is cut into 2048-byte pieces, each compressed on its own with no history. Running the big models is already slow, and a sliding window would multiply the time. Headers of the classical tools are counted only once, and their unchunked results are reported too."],
    ["两种记账：“原始压缩率”只算压缩后的数据；“调整后压缩率”再加上模型大小（每个参数 2 字节）。后者相当于信息论里的“两部分编码”：先传模型，再传用模型压缩的数据，也就是最小描述长度（MDL）原则。作者还在不同大小的数据集 enwik7/8/9 上改变 Transformer 的大小，看调整后压缩率怎样变化。", "Two ways to keep the books: the raw rate counts only the compressed data; the adjusted rate also adds the model size (2 bytes per parameter). The latter is an information-theoretic two-part code: send the model, then the data compressed with it, i.e. the minimum description length (MDL) principle. The authors also vary Transformer size on datasets of different sizes, enwik7/8/9, to see how the adjusted rate changes."],
  ],
  tradeoff: [
    "论文最醒目的那组数字，是在不计模型大小的前提下得到的。计入模型后，Chinchilla 70B 在三份数据上都约为 14000%；作者认为，基础模型要在数据量达到 TB 级甚至更大时才可能得到有意义的调整后压缩率。参数本身也压不下去：用 gzip 或 LZMA2 压一个 3800 万参数模型的 16 位权重，只能压到 92.2% 和 89.1%。即便只看原始压缩率，实验条件也有限制：数据切成 2048 字节且块间互不参考；图像只用灰度，并逐行展平，损失了部分二维相关性；音频被压成 8 位；每个图像和音频字节都要除以 2，丢掉的那一位作为额外开销补传；模型只给出前 100 个候选词元，概率是近似的（作者说这“几乎完全”恢复了分布）。摘要里的对比也混用了设置：PNG 的 58.5% 是不切块的结果，FLAC 的 30.3% 是切块的结果；而且不切块时，通用工具 LZMA2（57.9%）本身已略胜 PNG（58.5%）。摘要中 Chinchilla 70B 的 43.4%/16.4% 与表 1 的 48.0%/21.0% 不一致。运行时间方面，论文没有给出具体数字，只说 Transformer 的运行时间“已经很长”。逐步更新模型、边编码边学习的“序贯编码”在文中讨论过，但没有实测。",
    "The headline result ignores the model. With the model counted, Chinchilla 70B sits at about 14,000% on all three datasets; the authors say a foundation model needs datasets on the order of terabytes or more before its adjusted rate becomes non-trivial. The parameters themselves do not shrink much either: gzip and LZMA2 only reach 92.2% and 89.1% on the 16-bit weights of a 38M-parameter model. Even the raw-rate evaluation is restricted: data is cut into 2048-byte chunks with no history; images are grayscale only and flattened row by row, which loses some 2-D correlation; audio is reduced to 8 bits; every image and audio byte is halved, and the dropped bit is sent back as overhead; and the model exposes only its top 100 next tokens, so the probabilities are approximate (the authors say this “almost fully” recovers the distribution). The abstract's comparison also mixes settings: PNG's 58.5% is unchunked while FLAC's 30.3% is chunked, and unchunked, the general-purpose LZMA2 (57.9%) already edges out PNG (58.5%). The abstract's 43.4%/16.4% for Chinchilla 70B disagrees with Table 1's 48.0%/21.0%. The paper gives no timing numbers and only calls the Transformer running time “already very long”. Prequential coding, where the model learns as it codes, is discussed but not evaluated.",
  ],
  legacy: [
    "这篇论文常被当作“预测即压缩”这一观点在大语言模型时代的代表性参考。它让人习惯把对数损失和“每字节比特数”直接读成压缩率；把上下文学习解释为压缩器对新数据类型的快速适应；把缩放规律重新表述为两部分编码的取舍：数据集越小，值得用的模型就越小。论文还把压缩器当成生成模型来采样（连 gzip 也可以），用这种方式直观展示两者的等价：给定一行图像的前半段，让 gzip 和 Chinchilla 续写后半段，两者都不连贯，但 Chinchilla 的结果噪声少得多。DeepMind 公开了代码（github.com/google-deepmind/language_modeling_is_compression），但说明中写明不提供 Chinchilla 的权重。以上关于影响的说法是解读，没有对照引用数据核实。",
    "The paper is widely used as a modern reference for the “prediction is compression” view of large language models. It made it common to read log-loss and bits per byte directly as compression rates; it framed in-context learning as a compressor quickly adapting to a new kind of data; and it recast scaling laws as a two-part-code trade-off in which a smaller dataset justifies only a smaller model. It also sampled from compressors as generative models, gzip included, to make the equivalence concrete: given the first half of an image row, both gzip and Chinchilla continue it incoherently, but Chinchilla's output is much less noisy. DeepMind released code (github.com/google-deepmind/language_modeling_is_compression), though the README says Chinchilla's weights are not provided. These statements about influence are interpretive and were not checked against citation data.",
  ],
  modules: ["arithmetic", "entropy", "learned"],
});


