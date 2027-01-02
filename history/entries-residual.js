"use strict";

/* Error-bounded coding (base + residual): Yea–Pearlman 2006, Mentzer 2020, Bai 2021. */

// A row of numbered cells, shared by the figures below.
const residualCells = (x, y, values, cls = () => "", w = 40, gap = 6) =>
  values.map((v, i) => fig.box(x + i * (w + gap), y, w, 28, v, cls(v, i))).join("");

defineEntry("yea", {
  short: ["两阶段小波近无损", "Yea–Pearlman 2006"],
  parentNotes: {
    ezw: [
      "第一阶段用的是 SPIHT：EZW 的直接改进版（Said 与 Pearlman 提出），按位平面先传最重要的小波系数，码流可以在任意一个比特处截断。",
      "The first stage is SPIHT, the direct refinement of EZW (by Said and Pearlman): it sends the most important wavelet coefficients first, bit-plane by bit-plane, so the stream can be cut at any bit.",
    ],
    "jpeg-ls": [
      "逐像素误差上限 δ 和步长 2δ+1 的残差量化，与 JPEG-LS 近无损模式用的是同一套规则（这套规则 1990 年代的近无损预测编码器就在用）；JPEG-LS 也是它的主要比较对象之一。",
      "Its per-pixel error bound δ and its step-2δ+1 residual quantizer are the same rule JPEG-LS's near-lossless mode uses (a rule near-lossless predictive coders had used since the 1990s); JPEG-LS is also one of its main comparisons.",
    ],
  },
  hook: [
    "先发一张小波有损底图，再发量化残差，把每个像素的误差压到 δ 以内；底图该花多少比特，编码时顺手就能算出来。",
    "Send a wavelet-coded lossy picture, then a quantized residual that pulls every pixel within δ, and work out during encoding how many bits the picture deserves.",
  ],
  problem: () => [
    `医学和遥感图像常常要求${term("near-lossless")}：每个像素最多差 δ 个灰度级。JPEG-LS、CALIC 这类预测编码器能保证这一点，但不能“先模糊、后清晰”地渐进传输，而且 δ 一大，预测就变差。小波编码器（SPIHT、JPEG 2000）可以渐进传输，但它们控制的是平均误差，不管最坏的那个像素。把两者拼起来（有损底图 + 残差）早有人做，可底图该给多少比特，只能一个码率一个码率地试：解码、相减、编残差、比较，非常慢。`,
    `Medical and remote-sensing images often need ${term("near-lossless")} coding: no pixel may be off by more than δ gray levels. Predictive coders such as JPEG-LS and CALIC guarantee this, but they cannot send a blurry preview first, and their predictions get worse as δ grows. Wavelet coders (SPIHT, JPEG 2000) do send blurry-to-sharp, but they control the average error, not the worst pixel. Combining the two (a lossy base plus a residual) had been tried, but the only way to choose the base's bit budget was trial and error: decode at many rates, subtract, code each residual, compare. That is slow.`,
  ],
  idea: () => [
    `用${term("two-stage-coding")}：小波底图之后，把残差按步长 2δ+1 量化，误差就不会超过 δ。关键在于什么时候停止细化底图：<b>底图细到一定程度后，剩下的残差就只是没有结构的噪声</b>。在那之前，小波编码器每多花 1 比特，能省下不止 1 比特的残差；过了那一点，多花的比特只是在描述噪声，不如直接把残差写下来。这一点在率失真理论里叫“临界码率”。更妙的是，残差变成噪声以后，它在小波域和像素域里统计出的熵相同，所以编码器用手头的小波系数就能边编码边估算残差要花多少比特，不需要反复解码。好比画肖像：开头每一笔都让人像更清楚，画到皮肤毛孔时就该停笔，改成直接标出差在哪里。`,
    `Use ${term("two-stage-coding")}: after the wavelet base, quantize the residual with step 2δ+1 so that no error exceeds δ. The crux is when to stop refining the base: <b>once the base is good enough, the residual left over is structureless noise</b>. Before that point, each extra bit spent by the wavelet coder saves more than one bit of residual; after it, extra bits only describe noise, and writing the residual down directly is cheaper. Rate-distortion theory calls this point the “critical rate”. Better still, once the residual is noise, its entropy is the same whether counted in the wavelet domain or in pixels, so the encoder can estimate the residual's cost from the wavelet coefficients it already holds, during encoding and without decoding again and again. Think of drawing a portrait: early strokes make the face much clearer, but by the time you are drawing skin pores you should stop and just mark where the drawing is off.`,
  ],
  figure: () => {
    const X = r => 70 + r * 230, Y = v => 196 - v * 38;
    const res = r => 1 + 3 * Math.exp(-2.5 * r);
    const curve = (f, color, width) => {
      const pts = [];
      for (let r = 0; r <= 2.001; r += 0.05) pts.push(X(r).toFixed(1) + " " + Y(f(r)).toFixed(1));
      return '<path d="M' + pts.join(" L") + '" fill="none" stroke="' + color + '" stroke-width="' + width + '"/>';
    };
    const best = Math.log(7.5) / 2.5;
    return figSvg(620, 250,
      fig.line(70, 196, 560, 196) + fig.line(70, 196, 70, 24) +
      fig.text(560, 214, L("底图码率 R →", "base rate R →"), "fig-small fig-muted-text", "end") +
      fig.text(76, 22, L("比特数", "bits"), "fig-small fig-muted-text", "start") +
      curve(r => r, "#4670a7", 2) + curve(res, "#9c642e", 2) + curve(r => r + res(r), "#265d49", 3) +
      fig.text(X(1.95), Y(1.95) - 8, L("底图", "base"), "fig-small", "end") +
      fig.text(X(1.95), Y(res(1.95)) + 16, L("残差", "residual"), "fig-small", "end") +
      fig.text(X(0.16), Y(0.16 + res(0.16)) - 6, L("总和", "total"), "fig-small fig-accent-text", "start") +
      fig.line(X(best), 40, X(best), 196, "fig-dash") +
      fig.circle(X(best), Y(best + res(best)), 4, "fig-box-accent") +
      fig.text(X(best), 34, L("在这里停：临界码率附近", "stop here: near the critical rate"), "fig-small fig-accent-text") +
      fig.text(X(best) - 10, 236, L("← 残差还有结构，继续细化", "← residual has structure: keep refining"), "fig-small fig-muted-text", "end") +
      fig.text(X(best) + 10, 236, L("残差只剩噪声 →", "residual is just noise →"), "fig-small fig-muted-text", "start"),
      L("底图码率与总码率的关系", "Base rate versus total rate"));
  },
  caption: [
    "示意曲线（不是实测数据）。底图越精细，底图本身越贵（蓝），残差越便宜（橙），两者之和（绿）先降后升。最低点大约在残差变成纯噪声的地方，Yea 与 Pearlman 的方法边编码边找到它。",
    "Illustrative curves, not measurements. A finer base costs more itself (blue) and leaves a cheaper residual (orange); their sum (green) falls and then rises. The minimum sits roughly where the residual turns into pure noise, and Yea and Pearlman's method finds it while encoding.",
  ],
  how: [
    ["对图像做小波变换，用 SPIHT 从最重要的系数开始，一个位平面一个位平面地编码。", "Wavelet-transform the image and code it with SPIHT, most important coefficients first, one bit-plane at a time."],
    ["编码过程中，用内存里尚未发送的小波“剩余部分”随时估算残差的熵；当“底图比特 + 残差估计”不再下降时，停止 SPIHT。", "While encoding, use the not-yet-sent wavelet leftovers in memory to keep a running estimate of the residual's entropy; stop SPIHT once “base bits + residual estimate” stops falling."],
    ["解出底图，逐像素算残差 e = 原图 − 底图，再按步长 2δ+1 量化：q = sign(e)·⌊(|e|+δ)/(2δ+1)⌋，误差保证 ≤ δ。", "Decode the base and compute the residual e = original − base for each pixel, then quantize with step 2δ+1: q = sign(e)·⌊(|e|+δ)/(2δ+1)⌋, which keeps the error within δ."],
    ["残差已接近独立的噪声，所以用不带上下文的简单算术编码器编码 q 就够了。", "Because the residual is close to independent noise, a plain arithmetic coder without context is enough to code q."],
    ["解码器先解出底图，再加上 q·(2δ+1)。只收到底图时可以先看预览，但只有收全两段才有 δ 保证。", "The decoder rebuilds the base and adds q·(2δ+1). The base alone already gives a preview, but the δ guarantee holds only once both parts arrive."],
  ],
  tradeoff: [
    "δ 只对“底图 + 残差”成立，单看底图没有逐像素保证。停止点依据的是一个理想化的理论（残差最终变成独立噪声），真实图像只是近似如此。在 δ 很小（1～2）时，它和 JPEG-LS 大致持平；在 Barbara 这类纹理多的测试图上，CALIC 仍然更省。残差编码器不用上下文，换来了简单，也放弃了一部分可省的比特。",
    "The δ bound holds only for base plus residual; the base alone carries no per-pixel guarantee. The stopping rule rests on an idealized theory (the residual eventually becomes independent noise), which real images follow only approximately. For small δ (1–2) it roughly ties with JPEG-LS, and on textured test images such as Barbara, CALIC still uses fewer bits. The context-free residual coder buys simplicity and gives up some savings.",
  ],
  legacy: [
    "“有损底图 + 残差”的分工后来在学习型压缩里再次出现（两篇都没有引用本文；Bai 2021 引用的是更早的“有损 + 残差”文献）：Mentzer 2020 用 BPG 做底图、神经网络编码残差，做到完全无损（δ = 0）；Bai 2021 把底图也换成可训练的网络，并支持任意 δ。按我们的理解，“底图要细到残差只剩噪声为止”这一思路，也对应着 Mentzer 为每张图挑选 BPG 质量的做法。",
    "The split of a lossy base plus a residual reappeared in learned compression (neither paper cites this one; Bai 2021 cites the older “lossy plus residual” literature): Mentzer 2020 uses BPG for the base and a neural network for the residual to reach exact lossless coding (δ = 0), and Bai 2021 makes the base a trainable network too and supports any δ. In our reading, the rule “refine the base until the residual is just noise” has its counterpart in Mentzer's per-image choice of BPG quality.",
  ],
  modules: ["nearlossless", "wavelet", "quantization", "entropy", "arithmetic"],
});

defineEntry("mentzer", {
  short: ["BPG + 学习残差", "Mentzer 2020"],
  parentNotes: {
    l3c: [
      "同一作者的前作。沿用了 L3C 的离散逻辑斯蒂混合分布、Open Images 训练数据，以及“一次前向计算算出所有像素的分布”的做法，但用 BPG 底图代替了 L3C 自己学出来、还要额外存储的辅助特征。",
      "The same first author's earlier work. It keeps L3C's discrete logistic mixtures, its Open Images training data, and its one-forward-pass prediction of every pixel's distribution, but replaces L3C's learned auxiliary features, which had to be stored, with the BPG base image.",
    ],
  },
  hook: [
    "先用现成的有损格式 BPG 压一遍，再让神经网络看着这张有损图，猜出每个像素的残差大概多大，把差的部分无损补上。",
    "Compress with the off-the-shelf lossy format BPG, then let a neural network look at that lossy picture, predict how large each pixel's leftover is likely to be, and code the leftovers exactly.",
  ],
  problem: () => [
    `学习型${term("lossless")}编码器（如 2019 年的 L3C）得从零学起：既要描述图像的大结构，也要描述细碎的噪声，还要额外存一些学出来的${term("side-information")}，在自己的训练数据上也没赢过手工设计的 FLIF。另一边，BPG（基于 HEVC 视频编码的图片格式）这类传统有损编码器经过多年打磨，在高质量下描述图像结构非常高效。能不能直接借用它？`,
    `Learned ${term("lossless")} coders such as L3C (2019) had to learn everything from scratch: the image's large structure, its fine noise, plus some learned ${term("side-information")} that had to be stored, and on its own training domain L3C still lost to the hand-designed FLIF. Meanwhile classical lossy codecs such as BPG (an image format built on HEVC video coding) had been polished for years and describe image structure very efficiently at high quality. Why not borrow one?`,
  ],
  idea: () => [
    `分工：<b>让 BPG 负责图像的结构，神经网络只负责剩下的残差 r = x − b，并且看着底图 b 去猜</b>。网络看得到底图，就知道哪里平坦（残差几乎一定是 0 附近，分布窄，花的比特少），哪里是边缘或纹理（BPG 在那里误差大，分布宽）。因为条件是整张底图，而不是之前解出的残差，所以所有像素的${term("probability-model")}一次前向计算就能全部得到，解码也能并行。就像校对员拿到初稿：他知道错字多半出在难写的段落。`,
    `Split the work: <b>let BPG carry the image's structure, and let a neural network model only the leftover r = x − b, looking at the base b while it guesses</b>. Because the network sees the base, it knows where the image is flat (the residual is almost surely near 0, a narrow distribution, few bits) and where there are edges or texture (BPG errs more there, a wide distribution). The condition is the whole base image rather than previously decoded residuals, so one forward pass gives the ${term("probability-model")} for every pixel at once, and decoding can run in parallel. It is like a proofreader with a first draft: they know the typos cluster in the hard passages.`,
  ],
  figure: () => {
    const x = [62, 64, 63, 140, 142, 141], base = [63, 63, 64, 136, 141, 142];
    const r = x.map((v, i) => v - base[i]);
    const spread = [5, 5, 9, 14, 9, 5];
    const cx = i => 150 + i * 46 + 20;
    const bell = (i, w) => {
      const h = 40 * 5 / w, pts = [];
      for (let t = -20; t <= 20; t += 2) pts.push((cx(i) + t) + " " + (196 - h * Math.exp(-(t * t) / (2 * w * w))).toFixed(1));
      return '<path d="M' + pts.join(" L") + '" fill="#d3efa8" fill-opacity=".6" stroke="#265d49" stroke-width="1.6"/>';
    };
    const label = (y, zh, en) => fig.text(140, y, L(zh, en), "fig-small fig-muted-text", "end");
    return figSvg(640, 236,
      label(28, "原图 x", "Original x") + residualCells(150, 10, x) +
      label(68, "BPG 底图 b", "BPG base b") + residualCells(150, 50, base, () => "fig-box-blue") +
      label(108, "残差 r = x − b", "Residual r = x − b") + residualCells(150, 90, r.map(v => v > 0 ? "+" + v : v), () => "fig-box-accent") +
      label(168, "网络看着 b", "Network, given b,") + label(182, "给出的分布", "predicts spread") +
      x.map((_, i) => bell(i, spread[i])).join("") + fig.line(146, 196, 424, 196) +
      fig.text(150, 222, L("窄而高 = 很有把握 = 比特少；宽而矮 = 没把握 = 比特多", "tall and narrow = confident = few bits; wide and low = unsure = more bits"), "fig-small fig-muted-text", "start") +
      fig.text(535, 36, L("完整码流", "Full bitstream"), "fig-small fig-strong") +
      fig.box(450, 46, 80, 32, "BPG", "fig-box-dark") +
      fig.box(530, 46, 90, 32, L("残差", "residual"), "fig-box-accent") +
      fig.text(535, 100, L("BPG 的质量 Q", "BPG quality Q"), "fig-small fig-muted-text") +
      fig.text(535, 114, L("由分类网络逐图选择", "chosen per image by a classifier"), "fig-small fig-muted-text") +
      fig.text(535, 150, L("残差 = 底图看不出的部分", "residual = what the base misses"), "fig-small fig-accent-text"),
      L("BPG 底图加学习残差", "BPG base plus learned residual"));
  },
  caption: [
    "BPG 已经把大致的像素值（包括 63 → 140 的边缘）给出来了，残差只剩 −1…+4 这样的小数。网络看着底图，在平坦处给出又窄又高的分布，在边缘附近给出又宽又矮的分布，算术编码器据此分配比特。",
    "BPG already supplies the rough pixel values, including the 63 → 140 edge, so the residual is only small numbers such as −1 … +4. Looking at the base, the network predicts tall, narrow distributions in flat areas and wide, low ones near the edge, and the arithmetic coder spends bits accordingly.",
  ],
  how: [
    ["一个小分类网络为这张图挑选 BPG 的量化参数 Q（11～17，Q 越小质量越高），用它压出底图 b。", "A small classifier network picks BPG's quantization parameter Q for this image (11 to 17; smaller Q means higher quality) and BPG produces the base b."],
    ["算出残差 r = x − b：每个颜色分量一个整数，大多在 0 附近。", "Compute the residual r = x − b: one integer per color component, mostly near 0."],
    ["残差网络（一个卷积网络）读入 b，为每个分量输出 5 个钟形曲线混合成的分布；绿色分量的分布还参考红色的残差，蓝色参考红和绿。", "The residual network, a convolutional network, reads b and outputs for every component a blend of five bell-shaped curves; the green component's distribution also looks at the red residual, and blue at red and green."],
    ["再针对这张图把每条曲线的宽窄微调一下（一共 15 个数，随码流发送，只占 60 字节），然后用算术编码器写出 r。", "Fine-tune how wide the curves are for this particular image (15 numbers in total, sent with the stream at a cost of 60 bytes), then write r with an arithmetic coder."],
    ["解码器解出 BPG 底图，跑同一个网络得到同样的分布，解出 r，加回去就是原图，一个比特不差。", "The decoder rebuilds the BPG base, runs the same network to get the same distributions, decodes r, and adds it back: the original image, bit for bit."],
  ],
  tradeoff: [
    "两端都要跑 BPG 和一个卷积网络：论文里在 GPU 上解码一张 512×512 的图约需 0.4 秒，比 PNG 这类格式慢得多。收益随数据集而变：在 Open Images 上约 2.79 比特/子像素，比 L3C（2.99）省约 7%，也胜过 FLIF（2.87）；在 CLIC.pro 和 DIV2K 上只比 L3C 省约 0.5%，手工设计的 FLIF 在 CLIC 和 DIV2K 上仍然更省。BPG 是为“看起来好”设计的，并没有和残差模型一起训练，底图未必是最利于残差的那一张。它也只做完全无损，不支持 δ > 0。",
    "Both ends must run BPG and a convolutional network: the paper reports about 0.4 s to decode a 512×512 image on a GPU, far slower than formats like PNG. The gain depends on the dataset: on Open Images it needs about 2.79 bits per subpixel, about 7% less than L3C (2.99) and also less than FLIF (2.87); on CLIC.pro and DIV2K it saves only about 0.5% over L3C, and the hand-designed FLIF still wins on CLIC and DIV2K. BPG was built to look good, not trained together with the residual model, so its base is not necessarily the one that makes the residual cheapest. It handles exact lossless only, not δ > 0.",
  ],
  legacy: [
    "Bai 等人在 2021 年把固定的 BPG 换成可训练的神经编码器，与残差模型一起训练，并把它推广到任意误差上限 δ。此后“有损底图 + 学习残差”成了学习型无损与近无损压缩的一条常见路线，例如 Bai 等人后来的 DLPR。",
    "In 2021 Bai and colleagues replaced the fixed BPG with a trainable neural codec, trained it together with the residual model, and extended the scheme to any error bound δ. “Lossy base + learned residual” has since become a common route for learned lossless and near-lossless coding, for example in Bai and colleagues' later DLPR.",
  ],
  modules: ["learned", "nearlossless", "arithmetic", "entropy"],
});

defineEntry("bai", {
  short: ["可调误差神经压缩", "Bai 2021"],
  parentNotes: {
    mentzer: [
      "继承了 Mentzer 2020 的“有损底图 + 以底图为条件的学习残差模型”，但把固定的 BPG 换成可训练的神经编码器，两部分一起训练。",
      "It inherits Mentzer 2020's “lossy base + learned residual model conditioned on the base”, but replaces the fixed BPG with a trainable neural codec and trains both parts together.",
    ],
    "jpeg-ls": [
      "残差的量化规则（步长 2δ+1，取整后误差 ≤ δ）直接来自 JPEG-LS 和 CALIC 的近无损模式，它们也是主要的比较对象。",
      "Its residual quantizer (step 2δ+1, rounding error at most δ) comes straight from the near-lossless modes of JPEG-LS and CALIC, which are also its main comparisons.",
    ],
    hyperprior: ["它的有损底图编码器就是 Ballé 的尺度超先验模型，只是这里训练它的主要目标是让“底图 + 残差”总比特最少，底图失真只占一个权重很小的项。", "Its lossy base coder is Ballé's scale-hyperprior model, trained here mainly to make the base plus residual as cheap as possible, with only a lightly weighted term for the base's distortion."],
  },
  hook: [
    "底图编码器和残差编码器一起训练；训练好的同一个模型，误差上限 δ 取 0 到 5 都能直接用，不必为每个 δ 重训。",
    "Train the lossy base coder and the residual coder together; the same trained model then serves error bounds δ from 0 to 5 without retraining.",
  ],
  problem: () => [
    `学习型有损编码器优化的是平均误差（PSNR），神经网络解码出的像素没法保证每一个都在 δ 以内，${term("linf-error")}不受控制。Mentzer 2020 只能做完全无损，底图 BPG 也不是为帮残差而设计的。JPEG-LS、CALIC 有 δ 保证，但预测和概率模型都是手工规则。若直接为每个 δ 训练一个网络，δ 有几种取值就得训练、存储几个模型。`,
    `Learned lossy codecs optimize average error (PSNR); a neural decoder cannot promise that every pixel lands within δ, so the ${term("linf-error")} is uncontrolled. Mentzer 2020 handles exact lossless only, and its BPG base was never designed to help the residual. JPEG-LS and CALIC guarantee δ, but with hand-made predictors and probability models. Training a separate network for every δ would mean one model to train and store per value of δ.`,
  ],
  idea: () => [
    `两个想法。其一，<b>底图和残差一起训练，以总比特数为主，再加一个权重很小的底图失真项（MSE）</b>。只求总比特最少，无损时最省（Kodak 上 2.93 对 3.04 比特/子像素），但底图会很模糊，δ 大时结果出现块状痕迹，所以论文保留了失真项。底图和它背后的${term("latent")}只是帮残差省比特的中间表示。其二，<b>δ > 0 的概率模型可以从 δ = 0 的模型直接算出来</b>：按步长 2δ+1 量化，就是把相邻 2δ+1 个残差值并成一格，这一格的概率就是它们概率之和。所以只要在 δ = 0（无损）时训练好一个残差分布，任何 δ 都能用。还有一处修补：残差模型会参考已经解出的邻近残差（${term("context-model")}），δ > 0 时这些邻居是量化后的值，和训练时不一样，于是另加一个小的“偏差校正”网络。`,
    `Two ideas. First, <b>train the base and the residual together, mainly for total bits, plus a lightly weighted distortion term (MSE) on the base</b>. Training for bits alone is cheapest for lossless coding (2.93 versus 3.04 bits per subpixel on Kodak), but the base turns blurry and large δ leaves blocking artifacts, so the paper keeps the distortion term. The base, and the ${term("latent")} behind it, are just an intermediate description that helps the residual cost less. Second, <b>the probability model for δ > 0 can be computed from the δ = 0 model</b>: quantizing with step 2δ+1 merges each run of 2δ+1 neighboring residual values into one bin, and the bin's probability is the sum of theirs. So one residual distribution, trained for δ = 0 (lossless), serves every δ. One patch is needed: the residual model also looks at residuals already decoded nearby (${term("context-model")}), and for δ > 0 those neighbors are quantized values, unlike in training, so a small “bias correction” network is added.`,
  ],
  figure: () => {
    const vals = [], w = v => Math.exp(-Math.abs(v) / 2);
    for (let v = -7; v <= 7; v++) vals.push(v);
    const total = vals.reduce((s, v) => s + w(v), 0);
    const p = v => w(v) / total;
    const bx = i => 170 + i * 26, bw = 22;
    const top = vals.map((v, i) => {
      const h = p(v) / p(0) * 64;
      return '<rect class="fig-box fig-box-blue" x="' + bx(i) + '" y="' + (100 - h).toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '"/>' +
        fig.text(bx(i) + bw / 2, 114, v > 0 ? "+" + v : v, "fig-small fig-mono");
    }).join("");
    const groups = [-1, 0, 1].map(k => {
      const members = vals.filter(v => Math.round(v / 5) === k);
      const prob = members.reduce((s, v) => s + p(v), 0);
      return { k, prob, x0: bx(vals.indexOf(members[0])) - 2, x1: bx(vals.indexOf(members[members.length - 1])) + bw + 2 };
    });
    const maxProb = Math.max(...groups.map(g => g.prob));
    const bottom = groups.map(g => {
      const h = g.prob / maxProb * 64, mid = (g.x0 + g.x1) / 2, pct = Math.round(g.prob * 100) + "%";
      return '<rect class="fig-box fig-box-muted" x="' + g.x0 + '" y="28" width="' + (g.x1 - g.x0) + '" height="76" rx="6"/>' +
        fig.arrow(mid, 120, mid, 142) +
        '<rect class="fig-box fig-box-accent" x="' + (g.x0 + 4) + '" y="' + (216 - h).toFixed(1) + '" width="' + (g.x1 - g.x0 - 8) + '" height="' + h.toFixed(1) + '"/>' +
        fig.text(mid, h > 24 ? 216 - h + 16 : 216 - h - 5, pct, "fig-small fig-strong") +
        fig.text(mid, 232, g.k === 0 ? "0" : (g.k > 0 ? "+" : "−") + "5", "fig-small fig-mono");
    }).join("");
    const label = (y, zh, en, cls = "fig-small fig-muted-text") => fig.text(156, y, L(zh, en), cls, "end");
    return figSvg(600, 244,
      bottom + top +
      label(56, "δ = 0 训练出的", "Trained at δ = 0:", "fig-small fig-strong") + label(70, "每个残差值", "a probability for") + label(84, "一个概率", "each residual") +
      label(170, "δ = 2：步长 5", "δ = 2: step 5", "fig-small fig-strong") + label(184, "每组 5 个相加", "add up each") + label(198, "", "group of five") +
      label(232, "解码后的残差", "decoded as"),
      L("从无损模型推出 δ = 2 的模型", "Deriving the δ = 2 model from the lossless one"));
  },
  caption: [
    "上排是 δ = 0 时学到的残差分布（示意）。δ = 2 时，−2…+2 都会被量化成 0，+3…+7 量化成 +5，所以每组的概率就是框内 5 根柱子之和，不用再训练。例如残差 +3 会被解码成 +5，误差 2，没有超过 δ。",
    "Top: the residual distribution learned at δ = 0 (illustrative). At δ = 2, everything from −2 to +2 is quantized to 0 and +3 to +7 to +5, so each bin's probability is just the sum of the five bars in its box, with no retraining. A residual of +3, for example, is decoded as +5: an error of 2, within δ.",
  ],
  how: [
    () => [`可训练的有损编码器（Ballé 的${term("hyperprior")}结构）把图像压成潜变量，解出底图 b，同时输出一张特征图，提示哪里的残差可能大。`, `A trainable lossy codec (Ballé's ${term("hyperprior")} design) compresses the image to latents and decodes a base b, along with a feature map hinting where the residual is likely to be large.`],
    ["算残差 r = x − b。训练时取 δ = 0：残差模型根据特征图和已解出的邻近残差预测每个 r 的分布，底图和残差一起训练，目标是总比特数加上权重很小的底图均方误差（λ = 0.03）。", "Compute r = x − b. Training uses δ = 0: the residual model predicts each r's distribution from the feature map and the residuals already decoded nearby, and base and residual are trained together on total bits plus a small weight (λ = 0.03) on the base's mean squared error."],
    ["给定 δ 时，按 JPEG-LS 的规则以步长 2δ+1 量化残差，每个像素的误差都不超过 δ。", "Given δ, quantize the residual with step 2δ+1, by the JPEG-LS rule, so that no pixel is off by more than δ."],
    ["δ = 1…5 时，邻居已被量化，先由偏差校正网络（针对这些 δ 训练）给出修正后的残差分布；量化后残差的概率就是对应格内这些概率之和。", "For δ = 1 to 5 the neighbors are now quantized, so a bias-correction network trained for these δ first supplies a corrected residual distribution; the probability of a quantized residual is then the sum of those probabilities over its bin."],
    ["用算术编码器写出底图的潜变量和量化残差；解码器得到底图后，加上 (2δ+1)·量化值。", "Arithmetic-code the base's latents and the quantized residual; the decoder rebuilds the base and adds (2δ+1) times each quantized value."],
  ],
  tradeoff: [
    "底图是按 δ = 0 训练的，δ 变大时底图不变，越来越多的比特花在底图上（Kodak 平均，δ = 0 时底图约占总码率的 18%）。偏差校正只为 δ = 1…5 训练过。残差模型要参考已解出的邻居，解码只能逐像素按顺序进行，还要跑神经网络，比 JPEG-LS 慢得多（论文没有报告速度）。它优化的是最大误差而不是 PSNR，同样码率下 PSNR 不如 VVC、JPEG 2000。无损时（δ = 0）在 Kodak 和 CLIC.m 上仍不如 FLIF（Kodak：3.04 对 2.90 比特/子像素），在 DIV2K 和 CLIC.p 上则胜过它（DIV2K：2.81 对 2.91）。",
    "The base is trained for δ = 0 and stays the same as δ grows, so an ever larger share of the bits goes to the base (about 18% of the total at δ = 0, averaged over Kodak). Bias correction was trained only for δ = 1 to 5. Because the residual model looks at already-decoded neighbors, decoding must go pixel by pixel through a neural network, far slower than JPEG-LS (the paper reports no speeds). It optimizes the maximum error, not PSNR, so at equal rates its PSNR trails VVC and JPEG 2000. In lossless mode (δ = 0) it still trails FLIF on Kodak and CLIC.m (Kodak: 3.04 versus 2.90 bits per subpixel), but beats it on DIV2K and CLIC.p (DIV2K: 2.81 versus 2.91).",
  ],
  legacy: [
    "同一团队后来把它扩展为 DLPR（深度“有损 + 残差”编码）。“训练一次、推出所有 δ”的做法让学习型近无损压缩也能像 JPEG-LS 那样，在编码时才选误差上限，这对医学和遥感这类需要明确误差承诺的场景很重要。",
    "The same team later extended it into DLPR (deep lossy plus residual coding). “Train once, derive every δ” let learned near-lossless coding choose the error bound at encoding time, as JPEG-LS does, which matters in medical and remote-sensing work that needs an explicit error promise.",
  ],
  modules: ["nearlossless", "quantization", "learned", "context", "arithmetic"],
});
