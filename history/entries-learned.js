"use strict";

/* Learned compression: pixel-by-pixel models, multiscale models, fitting to one image.
   PixelRNN/PixelCNN, L3C, SReC, FNLIC. */

defineEntry("pixelcnn", {
  short: ["PixelCNN", "PixelCNN"],
  parentNotes: {
    calic: [
      "思路上的传承：和 CALIC 一样按光栅顺序，用已解码的邻居推出当前像素的概率，只是把手工规则换成了在大量图片上训练出的网络。（论文本身没有引用 CALIC。）",
      "An heir in spirit: like CALIC it walks the image in raster order and turns already-decoded neighbors into a probability for the current pixel, but hand-made rules give way to a network trained on many images. (The paper itself does not cite CALIC.)",
    ],
    arithmetic: [
      "网络只给出概率，真正变成比特要靠算术编码。一个值的码长约为 −log₂p，所以模型在测试图上的负对数似然就等于压缩后的大小。",
      "The network only produces probabilities; arithmetic coding turns them into bits. A value costs about −log₂p bits, so the model's negative log-likelihood on a test image is exactly its compressed size.",
    ],
  },
  hook: [
    "让神经网络读完已经解码的像素，给下一个像素的 256 种取值各打一个概率。",
    "A neural network reads the pixels decoded so far and gives each of the 256 possible next values a probability.",
  ],
  problem: [
    "CALIC、JPEG-LS 这类编码器靠人设计的几条规则猜像素：看梯度、把上下文分成几类，JPEG-LS 还假设残差呈某种固定形状。这些规则抓得住平滑区和直边，却抓不住纹理、物体轮廓这类更复杂的规律。能不能让机器自己从大量图片里学会“下一个像素大概是多少”？",
    "Coders such as CALIC and JPEG-LS guess pixels with a few human-designed rules: look at gradients, sort the context into a few classes, and in JPEG-LS also assume the residual has a fixed shape. Such rules capture smooth areas and straight edges but miss richer regularities like textures and object outlines. Could a machine learn “what the next pixel probably is” from a large collection of images by itself?",
  ],
  idea: () => [
    `压缩的关键是概率估得准，${term("arithmetic-coding")}会把概率 p 变成约 −log₂p 比特。PixelCNN 把图像看成按${term("raster-scan")}排好的一串数，用${term("neural-network")}逐个预测：<b>每个值的完整${term("distribution")}只取决于它前面已经出现的值</b>，这就是${term("autoregressive-model")}。为了不让网络“偷看”还没解码的像素，卷积核里对应未来位置的权重被强制置零（称为掩码卷积）。网络输出的不是一个猜测值，而是 0–255 每个值的概率，所以多峰、不对称的情况也能表达。`,
    `What matters in compression is how good the probabilities are: ${term("arithmetic-coding")} turns a probability p into about −log₂p bits. PixelCNN treats the image as a sequence of numbers in ${term("raster-scan")} order and predicts them one at a time with a ${term("neural-network")}: <b>the full ${term("distribution")} of each value depends only on the values before it</b>. That is an ${term("autoregressive-model")}. To keep the network from “peeking” at pixels not yet decoded, the convolution weights that would touch future positions are forced to zero (a masked convolution). The output is not a single guess but a probability for every value 0–255, so lopsided or two-peaked cases can be expressed too.`,
  ],
  figure: () => {
    const rows = [[110, 112, 114, 116, 118], [112, 114, 116, 118, 120], [114, 117, "?", "", ""], ["", "", "", "", ""], ["", "", "", "", ""]];
    const grid = rows.map((row, j) => row.map((v, i) => {
      const x = 10 + i * 32, y = 40 + j * 26;
      if (v === "?") return fig.box(x, y, 30, 24, "?", "fig-box-accent");
      if (v === "") return fig.box(x, y, 30, 24, "", "fig-box-muted");
      return fig.box(x, y, 30, 24, '<tspan class="fig-small">' + v + "</tspan>");
    }).join("")).join("");
    const probs = [0.01, 0.02, 0.03, 0.05, 0.09, 0.15, 0.25, 0.17, 0.10, 0.06, 0.04, 0.02, 0.01];
    const bars = probs.map((p, i) => '<rect class="fig-box ' + (i === 6 ? "fig-box-accent" : "") + '" x="' + (322 + i * 10) + '" y="' + (150 - p * 360) + '" width="8" height="' + p * 360 + '"/>').join("");
    return figSvg(640, 228,
      fig.text(90, 28, L("已解码的像素", "Pixels decoded so far"), "fig-small fig-muted-text") +
      grid +
      fig.text(10, 190, L("实线：已解码　虚线：还没解码", "solid: decoded · dashed: not yet"), "fig-small fig-muted-text", "start") +
      fig.arrow(176, 105, 206, 105) +
      fig.text(248, 74, L("掩码卷积", "masked conv"), "fig-small fig-muted-text") +
      fig.box(210, 83, 76, 44, "CNN", "fig-box-dark") +
      fig.arrow(290, 105, 318, 105) +
      fig.text(387, 28, L("下一个值的概率", "Odds for the next value"), "fig-small fig-muted-text") +
      bars + fig.line(320, 150, 452, 150) +
      fig.text(387, 54, "0.25", "fig-small fig-accent-text") +
      fig.text(326, 166, "112", "fig-small fig-muted-text") +
      fig.text(387, 166, "118", "fig-small fig-accent-text") +
      fig.text(448, 166, "124", "fig-small fig-muted-text") +
      fig.arrow(458, 105, 490, 105) +
      fig.box(494, 83, 136, 44, L("算术编码", "Arithmetic coder")) +
      fig.text(562, 148, L("118 → 2 比特", "118 → 2 bits"), "fig-strong") +
      fig.text(562, 166, "−log₂ 0.25 = 2", "fig-small fig-mono fig-muted-text") +
      fig.text(10, 214, L("解码时每个子像素都要跑一次网络：一张 768×512 彩图约 118 万次，只能一个接一个。",
        "Decoding runs the network once per sub-pixel: about 1.18 million runs for a 768×512 color image, one after another."), "fig-small fig-muted-text", "start"),
      L("PixelCNN：读已解码像素，输出下一个值的概率，再交给算术编码", "PixelCNN: read decoded pixels, output odds for the next value, hand them to an arithmetic coder"));
  },
  caption: [
    "左上方已解码的像素送进网络，网络把较高的概率给了 118 附近。真实值正是 118，拿到 0.25，算术编码只花 2 比特；若模型只给它 1/256，就要 8 比特。底下一行是代价：每个值都得等前一个解完。",
    "The decoded pixels above and to the left go into the network, which puts high probability around 118. The true value is 118 and gets 0.25, so the arithmetic coder spends only 2 bits; had the model given it 1/256, it would cost 8. The bottom line is the price: every value waits for the one before it.",
  ],
  how: [
    ["按光栅顺序排好像素；每个像素再拆成 R、G、B 三个子像素，G 可以参考同一像素的 R，B 可以参考 R 和 G。", "Order the pixels in raster order and split each into its R, G, B sub-pixels; G may look at the same pixel's R, and B at R and G."],
    ["网络读入此前所有的值：PixelCNN 用掩码卷积，PixelRNN 用逐行或沿对角线推进的 LSTM（一种带记忆的循环网络），最后输出 256 个值上的概率。", "The network reads all earlier values, using masked convolutions (PixelCNN) or LSTMs, a kind of recurrent network with memory, sweeping row by row or diagonally (PixelRNN), and outputs probabilities over the 256 values."],
    () => [
      `在大量图片上训练，目标是让真实值的${term("negative-log-likelihood")}尽量小，也就是让平均码长尽量短。`,
      `Train on many images to make the ${term("negative-log-likelihood")} of the true values as small as possible, which is the same as making the average code length short.`,
    ],
    ["压缩时把每个概率交给算术编码器；解码器用同一个网络，解出一个值、把它送回网络、再算下一个值的概率。", "To compress, hand each probability to an arithmetic coder. The decoder runs the same network: decode a value, feed it back, compute the next probability."],
  ],
  tradeoff: [
    "解码极慢：每个子像素都要等前一个解完才能跑下一次网络，无法并行。模型大、要 GPU，而且编码端和解码端的浮点计算必须逐位一致，否则概率差一点就解不出来。原论文只在 32×32、64×64 这类小图上报告似然（CIFAR-10 上约 3 比特/子像素，原始数据是 8 比特），并没有做成真正的压缩器。",
    "Decoding is extremely slow: each sub-pixel waits for the previous one before the network can run again, so nothing runs in parallel. The model is large and needs a GPU, and encoder and decoder must compute bit-identical floating-point results, or slightly different probabilities make the stream undecodable. The paper only reported likelihoods on small images such as 32×32 and 64×64 (about 3 bits per sub-pixel on CIFAR-10, versus 8 raw) and never built an actual compressor.",
  ],
  legacy: [
    "PixelCNN++（2017）把 256 类输出换成几个“离散逻辑斯谛分布”的混合，每个子像素要输出的数少得多、训练更快；L3C、Mentzer 2020、SReC 和 Bai 2021 都沿用了这种输出形式。L3C 和 SReC 为了摆脱逐像素串行，改成多尺度并行预测；IDF 等方法也沿用“网络给出离散分布、交给熵编码”的做法。学习型有损编码也借用同样的上下文模型来给潜变量估概率。",
    "PixelCNN++ (2017) replaced the 256-way output with a mixture of a few discretized logistic distributions, which needs far fewer output values per sub-pixel and trains faster; L3C, Mentzer 2020, SReC, and Bai 2021 all adopted this form of output. L3C and SReC switched to parallel multiscale prediction to escape the pixel-by-pixel chain, and IDF and others kept the pattern “the network outputs a discrete distribution, an entropy coder writes it”. Learned lossy codecs borrowed the same kind of context model to estimate probabilities for their latents.",
  ],
  modules: ["learned", "context", "arithmetic", "entropy"],
});

defineEntry("l3c", {
  short: ["L3C", "L3C"],
  parentNotes: {
    pixelcnn: [
      "沿用逐子像素的离散概率和 PixelCNN++ 的逻辑斯谛混合输出，但不再一个像素一个像素地串行：同一层的所有位置一次算完。",
      "Keeps the per-sub-pixel discrete probabilities and PixelCNN++'s logistic-mixture output, but drops the pixel-by-pixel chain: every position in a level is computed at once.",
    ],
    hyperprior: [
      "论文自己指出与 Hyperprior 相似：先传一层学出来的辅助特征，再用它预测下一层的概率。L3C 把这个想法用于无损，并递归叠了三层。",
      "The paper itself notes the resemblance to the hyperprior: send a learned layer of side features, then use it to predict the next layer's probabilities. L3C applies this to lossless coding and stacks it three levels deep.",
    ],
  },
  hook: [
    "先传几张很小的、学出来的“草图”，再以草图为条件，一次性预测所有像素的概率。",
    "Send a few tiny learned “sketches” first, then predict every pixel's probability from them in one go.",
  ],
  problem: [
    "PixelCNN 预测得准，但解码时每个子像素都要跑一次网络，一张全尺寸照片要等很久，没法实用。另一边，PNG、WebP、JPEG 2000 这些实用编码器又明显压不过它。需要一种既用神经网络估概率、又能并行解码的结构。",
    "PixelCNN predicts well, but decoding runs the network once per sub-pixel, so a full-size photo takes far too long to be practical. Meanwhile practical coders such as PNG, WebP, and JPEG 2000 compress clearly worse. What was needed was a structure that uses a neural network for probabilities yet decodes in parallel.",
  ],
  idea: () => [
    `串行的根源是“当前像素只能参考它前面的像素”。L3C 换了参考对象：<b>先把图像提炼成更小的辅助特征（${term("latent")}）传过去，再让所有像素同时以这些特征为条件</b>。特征本身也照此办理：以更小一层为条件，最小的一层直接写出。好比先寄一张缩略草图，对方照着草图把整幅画同时补全，而不是一笔一笔地等。草图由网络和压缩目标一起学出来，所以它记下的正好是预测细节最需要的信息。`,
    `The chain exists because “a pixel may only look at the pixels before it”. L3C changes what pixels look at: <b>first distill the image into smaller side features (${term("latent", "latents")}) and send them, then let all pixels be predicted at once given those features</b>. The features are handled the same way, conditioned on a still smaller level, and the smallest level is written as is. It is like mailing a thumbnail sketch first, so the receiver can fill in the whole painting at once instead of waiting stroke by stroke. The sketch is learned together with the compression goal, so it records exactly what predicting the details needs most.`,
  ],
  figure: () => {
    const shades = [[96, 104, 118, 140, 160], [100, 110, 128, 150, 168], [104, 118, 138, 160, 176], [110, 126, 146, 166, 182], [116, 134, 154, 172, 188]];
    return figSvg(640, 262,
      fig.text(10, 22, L("编码：每个 E 把上一层缩小一半并提炼", "Encode: each E halves the previous level and distills it"), "fig-small fig-accent-text", "start") +
      fig.arrow(125, 45, 195, 45) + fig.text(160, 38, "E⁽¹⁾", "fig-small") +
      fig.arrow(262, 45, 325, 45) + fig.text(293, 38, "E⁽²⁾", "fig-small") +
      fig.arrow(364, 45, 425, 45) + fig.text(395, 38, "E⁽³⁾", "fig-small") +
      fig.pixels(20, 75, shades, 20) +
      fig.box(200, 97, 56, 56, "", "fig-box-blue") +
      fig.box(330, 111, 28, 28, "", "fig-box-blue") +
      fig.box(430, 118, 14, 14, "", "fig-box-blue") +
      fig.text(70, 192, L("x 原图 H×W", "x image H×W"), "fig-small") +
      fig.text(228, 192, "z⁽¹⁾ · H/2", "fig-small") +
      fig.text(344, 192, "z⁽²⁾ · H/4", "fig-small") +
      fig.text(437, 192, "z⁽³⁾ · H/8", "fig-small") +
      fig.arrow(425, 214, 364, 214) + fig.text(395, 230, "D⁽³⁾", "fig-small") +
      fig.arrow(325, 214, 262, 214) + fig.text(293, 230, "D⁽²⁾", "fig-small") +
      fig.arrow(195, 214, 125, 214) + fig.text(160, 230, "D⁽¹⁾", "fig-small") +
      fig.text(10, 252, L("解码：从最小的 z⁽³⁾ 开始，每个 D 一次给出上一层所有位置的概率", "Decode: start from the smallest z⁽³⁾; each D gives the odds for every position of the next level at once"), "fig-small fig-accent-text", "start") +
      fig.box(475, 70, 158, 108, "", "fig-box-warn") +
      fig.text(554, 92, L("解码要跑几次网络", "Network runs to decode"), "fig-small fig-strong") +
      fig.text(554, 118, L("L3C：3 次", "L3C: 3"), "fig-accent-text") +
      fig.text(554, 142, L("PixelCNN：786,432 次", "PixelCNN: 786,432"), "fig-small") +
      fig.text(554, 162, L("（512×512 彩图）", "(512×512 color image)"), "fig-small fig-muted-text"),
      L("L3C：三级学出来的特征，由粗到细并行解码", "L3C: three levels of learned features, decoded coarse to fine in parallel"));
  },
  caption: [
    "上排是编码：每个 E 把上一层缩小一半，提炼成 5 个通道、每个值只有 25 档的特征。下排是解码：从最小的 z⁽³⁾ 开始，每个 D 一次算出上一层所有位置的概率。解一张 512×512 彩图，L3C 只跑 3 次网络，原始 PixelCNN 要跑 78 万多次。",
    "The top row encodes: each E halves the previous level and distills it into features with 5 channels, each value taking one of 25 levels. The bottom row decodes: starting from the smallest z⁽³⁾, each D computes the odds for every position of the next level at once. For a 512×512 color image L3C runs its networks 3 times; the original PixelCNN runs over 780,000 times.",
  ],
  how: [
    ["三个特征提取器 E⁽¹⁾、E⁽²⁾、E⁽³⁾ 逐级把图像缩小一半，得到 z⁽¹⁾、z⁽²⁾、z⁽³⁾，每个值都量化到 25 档之一。", "Three feature extractors E⁽¹⁾, E⁽²⁾, E⁽³⁾ halve the image level by level, giving z⁽¹⁾, z⁽²⁾, z⁽³⁾; every value is quantized to one of 25 levels."],
    ["最粗的 z⁽³⁾（边长只有原图 1/8）不建模，按均匀分布直接写出，只占总码率约 4%。", "The coarsest z⁽³⁾, one eighth of the original side length, is not modeled but written with a uniform distribution; it takes about 4% of the total rate."],
    ["预测器 D⁽³⁾ 读 z⁽³⁾，一次输出 z⁽²⁾ 每个位置的分布；D⁽²⁾ 再给出 z⁽¹⁾ 的；D⁽¹⁾ 最后给出每个像素 R、G、B 的逻辑斯谛混合分布。", "Predictor D⁽³⁾ reads z⁽³⁾ and outputs the distribution for every position of z⁽²⁾ at once; D⁽²⁾ does the same for z⁽¹⁾; D⁽¹⁾ finally gives a logistic mixture for each pixel's R, G, B."],
    ["这些概率交给算术编码器。解码顺序相同：解出一层，就能算出下一层全部的概率。", "These probabilities drive an arithmetic coder. Decoding follows the same order: once a level is decoded, all probabilities for the next level can be computed."],
    ["E 和 D 一起训练，目标是所有层加起来的总比特数最小。", "E and D are trained together to minimize the total bits over all levels."],
  ],
  tradeoff: [
    "速度是用码率换的：同一层的像素互相看不到，只能靠上一层的特征。在 PixelCNN 最擅长的 32×32 小图上，L3C 的输出比原始 PixelCNN 大约 24%。全尺寸照片上它胜过 PNG、WebP 和 JPEG 2000，但仍不如手工设计的 FLIF（FLIF 在三个测试集上小约 4%–13%），而且要有 GPU 才快。",
    "Speed is bought with bits: pixels in the same level cannot see each other and rely only on the coarser features. On 32×32 images, where PixelCNN shines, L3C's output is about 24% larger than the original PixelCNN's. On full-size photos it beats PNG, WebP, and JPEG 2000, but is still behind the hand-designed FLIF (whose files are about 4–13% smaller on the three test sets), and it needs a GPU to be fast.",
  ],
  legacy: [
    "“先传粗的、再并行预测细的”成了学习型无损压缩的一条常见路线。SReC 用普通的平均缩小图代替学出的特征；Mentzer 等人 2020 年把粗层换成一张 BPG 有损底图，开出了“底图 + 残差”的路线；FNLIC 沿用 L3C 的训练数据设置，并把潜变量改成为每张图单独优化。",
    "“Send the coarse part, then predict the fine part in parallel” became a common route for learned lossless coders. SReC replaced the learned features with plain averaged downscales; Mentzer et al. (2020) swapped the coarse level for a lossy BPG base image, opening the base-plus-residual line; FNLIC kept L3C's training-data setup and made the latents optimized separately for each image.",
  ],
  modules: ["learned", "arithmetic", "entropy"],
});

defineEntry("srec", {
  short: ["SReC", "SReC"],
  parentNotes: {
    l3c: [
      "保留了 L3C 三级“由粗到细”的结构和逻辑斯谛混合输出，但把学出来的特征换成普通的平均缩小图，并在每个 2×2 块内加了少量串行预测。",
      "Keeps L3C's three coarse-to-fine levels and logistic-mixture output, but replaces the learned features with plain averaged downscales and adds a little sequential prediction inside each 2×2 block.",
    ],
  },
  hook: [
    "把压缩改写成“无损超分辨率”：只存一张 1/8 尺寸的小图，再一级一级精确地放大回去。",
    "Recast compression as lossless super-resolution: store a 1/8-size thumbnail, then enlarge it back exactly, one level at a time.",
  ],
  problem: [
    "L3C 证明多尺度可以并行，但它的粗层是另一个网络算出来的特征，要额外训练一套编码网络。L3C 的论文还发现：直接用缩小的 RGB 图当粗层，效果明显变差。普通缩小图真的不行吗？还是用法不对？",
    "L3C showed that multiscale coding can run in parallel, but its coarse levels are features computed by another network, which means training an extra set of encoders. The L3C paper also found that simply using downscaled RGB images as the coarse levels worked clearly worse. Are plain thumbnails really useless, or were they used the wrong way?",
  ],
  idea: () => [
    `缩小图里的每个点是一个 2×2 块的平均值。<b>只要平均值保存得足够精确，块里四个像素知道三个，第四个就能直接算出来</b>，所以每块只需编码 3 个像素，缩小图里的信息一点没浪费。剩下的事就像超分辨率：看着小图猜大图。不同的是这里不只猜一个最可能的画面，而是给每个像素一个${term("distribution")}，再用${term("arithmetic-coding")}写出真实值。块内三个像素依次预测，后一个能参考前一个；不同块之间全部并行。`,
    `Each point of the thumbnail is the average of a 2×2 block. <b>If that average is stored exactly, knowing three of the four pixels gives the fourth by arithmetic</b>, so each block only needs 3 pixels coded and nothing in the thumbnail is wasted. What remains is like super-resolution: guess the large image from the small one. The difference is that instead of one most-likely picture, the network gives each pixel a ${term("distribution")}, and ${term("arithmetic-coding")} writes the true value. The three pixels in a block are predicted in turn, each seeing the ones before it; all blocks run in parallel.`,
  ],
  figure: () => {
    const low = [[113, 114, 116], [114, 115, 117], [115, 116, 118]];
    const lowGrid = low.map((row, j) => row.map((v, i) =>
      fig.box(10 + i * 36, 84 + j * 28, 34, 26, v, i === 1 && j === 1 ? "fig-box-accent" : "")).join("")).join("");
    const block = [["①112", "②116"], ["③114", "④119"]];
    const blockGrid = block.map((row, j) => row.map((v, i) =>
      fig.box(296 + i * 60, 86 + j * 40, 58, 38, v, i === 1 && j === 1 ? "fig-box-muted" : "fig-box-accent")).join("")).join("");
    const levels = [L("1/8 · 原样存", "1/8 · stored raw"), "1/4", "1/2", L("原图", "full size")];
    return figSvg(640, 240,
      levels.map((t, i) => fig.box(10 + i * 140, 14, 110, 30, t, i === 0 ? "fig-box-blue" : "")).join("") +
      [124, 264, 404].map(x => fig.arrow(x, 29, x + 22, 29)).join("") +
      fig.text(560, 33, L("每步放大 2 倍", "each step ×2"), "fig-small fig-muted-text", "start") +
      fig.text(10, 72, L("放大一步，看一个块：", "One step, one block:"), "fig-small fig-muted-text", "start") +
      lowGrid +
      fig.text(10, 186, L("115 = 115.25 取整", "115 = 115.25 rounded"), "fig-small", "start") +
      fig.text(10, 202, L("余数 ¼ 另存：2 比特", "remainder ¼ kept: 2 bits"), "fig-small fig-muted-text", "start") +
      fig.arrow(124, 126, 164, 126) +
      fig.text(208, 96, L("超分网络", "super-res net"), "fig-small fig-muted-text") +
      fig.box(168, 104, 80, 44, "CNN", "fig-box-dark") +
      fig.arrow(252, 126, 292, 126) +
      blockGrid +
      fig.text(430, 104, L("①②③ 依次编码", "①②③ coded in turn"), "fig-small fig-accent-text", "start") +
      fig.text(430, 120, L("（用网络给的概率）", "(with the net's odds)"), "fig-small fig-muted-text", "start") +
      fig.text(430, 146, L("④ 不用编码", "④ costs nothing"), "fig-small fig-strong", "start") +
      fig.text(430, 162, L("直接算出来", "it is computed"), "fig-small fig-muted-text", "start") +
      fig.text(320, 226, "④ = 4 × 115.25 − 112 − 116 − 114 = 119", "fig-mono"),
      L("SReC：从小图逐级放大，每个 2×2 块只编码三个像素", "SReC: enlarge level by level; each 2×2 block codes only three pixels"));
  },
  caption: [
    "左边小图里的 115 是右边 2×2 块的平均（精确值 115.25，取整多出的 ¼ 用 2 比特另存）。①②③ 按网络给的概率依次编码；④ 不用编码，用精确平均一减就得到 119。整幅图要经过三级这样的放大：1/8 → 1/4 → 1/2 → 原图。",
    "The 115 in the thumbnail is the average of the 2×2 block on the right (exactly 115.25; the ¼ lost in rounding is stored separately in 2 bits). Pixels ①②③ are coded in turn with the network's odds; ④ is not coded at all, since subtracting from the exact average gives 119. The whole image goes through three such enlargements: 1/8 → 1/4 → 1/2 → full size.",
  ],
  how: [
    ["对图像反复做 2×2 平均，得到 1/2、1/4、1/8 三级小图。每级取整成 0–255 的整数，取整余数（−¼、0、¼、½ 之一）每个用 2 比特原样存下。", "Average 2×2 blocks repeatedly to get 1/2, 1/4, and 1/8 thumbnails. Each level is rounded to integers 0–255, and the rounding remainder (one of −¼, 0, ¼, ½) is stored as is in 2 bits."],
    ["最小的 1/8 图直接存原始像素；它只有原图 1/64 的像素，占不了多少比特。", "The smallest, 1/8 thumbnail is stored as raw pixels; with 1/64 of the pixels it costs little."],
    ["每一级，网络看着小图，按 ①→②→③ 的顺序给块内像素输出逻辑斯谛混合分布（每个像素内也按 R→G→B），算术编码器据此写出真实值。", "At each level the network looks at the thumbnail and outputs a logistic mixture for pixels ①, ②, ③ in that order (and R→G→B within each pixel); an arithmetic coder writes the true values with them."],
    ["第 ④ 个像素由“4 × 精确平均 − 其余三个”算出，不占比特。", "Pixel ④ is computed as 4 × exact average minus the other three, costing no bits."],
    ["解码时从 1/8 图开始逐级放大；每一级按 ①②③ 跑几轮网络，每轮里所有块同时计算。", "Decoding starts from the 1/8 thumbnail and enlarges level by level; each level runs a few network passes in the order ①②③, with all blocks computed together in each pass."],
  ],
  tradeoff: [
    "粗层是固定的平均，不能像 L3C 的特征那样学会“该记什么”，所有细节都得靠网络在每一级猜，纹理越杂越难猜。取整余数几乎是随机的，基本压不动，在 Open Images 上约占总码率的四分之一。它仍要 GPU，比 PNG、WebP 这类传统编码器慢得多；在 64×64 小图上也不如更慢的 IDF。",
    "The coarse levels are fixed averages, so unlike L3C's features they cannot learn what is worth remembering; every detail must be guessed by the network at each level, and busy textures are hard to guess. The rounding remainders are nearly random and barely compress; on Open Images they make up about a quarter of the file. It still needs a GPU and is much slower than traditional coders such as PNG and WebP; on 64×64 images it also trails the slower IDF.",
  ],
  legacy: [
    "SReC 的消融实验把功劳拆得很清楚：把 L3C 的特征直接换成缩小图，码率变差；加上“精确平均”带来的约束（已知平均值后，每个像素的可能取值范围变窄），追平 L3C；再加上块内 ①→②→③ 的依次预测，才明显胜过 L3C（Open Images 上约 2.7 对 3.0 比特/子像素），也胜过 FLIF。“把图拆成交错的几组像素，先解一部分、再以它为条件并行解其余部分”后来在学习型编码里很常见。",
    "SReC's ablations split the credit clearly: swapping L3C's features for plain thumbnails made things worse; adding the constraints the exact average implies (knowing it narrows the range each pixel can take) caught up with L3C; adding the ①→②→③ order inside each block is what clearly beat L3C (about 2.7 vs 3.0 bits per sub-pixel on Open Images), and FLIF too. Splitting an image into interleaved groups of pixels, decoding some first and the rest in parallel given them, became common in learned coding.",
  ],
  modules: ["learned", "arithmetic", "prediction"],
});

defineEntry("fitted", {
  short: ["FNLIC", "FNLIC"],
  parentNotes: {
    "cool-chic-2023": ["“为每张图现场训练、把模型写进文件”这个做法来自有损的 COOL-CHIC：潜变量网格和超小网络都按单张图优化。FNLIC 把它用到无损压缩上，并加了一个不占比特的预训练模型打底。", "The practice of training on each image and putting the model in the file comes from the lossy COOL-CHIC: latent grids and tiny networks optimized for one image. FNLIC applies it to lossless compression and adds a pre-trained model, which costs no bits, as a starting point."],
    "c3-2024": ["C3 表明按图过拟合的编码器在有损方向能追上 VVC，同时解码很便宜；FNLIC 在无损方向沿用同样的权衡：更好的拟合与模型本身的比特开销、编码时间之间的取舍（这是本站的概括：FNLIC 并未直接沿用 C3 的具体技术，二者同属按图拟合路线）。", "C3 showed that per-image fitted codecs can match VVC in lossy coding while staying cheap to decode; FNLIC carries the same trade-off into lossless coding: better fitting against the bits of the model itself and the encoding time (the site's framing: FNLIC does not reuse a specific C3 technique; both belong to the per-image fitting line)."],
    l3c: [
      "沿用 L3C 一类“潜变量 + 网络给像素分布”的结构，预拟合模型的训练数据也照 L3C 的方式挑选；不同的是潜变量不再由编码网络算出，而是为每张图直接优化。",
      "Uses the same kind of structure as L3C (latents plus a network that outputs pixel distributions), and picks its pre-fitting training data the way L3C did; the difference is that the latents are no longer computed by an encoder network but optimized directly for each image.",
    ],
    pixelcnn: ["分布形式沿用 PixelCNN 一脉：每个子像素用逻辑斯谛分布，并采用 PixelCNN++ 的 R→G→B 弱依赖；预拟合的先验本身也是一个轻量的自回归模型。", "Its distributions follow the PixelCNN line: a logistic distribution per sub-pixel with PixelCNN++'s weak R→G→B dependence, and the pre-fitted prior is itself a lightweight autoregressive model."],
  },
  hook: [
    "为每张图现场训练一个小网络，把网络本身也写进文件；再配一个不占比特的通用模型打底。",
    "Train a small network on each image and put the network itself in the file, backed by a general model that costs no bits.",
  ],
  problem: [
    "L3C、SReC 这类模型要在大数据集上学会“所有照片的规律”，网络必须很大，解码计算很重；遇到训练集里少见的图（病理切片、遥感、古地图），预测还会变差。另一条路是为每张图单独训练，但训练出的网络也得传给解码器，网络一大，参数的比特就把省下的比特吃掉了。",
    "Models such as L3C and SReC must learn “the regularities of all photos” from a large dataset, so the network has to be big and decoding is heavy; on images unlike the training set (pathology slides, satellite views, old maps) their predictions also get worse. The alternative is to train for each image separately, but then the trained network must be sent to the decoder too, and a bigger network spends more bits on its own parameters than it saves.",
  ],
  idea: () => [
    `一张图的规律比整个数据集简单得多，所以<b>专为这张图拟合的小网络，就能预测得和通用的大网络差不多准</b>，解码也快得多。代价是这个小网络和它的${term("latent")}都得写进文件：总码率 = 模型参数的比特 + 像素在模型下的比特，两者此消彼长。FNLIC 再加一个在数据集上预先训练好的轻量${term("autoregressive-model")}：它随解码器一起发布，<b>不占文件里的任何比特</b>，先给出一份“先验”概率，按图拟合的部分只需学修正量。`,
    `One image has far simpler regularities than a whole dataset, so <b>a small network fitted to this one image can predict about as well as a large general network</b>, and decodes much faster. The price is that this small network and its ${term("latent", "latents")} must go into the file: total rate = bits for the model's parameters + bits for the pixels under the model, and lowering one raises the other. FNLIC adds a lightweight ${term("autoregressive-model")} pre-trained on a dataset. It ships with the decoder, so it <b>costs no bits in the file</b>; it gives a “prior” probability first, and the per-image part only has to learn corrections.`,
  ],
  figure: () => {
    const total = t => (40 + 120 * Math.exp(-4 * t)) + (5 + 110 * t);
    const X = t => 405 + t * 215, Y = v => 225 - v;
    const curve = f => "M" + Array.from({ length: 41 }, (_, k) => k / 40).map(t => X(t).toFixed(1) + " " + Y(f(t)).toFixed(1)).join(" L");
    let best = 0;
    for (let k = 0; k <= 100; k++) if (total(k / 100) < total(best)) best = k / 100;
    return figSvg(640, 252,
      fig.box(30, 20, 130, 40, L("预拟合网络", "Pre-fitted net"), "fig-box-blue") +
      fig.text(170, 36, L("在数据集上训练一次", "trained once on a dataset"), "fig-small fig-muted-text", "start") +
      fig.text(170, 52, L("随解码器发布：0 比特", "ships with decoder: 0 bits"), "fig-small fig-accent-text", "start") +
      fig.box(30, 95, 130, 40, L("按图拟合的小网络", "Per-image model"), "fig-box-accent") +
      fig.text(170, 111, L("只为这张图训练", "trained on this image only"), "fig-small fig-muted-text", "start") +
      fig.text(170, 127, L("权重 + 潜变量：要花比特", "weights + latents: cost bits"), "fig-small fig-strong", "start") +
      fig.path("M30 40 H16 V193") + fig.arrow(16, 193, 29, 193) +
      fig.arrow(95, 135, 95, 173) +
      fig.box(30, 175, 130, 36, '<tspan class="fig-mono fig-small">a·Θpre + Θfit</tspan>') +
      fig.arrow(160, 193, 196, 193) +
      fig.text(200, 189, L("每个像素的概率", "each pixel's odds"), "fig-small", "start") +
      fig.text(200, 205, L("→ 熵编码", "→ entropy coder"), "fig-small", "start") +
      fig.text(512, 20, L("示意：总码率 = 模型 + 数据", "Sketch: total = model + data"), "fig-small fig-muted-text") +
      fig.line(400, 35, 400, 225) + fig.line(400, 225, 630, 225) +
      fig.text(404, 44, L("比特", "bits"), "fig-small fig-muted-text", "start") +
      fig.text(628, 244, L("模型越大 →", "bigger model →"), "fig-small fig-muted-text", "end") +
      fig.path(curve(t => 40 + 120 * Math.exp(-4 * t)), "fig-dash") +
      fig.path(curve(t => 5 + 110 * t), "fig-dash") +
      '<path class="fig-arrow" d="' + curve(total) + '"/>' +
      fig.circle(X(best), Y(total(best)), 4, "fig-box-accent") +
      fig.text(X(best), Y(total(best)) - 10, L("最低", "lowest"), "fig-small fig-accent-text") +
      fig.text(628, 58, L("总计", "total"), "fig-small fig-strong", "end") +
      fig.text(628, 160, L("模型参数", "model params"), "fig-small fig-muted-text", "end") +
      fig.text(628, 202, L("像素数据", "pixel data"), "fig-small fig-muted-text", "end"),
      L("FNLIC：免费的通用先验加上按图拟合的小模型；模型越大，参数越贵", "FNLIC: a free general prior plus a small per-image model; bigger models cost more bits"));
  },
  caption: [
    "左：两部分合成每个像素的分布参数。a 是 36 个可调系数，让每张图自己决定先验信几分（a = 0 就完全不用先验）。右是示意图：模型太小预测不准，太大参数太贵，总码率在中间某处最低；免费的先验让小模型也能预测得准。",
    "Left: two sources combine into each pixel's distribution parameters. a is a set of 36 tunable numbers that lets each image decide how much to trust the prior (a = 0 ignores it). Right, a sketch: too small a model predicts poorly, too large a model costs too much to send, so the total is lowest somewhere in between; the free prior lets a small model predict well.",
  ],
  how: [
    ["预拟合：在约 36 万张照片上训练一个小的自回归网络。它把图像分成 4 组交错的子图，后一组以已解码的组为条件；这个网络内置在解码器里。", "Pre-fit: train a small autoregressive network on about 360,000 photos. It splits the image into 4 interleaved sub-images, each conditioned on the groups already decoded; this network is built into the decoder."],
    ["按图拟合：对要压的这张图，从头训练一组多分辨率潜变量和一个小解码网络，让它们输出分布参数的修正量 Θfit，最终参数是 a × Θpre + Θfit。", "Fit per image: for the image being compressed, train from scratch a set of multiresolution latents and a small decoder network that output a correction Θfit; the final parameters are a × Θpre + Θfit."],
    ["训练目标就是码率：像素的比特加潜变量的比特。训练完把网络权重量化，权重、潜变量和像素一并熵编码写进文件。", "The training goal is the rate itself: bits for the pixels plus bits for the latents. Afterwards the weights are quantized, and weights, latents, and pixels are all entropy-coded into the file."],
    ["解码：先读出权重和潜变量，跑一遍小网络和预拟合网络得到所有分布，再熵解码像素。", "Decode: read the weights and latents, run the small network and the pre-fitted network to get all distributions, then entropy-decode the pixels."],
  ],
  tradeoff: [
    "编码极慢：论文里一张 768×512 的图约需 14 万步优化，每 1000 步约 44 秒，合计约 100 分钟（少训练一些步可以换速度，码率会略升）。所以它只适合“压一次、看很多次”的场合。码率也不是最好：在 Kodak 上与 JPEG XL 基本持平（2.88 对 2.87 比特/子像素），在更大的 CLIC、DIV2K 图上才胜出；比 DLPR 等更重的神经方法差：Kodak 上相差不到 1%，后来的 PerLIC 论文复测，在 DIV2K 和 CLIC 上差 7%–8%。",
    "Encoding is very slow: in the paper a 768×512 image takes about 140,000 optimization steps at about 44 seconds per 1,000, roughly 100 minutes in all (fewer steps trade a little rate for speed). It suits only “compress once, view many times” uses. Its rate is not the best either: on Kodak it roughly ties JPEG XL (2.88 vs 2.87 bits per sub-pixel), pulling ahead only on the larger CLIC and DIV2K images, and it trails heavier neural methods such as DLPR: by under 1% on Kodak, and by 7–8% on DIV2K and CLIC when re-measured in the later PerLIC paper.",
  ],
  legacy: [
    "这是 2025 年的工作，影响还在形成中。它把有损压缩里 COOL-CHIC、C3 那种“为每张图过拟合”的思路用到了无损压缩上，并说明一个免费的通用先验能补上小模型的不足。解码时网络推理在 GPU 上只要约 13 毫秒，比 L3C 快 3 倍多；在病理、遥感、古地图这类训练集外的图上，它仍胜过 JPEG XL，而同样码率水平、只靠预训练的 LC-FDNet 在这些图上一个也没赢。",
    "This is 2025 work and its influence is still taking shape. It applied the per-image overfitting of lossy codecs such as COOL-CHIC and C3 to lossless compression, and showed that a free general prior can make up for a small model's weakness. The network work in decoding takes about 13 ms on a GPU, over 3× faster than L3C, and on images unlike the training set (pathology, satellite, old maps) it still beats JPEG XL, while LC-FDNet, a purely pre-trained model of similar rate, beats it on none of them.",
  ],
  modules: ["learned", "entropy", "ans"],
});
