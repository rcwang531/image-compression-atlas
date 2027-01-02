"use strict";

/*
 * Computing on compressed data: the mean. (Medians and other ways to merge: entries-fusion.js.) Three cases are kept apart:
 * the mean inside one image, the mean image of a set compressed together, and the mean
 * image of pictures compressed separately and combined later.
 * Facts checked against the papers (or, where a paper was not readable, later papers
 * that describe it) in December 2026.
 */

// Shown on every page of this area, with the current page marked.
const meanCasesSection = current => ({
  id: "which-mean",
  title: ["先分清：你要的是哪一种均值？", "First, which mean do you need?"],
  body: () => {
    const link = id => id === current ? "<b>" + named(id).name + "</b>" : '<a class="text-link" href="' + methodLink(id) + '">' + named(id).name + "</a>";
    const list = ids => ids.map(link).join(L("、", ", "));
    const rows = [
      [L("一张图内的均值", "The mean inside one image"), L("一个数，或每个小块一个数", "one number, or one per block"), L("读出或累加码流里已有的整数", "read or add up integers already in the stream"), list(["dc-image", "szops"])],
      [L("多张图的均值图，一起压缩", "The mean image, pictures compressed together"), L("一张图", "a picture"), L("编码器看得到所有图，直接把均值写成单独一层；解码时只读这一层", "the encoder sees every picture and writes the mean as its own layer; the decoder reads only that layer"), list(["mctf", "centroid"])],
      [L("多张图的均值图，各自压缩", "The mean image, pictures compressed apart"), L("一张图", "a picture"), L("编码器互相看不到，但事先约定同样的变换和步长；合并时把整数相加，最后解码一次", "the encoders never meet but agree on transform and step size; integers are added, then decoded once"), list(["korner-marton", "smith-rowe", "pyblaz", "thc", "hzccl"])],
    ];
    return L(
      "<p>论文里的“支持 mean”常常只指第一种：把一个数组的所有数平均成<b>一个数</b>。想得到逐像素的<b>均值图</b>，要找的是“逐元素相加”。</p>",
      "<p>When a paper says it “supports mean”, it often means only the first case: averaging one array into <b>one number</b>. For a pixel-by-pixel <b>mean image</b>, look for “element-wise addition” instead.</p>") +
      table([L("情况", "Case"), L("得到什么", "Result"), L("怎么做", "How"), L("里程碑", "Milestones")], rows) +
      L(
        `<p>如果所有图都在手边，而且只要均值，最省的办法是先平均、再用任意编码器压缩，不需要这里的任何方法。<a class="text-link" href="#method/swot-obp">SWOT</a> 在星上就是先平均再下传。只有图片已经分别压好、或分散在不同地方时，第三种情况才有意义。</p>
        <p><b>哪些编码器可以直接相加？</b>变换必须是线性的，各图的步长必须一致（不一致就先按各自的步长换算）。<a class="text-link" href="#method/jpeg">JPEG</a> 的 DCT 系数满足；<a class="text-link" href="#method/hyperprior">学习型编码器</a>的解码网络是非线性的，平均潜变量一般得不到平均图像。2025 年有工作在<a class="text-link" href="https://arxiv.org/abs/2510.23530" target="_blank" rel="noopener">音频</a>上把自编码器训练得近似线性；图像上带真实码流的版本，我们在 2026 年 12 月的检索中没有找到。</p>
        <p>想要的不是均值，而是中位数或一张代表图？见课程<a class="text-link" href="#learn/fusion">把多张图合成一张</a>。</p>`,
        `<p>If every picture is at hand and only the mean matters, the cheapest route is to average first and compress the result with any codec; none of these methods is needed. <a class="text-link" href="#method/swot-obp">SWOT</a> does this on board: average, then send. The third case matters only when the pictures are already compressed, or live in different places.</p>
        <p><b>Which codecs can be added directly?</b> The transform must be linear and the step sizes must match, or each picture must be scaled by its own step first. <a class="text-link" href="#method/jpeg">JPEG</a>'s DCT coefficients qualify. A <a class="text-link" href="#method/hyperprior">learned codec</a> decodes with a nonlinear network, so averaging its latents does not in general give the average picture. In 2025 an <a class="text-link" href="https://arxiv.org/abs/2510.23530" target="_blank" rel="noopener">audio</a> autoencoder was trained to be roughly linear; our search in December 2026 found no version for images with a real bitstream.</p>
        <p>Need a median or a representative picture instead of a mean? See the lesson <a class="text-link" href="#learn/fusion">Many pictures into one</a>.</p>`);
  },
});

const computeFigure = {
  // Several inputs -> one box -> one output.
  merge: (inputs, middle, below, out, label) => figSvg(560, 190,
    inputs.map((text, i) => fig.box(14, 20 + i * 52, 130, 36, text) + fig.arrow(148, 38 + i * 52, 206, 82 + i * 8)).join("") +
    fig.box(210, 68, 136, 44, middle, "fig-box-blue") + fig.text(278, 134, below, "fig-small") +
    fig.arrow(350, 90, 402, 90) + fig.box(406, 68, 140, 44, out, "fig-box-accent"), label),
};

/* ---------- The mean inside one image ---------- */

defineEntry("dc-image", {
  short: ["DC 缩略图", "DC images"],
  parentNotes: {
    jpeg: ["JPEG 每个 8×8 块的第一个系数（DC）就是这一块平均亮度的倍数，读出它就得到缩小 8 倍的图。",
      "The first coefficient (DC) of every 8×8 JPEG block is a multiple of that block's average brightness, so reading it alone gives a picture 8 times smaller."],
  },
  tldr: [
    "DC 图是不用完整解码就能从压缩视频里取出的小图，每个像素是原图一个 8×8 块的平均值。JPEG 和 MPEG 的帧内编码对每块做 DCT，第一个系数正好是该块均值的倍数，所以只要解开熵编码、读出这个系数，就得到了块均值，不必做反变换。Yeo 和 Liu 在 1995 年用这样的小图序列分析 Motion JPEG 和 MPEG 视频，直接找出镜头切换和淡入淡出。320×240 的一帧变成 40×30，数据少得多，却保留了大部分整体信息。它给的是一张图内部的均值，不是多张图的均值图。",
    "A DC image is a small picture taken from compressed video without fully decoding it: each of its pixels is the average of one 8×8 block. JPEG and the intra frames of MPEG apply a DCT to every block, and the first coefficient is a multiple of the block's mean. Undo the entropy coding, read that one coefficient, and you have the block means with no inverse transform. In 1995 Yeo and Liu used sequences of these small pictures to analyse Motion JPEG and MPEG video, finding scene cuts and fades directly. A 320×240 frame becomes 40×30: far less data that still keeps most of the global information. This is a mean inside one picture, not the mean of several pictures.",
  ],
  hook: ["每块的第一个 DCT 系数就是块均值：不做反变换，直接读出一张小图。", "Each block's first DCT coefficient is its mean: read it out and get a small picture with no inverse transform."],
  problem: ["1990 年代中期，视频库越来越大，又都以 MPEG 或 Motion JPEG 保存。要找镜头切换，传统做法是先把每一帧完整解码成像素，再逐帧比较。解码很费时，而判断镜头变化其实不需要细节。",
    "By the mid-1990s video libraries were growing and were stored as MPEG or Motion JPEG. Finding scene cuts meant decoding every frame to pixels and comparing them. Decoding is slow work, although spotting a cut needs no fine detail."],
  idea: () => [
    `${term("dct", "DCT")} 的第一个图样是一片平坦的常数，所以第一个${term("coefficient", "系数")}（DC）度量的就是平均亮度。对标准的 8×8 变换，<b>DC ÷ 8 = 块均值</b>（JPEG 事先减去了 128，要加回来）。均值早就算好、写在码流里了，只需读出来。`,
    `The first ${term("dct", "DCT")} pattern is a flat constant, so the first ${term("coefficient", "coefficient")} (DC) measures average brightness. For the standard 8×8 transform, <b>DC ÷ 8 = block mean</b> (JPEG subtracts 128 beforehand, so add it back). The mean was computed long ago and is sitting in the stream; just read it.`],
  figure: () => figSvg(560, 170,
    fig.box(14, 50, 120, 44, L("8×8 块的码流", "8×8 block stream")) + fig.arrow(138, 72, 176, 72) +
    fig.box(180, 50, 100, 44, L("解熵编码", "undo entropy"), "fig-box-blue") + fig.arrow(284, 72, 322, 72) +
    fig.box(326, 50, 90, 44, "DC ÷ 8", "fig-box-blue") + fig.arrow(420, 72, 454, 72) + fig.box(458, 50, 88, 44, L("1 个像素", "1 pixel"), "fig-box-accent") +
    fig.text(280, 134, L("其余 63 个系数和反 DCT 都跳过", "the other 63 coefficients and the inverse DCT are skipped"), "fig-small fig-muted-text"),
    L("从 DC 系数读出块均值", "Reading the block mean from the DC coefficient")),
  caption: ["每个 8×8 块只贡献一个像素。", "Each 8×8 block contributes one pixel."],
  how: [
    ["解开熵编码，得到每块的量化 DC 值；基线 JPEG 存的是与前一块 DC 的差，要先累加回来。", "Undo the entropy coding to get each block's quantized DC. Baseline JPEG stores the difference from the previous block's DC, so add those up first."],
    ["乘以 DC 的量化步长，除以 8，再加 128。", "Multiply by the DC step size, divide by 8, and add 128."],
    ["把各块的结果排成一张小图；想要整幅图的均值，再对小图求平均。", "Arrange the results as a small picture. For the mean of the whole image, average the small picture."],
  ],
  deep: [meanCasesSection("dc-image")],
  tradeoff: ["分辨率固定缩小 8 倍，块内细节全部丢掉。DC 本身也经过量化，所以均值带有不超过半个步长（再除以 8）的误差。MPEG 里依靠运动补偿的帧，码流中存的是残差的 DC，不能直接读出块均值，要借助参考帧来推算。1995 年的论文我们只读到了摘要，细节按 JPEG 的定义和后来的综述写成。",
    "The size drops by a fixed factor of 8 and all detail inside a block is gone. DC is quantized too, so the mean carries an error of up to half a step (divided by 8). In MPEG's motion-compensated frames the stream holds the DC of a residual, so the block mean cannot be read directly and must be worked out with the help of the reference frame. We could read only the abstract of the 1995 paper; the details follow the definition of JPEG and a later survey."],
  legacy: () => [`“先读低频就能得到小图”的思路在<a class="text-link" href="#method/jpeg-2000">JPEG 2000</a> 的小波分层里更灵活：每少解一层，图就缩小一半。`,
    `Reading the low frequencies first to get a small picture is more flexible in the wavelet levels of <a class="text-link" href="#method/jpeg-2000">JPEG 2000</a>, where each level skipped halves the size.`],
  modules: ["dct", "jpeg", "quantization"],
});

defineEntry("szops", {
  short: ["SZOps / HoSZp", "SZOps / HoSZp"],
  tldr: [
    "SZOps 和 HoSZp 是同一组作者 2024 年提出的两种误差有界压缩器，可以在压缩数据上直接做一些运算。它们把每个浮点数除以两倍误差上限后取整，再存相邻整数的差，按小块用固定长度写出。取反和加常数只改符号或块首值，完全不用解压；求均值则只还原到整数，把整数相加后乘回步长，省掉把每个数变回浮点数的一步，数值不变的块还可以跳过逐点计算。注意，它们的“均值”是一个数组的平均数，不是多张图的均值图。HoSZp 另外支持两个压缩数组逐元素相加，那才是得到均值图需要的运算。",
    "SZOps and HoSZp are two error-bounded compressors from 2024, by the same authors, that can run some operations directly on compressed data. Each floating-point value is divided by twice the error bound and rounded; differences between neighbouring integers are then stored in small blocks at a fixed length. Negation and adding a constant touch only the signs or each block's first value, with no decompression at all. The mean needs only the integers: add them up and scale once, without turning every value back into floating point, and blocks that hold one constant value skip the point-by-point work. Note that this “mean” is one number for one array, not the mean image of several pictures. HoSZp also adds two compressed arrays element by element, and that is the operation a mean image needs.",
  ],
  hook: ["误差有界压缩后，只还原到整数就能求出整个数组的均值。", "After error-bounded compression, go back only as far as the integers to get an array's mean."],
  problem: ["科学模拟产生的浮点数据常用误差有界的压缩器保存。可是即使只想要一个平均数，也得把整个数组解压成浮点数再算；如果要改数据，还得重新压缩一遍。SZOps 的作者指出，当时的误差有界压缩器都不支持直接运算。",
    "Floating-point data from scientific simulations are often stored with error-bounded compressors. Yet even to get a single average, the whole array had to be decompressed to floating point first, and changing the data meant compressing it again. The SZOps authors note that no existing error-bounded compressor supported direct operations."],
  idea: () => [
    `<b>在整数上算，最后只乘一次。</b>${term("quantization", "量化")}后每个值是整数 q，还原值是 2εq。所以整个数组的均值 = 2ε × (所有 q 的平均)。只要解开定长编码、撤销相邻差，不必逐个还原成浮点数。整块数值相同时，用“值 × 个数”即可。`,
    `<b>Work on the integers and multiply once at the end.</b> After ${term("quantization", "quantization")} each value is an integer q that stands for 2εq, so the array's mean is 2ε × (the average of all q). Undo the fixed-length code and the neighbour differences, but never rebuild each floating-point value. When a whole block has one value, use value × count.`],
  figure: () => figSvg(560, 190,
    fig.box(10, 60, 92, 40, L("压缩数据", "compressed")) + fig.arrow(106, 80, 134, 80) +
    fig.box(138, 60, 116, 40, L("整数 q", "integers q"), "fig-box-blue") + fig.arrow(258, 80, 380, 80, "fig-dash") + fig.box(384, 60, 162, 40, L("全部浮点数", "all floating-point values"), "fig-box-muted") +
    fig.text(318, 66, L("跳过", "skipped"), "fig-small fig-muted-text") +
    fig.arrow(196, 104, 196, 136) + fig.box(126, 140, 140, 36, L("求和 ÷ 个数", "sum ÷ count"), "fig-box-blue") + fig.arrow(270, 158, 330, 158) + fig.text(300, 150, "× 2ε", "fig-small") + fig.box(334, 140, 100, 36, L("均值", "mean"), "fig-box-accent"),
    L("在整数上求均值", "Taking the mean on the integers")),
  caption: ["均值只需要还原到整数这一步。", "The mean needs only the integer stage."],
  how: [
    ["压缩：每个值除以 2ε 并取整，误差不超过 ε；每块存首值和相邻差，用定长码写出。", "Compress: divide each value by 2ε and round, for an error of at most ε. Each block stores its first value and the neighbour differences at a fixed length."],
    ["求均值：解开定长码，撤销相邻差，得到整数，按块累加。", "Mean: undo the fixed-length code and the differences to get integers, and add them up block by block."],
    ["总和除以元素个数，乘以 2ε。", "Divide the total by the number of elements and multiply by 2ε."],
    ["加常数：把常数也量化成整数，只加到每块的首值上，差值不变。", "Adding a constant: quantize the constant to an integer and add it only to each block's first value; the differences stay the same."],
  ],
  deep: [meanCasesSection("szops")],
  tradeoff: ["均值仍要还原到整数，只是部分解压；完全不解压的只有取反、加减常数这类运算。加常数时，常数本身要先取整，会带来不超过 ε 的新误差；乘以常数也会带来新的取整。论文还说，求均值这类运算不一定总比先解压再算更快，但能省内存。为了好算，压缩率也有代价：SZOps 比它的基础压缩器 SZp 压得小一些，但仍不如 SZ、SZ3 和 ZFP。",
    "The mean still goes back to integers, so it is partial decompression; only negation and adding or subtracting a constant need none. When a constant is added, the constant itself is rounded first, which adds an error of up to ε; multiplying by a constant rounds again too. The paper also says that reductions such as the mean are not always faster than decompressing first, though they save memory. Being easy to compute on also costs size: SZOps compresses somewhat better than its base compressor, SZp, but less than SZ, SZ3 and ZFP."],
  legacy: () => [`2026 年的 <a class="text-link" href="#method/hsz-2026">HSZ</a> 把解压分成四个阶段，每种运算尽早停下：有的均值只看每块的元数据就能估出来。HoSZp 的逐元素相加则被 <a class="text-link" href="#method/hzccl">hZCCL</a> 进一步加快，用来合并多份数据。`,
    `<a class="text-link" href="#method/hsz-2026">HSZ</a> (2026) splits decompression into four stages and lets each operation stop as early as it can; one version of the mean is estimated from per-block metadata alone. HoSZp's element-wise addition was made faster in <a class="text-link" href="#method/hzccl">hZCCL</a>, to combine many sets of data.`],
  modules: ["nearlossless", "quantization", "prediction"],
});

/* ---------- The mean image, compressed together ---------- */

defineEntry("mctf", {
  short: ["时间小波 MCTF", "Temporal wavelets"],
  parentNotes: {
    mallat: ["把“平均 + 差”的两路拆分从图像的行列方向搬到时间方向：两帧变成一帧低频和一帧高频。",
      "It takes the split into an average part and a difference part from the rows and columns of an image to the time axis: two frames become one low band and one high band."],
  },
  tldr: [
    "时间小波把一串图像沿时间方向拆成“平均”和“差”。最简单的 Haar 小波把相邻两帧变成一帧低频（两帧的平均，差一个固定倍数）和一帧高频（两帧的差）；对低频帧反复拆分，最后只剩一帧，它就是整组图的均值乘以固定倍数。所以只解码这一层，就直接得到均值图，要单张时再读其他层。Ohm 在 1994 年把它和运动补偿结合起来编码视频：先对齐运动再拆分，压缩更好，低频帧也没有重影。但对齐之后，低频帧不再是逐像素均值。要严格的均值，就得关掉运动补偿。",
    "A temporal wavelet splits a series of pictures along time into averages and differences. The simplest, the Haar wavelet, turns two neighbouring frames into a low band (their average, up to a fixed factor) and a high band (their difference). Split the low bands again and again and one frame is left: the mean of the whole group times a fixed factor. Decode only that layer and you have the mean image; read the other layers when you need single pictures. In 1994 Ohm combined this with motion compensation for video: line up the motion first, then split, which compresses better and avoids ghosts in the low band. Once frames are aligned, though, the low band is no longer the pixel-by-pixel mean. For a strict mean, motion compensation must be off.",
  ],
  hook: ["沿时间做“平均 + 差”：最低一层就是整组图的均值，可以单独解码。", "Split along time into averages and differences: the lowest layer is the group's mean and can be decoded alone."],
  problem: ["一组相似的图（例如视频）里大部分内容重复。当时常见的混合编码用前一帧预测后一帧，后面的帧依赖前面的帧，想看其中一帧，得从最近一张独立编码的帧开始依次解码。",
    "In a set of similar pictures, such as video, most content repeats. The usual hybrid coders predict each frame from the one before, so later frames depend on earlier ones, and seeing one frame means decoding in order from the nearest independently coded frame."],
  idea: () => [
    `把 Haar ${term("wavelet", "小波")}用在时间方向：低频 = (a + b)/√2，高频 = (a − b)/√2。对 N = 2ᵏ 帧反复做 k 层，最后的低频帧等于 <b>√N × 均值</b>。整组图的能量集中到这一帧，相似的图其余各层几乎为零，既好压缩，又把均值单独放成了一层。`,
    `Apply the Haar ${term("wavelet", "wavelet")} along time: low = (a + b)/√2, high = (a − b)/√2. Repeat for k levels on N = 2ᵏ frames and the last low band equals <b>√N × the mean</b>. The group's energy gathers there. For similar pictures the other layers are almost zero, so they compress well, and the mean sits in a layer of its own.`],
  figure: () => figSvg(560, 210,
    [0, 1, 2, 3].map(i => fig.box(20 + i * 96, 14, 80, 32, L("图 ", "image ") + (i + 1))).join("") +
    [0, 1].map(i => fig.arrow(60 + i * 192, 50, 98 + i * 192, 84) + fig.arrow(156 + i * 192, 50, 118 + i * 192, 84) + fig.box(68 + i * 192, 88, 80, 32, L("平均", "average"), "fig-box-blue")).join("") +
    fig.arrow(108, 124, 190, 160) + fig.arrow(300, 124, 218, 160) + fig.box(150, 164, 108, 34, L("总均值", "group mean"), "fig-box-accent") +
    fig.text(484, 108, L("+ 2 帧差", "+ 2 differences"), "fig-small fig-muted-text") + fig.text(484, 185, L("+ 1 帧差", "+ 1 difference"), "fig-small fig-muted-text"),
    L("四张图经两层时间 Haar 变换", "Four pictures through two levels of the temporal Haar transform")),
  caption: ["四张图变成一帧均值和三帧差。只要均值时，三帧差都不用解码。", "Four pictures become one mean and three differences. For the mean alone, the differences are never decoded."],
  how: [
    ["把相邻图片两两配对，算出低频（平均）和高频（差）。", "Pair neighbouring pictures and compute a low band (average) and a high band (difference)."],
    ["对低频帧重复，直到只剩一帧。", "Repeat on the low bands until one is left."],
    ["每一层像普通图像一样做空间变换、量化和熵编码。", "Give each layer the usual spatial transform, quantization and entropy coding."],
    ["只要均值：解码最低层，除以 √N。要单张：再读各层的差，反向合成。", "For the mean, decode the lowest layer and divide by √N. For single pictures, read the differences too and undo the split."],
  ],
  deep: [meanCasesSection("mctf")],
  tradeoff: ["编码时必须拿到整组图。图片数最好是 2 的幂，否则最低层不是等权平均（换成沿图片方向的 DCT 可以避免）。图片差别很大时，这种变换不省比特，反而可能更大。编码视频时通常要加运动补偿，那样低频帧就不再是逐像素均值。1994 年的论文我们只读到了摘要；把最低层当作均值图来用，是我们由 Haar 变换推出的，不是论文的说法。",
    "The encoder must hold the whole group. The number of pictures should be a power of two, or the lowest layer is not an equal-weight average (a DCT across the pictures avoids this). When the pictures differ a lot, the transform saves nothing and can cost more. Video coding normally adds motion compensation, and then the low band is no longer the pixel-by-pixel mean. We could read only the abstract of the 1994 paper; using the lowest layer as a mean image is our own deduction from the Haar transform, not a claim of the paper."],
  legacy: ["后来的工作用 lifting 和更长的滤波器改进它，也有人把滤波器换成训练出来的网络。它的分层结构让解码器可以只取较低的帧率，这叫时间可伸缩。",
    "Later work improved it with lifting and longer filters, and some replaced the filters with trained networks. Its layers let a decoder take just a lower frame rate, which is called temporal scalability."],
  modules: ["wavelet", "quantization"],
});

defineEntry("centroid", {
  short: ["均值图 + 差图", "Centroid method"],
  tldr: [
    "Centroid 方法无损压缩一组相似的图：先算出这组图的平均图，再存平均图和每张图与它的差。Karadimitriou 和 Tyler 为医学图像提出它，因为同一部位的扫描彼此很像，单张压缩看不到这种重复。平均图本来就单独存着，所以只要均值时，读这一份就够了；要某一张时，再加上它的差图。效果取决于图片有多像：在后来的一次比较里，304 张猪肋部超声图比逐张压缩小了约 39%，而一组内容分成两类的卫星图反而大了约 7%，因为差图比原图更难压。",
    "The centroid method losslessly compresses a set of similar pictures: compute their average image, then store that average and each picture's difference from it. Karadimitriou and Tyler proposed it for medical images, because scans of the same body part look alike and compressing them one at a time cannot see that repetition. The average is stored on its own, so if the mean is all you need, reading that one image is enough; for a single picture, add its difference. How well it works depends on how alike the pictures are. In a later comparison, 304 ultrasound images of pig ribcages shrank by about 39% compared with coding each alone, while a set of satellite images that fell into two groups grew by about 7%, because the differences were harder to compress than the originals.",
  ],
  hook: ["存一张平均图，再存每张图与它的差；均值不用算，直接就在文件里。", "Store one average image plus each picture's difference from it; the mean is already in the file."],
  problem: ["医院里有大量同一部位、同一角度的扫描图。逐张压缩只能去掉一张图内部的重复，图与图之间的重复（作者称为“集合冗余”）完全没用上。医学图像又常要求无损。",
    "Hospitals hold many scans of the same body part from the same angle. Compressing them one by one removes repetition inside each picture, but the repetition between pictures, which the authors call “set redundancy”, goes unused. Medical images also often have to stay lossless."],
  idea: () => [
    `把平均图当作所有图共同的${term("prediction", "预测")}，只存每张图的${term("residual", "残差")}。图片越像，残差越小。解码器用的是文件里那张<b>已经取整的平均图</b>，编码器也用同一张来算差，所以取整误差不会带进结果，还原是精确的。`,
    `Use the average image as a shared ${term("prediction", "prediction")} for every picture and store only the ${term("residual", "residuals")}. The more alike the pictures, the smaller they are. The decoder uses the <b>rounded average</b> in the file, and the encoder takes differences from that same image, so rounding never leaks into the result and the pictures come back exactly.`],
  figure: () => figSvg(560, 190,
    fig.box(210, 14, 140, 40, L("平均图", "average image"), "fig-box-accent") +
    [0, 1, 2, 3].map(i => fig.arrow(280, 58, 80 + i * 134, 104) + fig.box(24 + i * 134, 108, 112, 36, L("差图 ", "difference ") + (i + 1))).join("") +
    fig.text(280, 174, L("只要均值：读上面一张。要第 k 张：平均图 + 差图 k。", "Mean only: read the top image. Picture k: average + difference k."), "fig-small"),
    L("一张平均图和每张图的差", "One average image and a difference per picture")),
  caption: ["平均图在中心，每张图只记自己和它差多少。", "The average sits in the center; each picture records only how far it is from it."],
  how: [
    ["逐像素求平均，取整成一张普通的图，用无损编码器存下。", "Average pixel by pixel, round to an ordinary image, and store it with a lossless coder."],
    ["每张图减去这张取整后的平均图，差图也做无损压缩。", "Subtract this rounded average from every picture and compress the differences losslessly too."],
    ["只要均值：解码平均图。", "For the mean, decode the average image."],
    ["要某一张：平均图加上它的差图，精确还原。", "For one picture, add its difference to the average and get it back exactly."],
  ],
  deep: [meanCasesSection("centroid")],
  tradeoff: ["图片必须对齐且彼此相似，否则差图可能比原图更大。增加或删除一张图，均值就变了：要么重算所有差图，要么接受文件里的平均图不再是准确的均值。存下的平均图取整过，每个像素最多差半级。1998 年的原文我们没能读到，方法依据后来论文的介绍；取整的做法是我们按“无损”的要求写出的。",
    "The pictures must be aligned and alike, or the differences can be larger than the originals. Adding or removing a picture changes the mean, so either every difference is redone or the stored average is no longer the exact mean. The stored average is rounded, so each pixel can be off by up to half a level. We could not read the 1998 paper itself; the method follows later papers that describe it, and the rounding step is our own reading of what lossless coding requires."],
  legacy: ["2006 年 Gergel 等把它放进更一般的框架：把图片和平均图看成一张图里的点，用最小生成树为每张图选最省的参照，可以是平均图，也可以是另一张图，或者不用参照、单独压缩。所以它不会比 Centroid 方法差。上面的 39% 和 7% 来自这项比较。",
    "In 2006 Gergel and colleagues placed it in a wider framework: treat the pictures and their average as points in a graph and use a minimum spanning tree to pick the cheapest reference for each picture, the average, another picture, or none at all. It can therefore do no worse than the centroid method. The 39% and 7% above come from that comparison."],
  modules: ["prediction", "entropy"],
});

/* ---------- The mean image, compressed separately ---------- */

defineEntry("korner-marton", {
  short: ["Körner–Marton", "Körner–Marton"],
  parentNotes: {
    shannon: ["Shannon 的熵说明一个信源最少要多少比特；这里问的是：如果接收方只要两个信源的和，最少又要多少？答案由“和”的熵决定。",
      "Shannon's entropy gives the fewest bits for one source. This asks how few are needed if the receiver wants only the sum of two sources, and the answer depends on the entropy of the sum."],
  },
  tldr: [
    "Körner 和 Marton 在 1979 年证明：两个互不通信的编码器，可以只发送足够算出“和”的比特，而接收方并不会还原各自的数据。他们研究的是两串相关的 0/1 的模 2 和（逐位异或，相同为 0，不同为 1）。办法是两边用同一个线性码压缩：因为线性，两份压缩结果的和，正好是“和”的压缩结果，解一次码就得到它。两边很像时，“和”几乎全是 0，所以每边只需很少的比特，总量可以远小于还原两串数据所需。这是“各自压缩、只解出和”的理论起点，离实际的图像编码还有距离。",
    "In 1979 Körner and Marton showed that two encoders that never talk can send just enough bits for the receiver to compute a sum, without the receiver being able to rebuild either input. They studied two correlated strings of 0s and 1s and their modulo-two sum (bit by bit: 0 if equal, 1 if different). Both sides compress with the same linear code. Because it is linear, adding the two compressed messages gives exactly the compressed form of the sum, and decoding once recovers it. When the two strings are much alike, the sum is almost all zeros, so each side needs few bits, and the total can be far below what rebuilding both strings takes. This is the theoretical starting point for “compress apart, decode only the sum”; it is still some way from a practical image codec.",
  ],
  hook: ["两边各自用同一个线性码压缩，相加后解一次码，只得到“和”。", "Both sides compress with the same linear code; add the results, decode once, and get only the sum."],
  problem: ["两台设备各有一串相关的数据，彼此不能通信，接收方只想知道它们的和。最直接的办法是让接收方先还原两串数据再相加。可是既然只要和，还需要付还原两串数据的全部代价吗？",
    "Two devices each hold a string of correlated data and cannot talk to each other, and the receiver wants only the sum. The direct way is to rebuild both strings and add them. But if only the sum matters, must we pay the full price of rebuilding both?"],
  idea: () => [
    "选一个矩阵 A，它足以压缩“和” z = x ⊕ y。两边分别发送 Ax 和 Ay。接收方相加：<b>Ax ⊕ Ay = A(x ⊕ y) = Az</b>，再从 Az 解出 z。对称的情形下，每边只需约 H(Z) 比特，H(Z) 是“和”的熵。x 和 y 从头到尾都没有被还原。",
    "Pick a matrix A good enough to compress the sum z = x ⊕ y. The two sides send Ax and Ay. The receiver adds them: <b>Ax ⊕ Ay = A(x ⊕ y) = Az</b>, and decodes z from Az. In the symmetric case each side needs only about H(Z) bits, the entropy of the sum. At no point are x and y rebuilt."],
  figure: () => computeFigure.merge(["x → Ax", "y → Ay"], L("相加：Az", "add: Az"), L("解码一次", "decode once"), "z = x ⊕ y", L("两份线性压缩结果相加", "Adding two linearly compressed messages")),
  caption: ["两边必须用同一个矩阵 A。", "Both sides must use the same matrix A."],
  how: [
    ["事先约定同一个线性码，也就是矩阵 A。", "Agree in advance on one linear code, that is, the matrix A."],
    ["两边各自计算并发送 Ax、Ay。", "Each side computes and sends its Ax or Ay."],
    ["接收方把两份相加，得到 Az。", "The receiver adds the two and has Az."],
    ["找出与 Az 相符、最可能的 z。", "It finds the most likely z that matches Az."],
  ],
  deep: [meanCasesSection("korner-marton")],
  tradeoff: ["结论针对模 2 和，而图像均值要的是普通加法，不能直接套用。它也不总是划算：两边合计约需 2H(Z) 比特，只有小于还原两边所需的联合熵 H(X,Y) 时才更省。0 和 1 各占一半、两边又相关时就是这样；如果两串本来就偏向 0 且彼此无关，它反而更费。原论文我们只读到了摘要。",
    "The result is for modulo-two sums, while a mean image needs ordinary addition, so it does not carry over directly. Nor does it always pay off: the two sides together send about 2H(Z) bits, which is a saving only when it is below the joint entropy H(X,Y) needed to rebuild both. That holds when 0 and 1 are equally likely and the sides are correlated; if both strings are mostly 0 and unrelated, it costs more. We could read only the abstract of the original paper."],
  legacy: () => [`它开启了“分布式函数计算”这个方向：接收方要的是数据的某个函数，而不是数据本身。实用系统用的是更简单的同一条性质，即线性的编码可以先相加、后解码，例如 <a class="text-link" href="#method/smith-rowe">DCT 域的像素加法</a>和 <a class="text-link" href="#method/hzccl">hZCCL</a>。`,
    `It opened the field of distributed function computation, where the receiver wants some function of the data and not the data itself. Practical systems use the same property in a simpler form: linear codes can be added first and decoded later, as in <a class="text-link" href="#method/smith-rowe">pixel addition on DCT coefficients</a> and <a class="text-link" href="#method/hzccl">hZCCL</a>.`],
  modules: ["entropy"],
});

defineEntry("smith-rowe", {
  short: ["JPEG 系数相加", "Adding JPEG images"],
  parentNotes: {
    jpeg: ["直接在 JPEG 量化后的 DCT 系数上做像素加法和乘常数，只解开最后一步熵编码。",
      "It performs pixel addition and scaling directly on JPEG's quantized DCT coefficients, undoing only the last step, the entropy coding."],
  },
  tldr: [
    "Smith 和 Rowe 证明，JPEG 图像可以不还原成像素就相加。DCT 是线性的，所以两张图系数的和，就是两图之和的系数。做法是解开熵编码，把对应系数按各自的量化步长换算后相加，再重新熵编码。按同样的道理（论文里做的是两张图的混合），把 N 张图的系数相加再除以 N，做一次反变换，就得到均值图，不必解码 N 次。他们 1991 年的报告里，两张图加权混合比“完整解码、混合、再压缩”快 100 倍以上，用的是当年的软件和机器。前提是图片尺寸相同、块对齐，并且要处理好量化表。凡是非线性的操作，例如截断到 0–255 或伽马校正，都不能这样做。",
    "Smith and Rowe showed that JPEG pictures can be added without turning them back into pixels. The DCT is linear, so the sum of two pictures' coefficients is the coefficients of their sum. Undo the entropy coding, scale matching coefficients by their step sizes, add, and entropy-code again. By the same logic (the paper itself blends two pictures), add the coefficients of N pictures, divide by N, run one inverse transform, and you have the mean image without N decodes. In their 1991 report, blending two pictures this way was over 100 times faster than fully decoding, blending and re-encoding, on the software and machines of the day. The pictures must have the same size and block grid, and the quantization tables must be accounted for. Nonlinear steps, such as clipping to 0–255 or gamma correction, cannot be done this way.",
  ],
  hook: ["DCT 是线性的：把 JPEG 系数相加再除以张数，一次反变换就得到均值图。", "The DCT is linear: add JPEG coefficients, divide by the count, and one inverse transform gives the mean image."],
  problem: ["1990 年代初，视频淡入淡出、叠字幕这类效果，要先把每帧 JPEG 解码成像素，算完再压缩回去。大部分时间花在解压和压缩上，真正的计算只是加法和乘法。",
    "In the early 1990s, video effects such as fades and subtitles meant decoding every JPEG frame to pixels, computing, and compressing again. Most of the time went into decompressing and compressing, while the effect itself was only additions and multiplications."],
  idea: () => [
    `每个量化${term("coefficient", "系数")}代表“整数 × ${term("step-size", "步长")}”。如果所有图用同一张量化表，均值图的系数就是 <b>步长 × (q₁ + … + q_N) ÷ N</b>。量化表不同但成比例时，每张图先乘一个常数；一般情况下，逐系数乘以各自的步长再相加。结果和“逐张解码、不取整不截断、再平均”完全一样。`,
    `Each quantized ${term("coefficient", "coefficient")} stands for integer × ${term("step-size", "step size")}. If all pictures share one table, the mean image's coefficients are <b>step × (q₁ + … + q_N) ÷ N</b>. If the tables differ but are proportional, multiply each picture by a constant first; in general, scale each coefficient by its own step before adding. The result is exactly what you get by decoding each picture, without rounding or clipping, and then averaging.`],
  figure: () => computeFigure.merge([L("图 1 的系数", "coefficients 1"), L("图 2 的系数", "coefficients 2"), L("图 N 的系数", "coefficients N")], L("相加 ÷ N", "add, ÷ N"), L("仍在 DCT 域", "still DCT coefficients"), L("一次反 DCT", "one inverse DCT"), L("JPEG 系数相加得到均值图", "Adding JPEG coefficients to get the mean image")),
  caption: ["熵编码仍要逐张解开，省下的是 N−1 次反 DCT。", "Entropy coding is still undone for every picture; what is saved is N−1 inverse DCTs."],
  how: [
    ["解开每张图的熵编码，得到量化系数；跳过零系数。", "Undo each picture's entropy coding to get quantized coefficients, skipping zeros."],
    ["乘以各自的步长；量化表相同时可以留到最后一起乘。", "Multiply by each picture's step sizes; with a shared table this can wait until the end."],
    ["同一位置的系数相加，除以 N。", "Add coefficients at the same position and divide by N."],
    ["要看图：做一次反 DCT。要存成 JPEG：重新量化，再熵编码。", "To view it, run one inverse DCT. To store a JPEG, quantize again and entropy-code."],
  ],
  deep: [meanCasesSection("smith-rowe")],
  tradeoff: ["图片必须尺寸相同、块网格对齐，彩色图还要求色彩空间和色度采样一致；内容没有对齐，均值图就会模糊。重新存成 JPEG 会再量化一次，带来新的误差。普通解码器会把每张图取整并截断到 0–255，所以结果可能和“逐张解码再平均”略有出入。",
    "The pictures must share their size and block grid, and for color also the color space and chroma sampling; if the content is not aligned, the mean is blurred. Saving as JPEG quantizes again and adds new error. An ordinary decoder rounds and clips each picture to 0–255, so its average can differ slightly from this one."],
  legacy: ["1990 年代出现了一批 DCT 域的图像和视频处理，例如缩放、合成和镜头检测。它们并不都源于这项工作：报告提到，Chang 等人看来是独立提出了类似的合成方法。Smith 后来的一篇综述指出了边界：非线性操作没有已知的压缩域做法，带运动补偿的视频也难以直接处理。",
    "The 1990s brought a line of work on processing images and video as DCT coefficients, such as scaling, compositing and cut detection. Not all of it came from here: the report notes that Chang and colleagues apparently found a similar compositing method independently. A later survey by Smith marked the limits: no compressed-domain method was known for nonlinear operations, and motion-compensated video was hard to handle directly."],
  modules: ["dct", "quantization", "jpeg"],
});

defineEntry("pyblaz", {
  short: ["PyBlaz", "PyBlaz"],
  parentNotes: {
    dct: ["默认用分块 DCT。变换是正交且线性的，所以相加、点积和均值都能直接在系数上算。",
      "It uses a block DCT by default. The transform is orthonormal and linear, so sums, dot products and means can be computed on the coefficients."],
  },
  tldr: [
    "PyBlaz 是一个专门为“压缩后还能算”设计的数组压缩库，用 PyTorch 写成，可以在 GPU 上运行。它把任意维数的数组切块，做 DCT，再把每块系数除以该块最大的系数，存成 8 到 64 位整数。于是十来种运算可以不解压就做：取反、相加、点积、均值、方差、结构相似度等等。把多张图相加再乘以 1/N，就得到均值图。相加时，两块的最大系数可能不同，要按新的最大值重新分箱，这会引入一点新误差；乘以常数和求标量均值不会。它的压缩率由设置决定，与数据内容无关；也不能事先指定逐点误差上限，论文只能给出一个很松的上限。",
    "PyBlaz is an array compressor built so that you can still compute after compressing. It is written in PyTorch and runs on GPUs. It cuts an array of any dimension into blocks, applies a DCT, divides each block's coefficients by the largest one, and stores them as 8- to 64-bit integers. About a dozen operations then work without decompressing: negation, addition, dot product, mean, variance, structural similarity and more. Add several pictures and multiply by 1/N, and you have their mean image. When two blocks are added their largest coefficient may change, so the result is binned again, which adds a small new error; multiplying by a constant or taking the scalar mean does not. Its compression ratio depends only on the settings, not on the data, and you cannot set a limit on each value's error in advance; the paper can give only a loose one.",
  ],
  hook: ["把数组存成分块 DCT 的整数系数，相加、点积、均值都不用解压。", "Store arrays as integer block-DCT coefficients, then add, multiply and average without decompressing."],
  problem: ["常用的 JPEG 只管 8 比特的二维图。科学数据是高维浮点数组，常用的压缩器（如 ZFP、SZ）主要考虑压得小、解得快，要计算就得先解压。较早的 Blaz 能直接相加，但只支持二维数组。",
    "Everyday JPEG handles 8-bit two-dimensional pictures. Scientific data are floating-point arrays with more dimensions, and the usual compressors, such as ZFP and SZ, aim at small size and fast decoding; to compute, you decompress first. The earlier Blaz could add arrays directly, but only two-dimensional ones."],
  idea: () => [
    `只用能保住运算的步骤：分块、${term("orthonormal", "正交")}变换、分箱，不做相邻差，也不做熵编码。每块存一个最大系数 N 和一组整数 F，系数 ≈ N × F ÷ 最大整数。<b>相加</b>就是把两块换算到同一尺度后相加，再按新的最大值重新分箱。`,
    `Use only steps that keep arithmetic possible: blocking, an ${term("orthonormal", "orthonormal")} transform and binning, with no neighbour differences and no entropy coding. Each block stores its largest coefficient N and a set of integers F, so a coefficient ≈ N × F ÷ the largest integer. <b>Adding</b> means bringing two blocks to one scale, adding, and binning again by the new maximum.`],
  figure: () => computeFigure.merge(["{N₁, F₁}", "{N₂, F₂}"], "N₁F₁ + N₂F₂", L("重新分箱：小误差", "bin again: small error"), "{N₃, F₃}", L("两个压缩数组相加", "Adding two compressed arrays")),
  caption: ["结果仍是压缩格式，可以继续加下一张图。", "The result is still in compressed form, so the next picture can be added to it."],
  how: [
    ["切成边长为 2 的幂的小块，每块做正交 DCT（也可选 Haar 小波）。", "Cut into blocks with power-of-two sides and apply an orthonormal DCT (or a Haar wavelet) to each."],
    ["每块除以自己最大的系数，存成整数；还可以按固定的掩码丢掉一部分系数。", "Divide each block by its largest coefficient and store integers; a fixed mask can drop some coefficients."],
    ["逐张相加，每次按新的最大值重新分箱。", "Add the pictures one at a time, binning again by the new maximum each time."],
    ["乘以 1/N 只改每块的 N，没有新误差；最后解码一次。", "Multiplying by 1/N changes only each block's N and adds no error. Decode once at the end."],
  ],
  deep: [meanCasesSection("pyblaz")],
  tradeoff: ["每次相加都可能重新取整，图片很多时误差会逐步累积；把各图的系数先累加、最后只分箱一次可以避免。没有熵编码，平滑的图也不会压得更小。它是实验性的库，不是图像格式。",
    "Every addition may round again, so error can build up over many pictures; summing the coefficients first and binning once at the end avoids that. With no entropy coding, smooth pictures do not get any smaller. It is an experimental library, not an image format."],
  legacy: () => [`它和 <a class="text-link" href="#method/szops">SZOps / HoSZp</a> 走了两条路：PyBlaz 用变换，压缩率固定；后者用取整和相邻差，保证逐点误差上限。两边的作者有重合。`,
    `It and <a class="text-link" href="#method/szops">SZOps / HoSZp</a> take two routes. PyBlaz uses a transform with a fixed ratio; the others use rounding and neighbour differences with a bound on every value's error. The author teams overlap.`],
  modules: ["dct", "quantization"],
});

defineEntry("thc", {
  short: ["THC 同态压缩", "THC"],
  tldr: [
    "THC 让许多台机器各自压缩一个向量，服务器不解压就把它们加起来，最后只解码一次，得到平均值。它本来是为分布式训练设计的：每台机器都有一份梯度，大家需要的只是平均梯度。关键在于所有机器先约定同一个取值范围，因而用同一组量化级别，这样整数编号可以直接相加。取整是随机的，向上或向下的概率按距离分配，所以平均来说没有偏差，参加的机器越多，误差抵消得越多。对图像来说，它说明了“共享范围 + 整数相加”就足以直接得到均值，但它没有利用图像的空间重复。",
    "THC lets many machines each compress a vector, has a server add them up without decompressing, and decodes only once to get the average. It was built for distributed training, where every machine has its own gradient and all anyone needs is the average. The key is that all machines first agree on one range of values and therefore one set of quantization levels, so the integer codes can be added directly. Rounding is random, up or down with odds set by the distance, so on average it has no bias, and errors cancel more as more machines take part. For images it shows that a shared range plus integer addition is enough to get a mean directly, but it does nothing about the spatial repetition inside a picture.",
  ],
  hook: ["大家先约定同一组量化级别，整数直接相加，均值只解码一次。", "Agree on one set of quantization levels, add the integers directly, and decode the mean once."],
  problem: ["很多机器一起训练网络时，要不断交换并平均梯度，网络传输成了瓶颈。压缩梯度能少传数据，但服务器得逐份解压、相加、再压缩发回，既费时间，又多一次误差。",
    "When many machines train one network they keep exchanging and averaging gradients, and the network link becomes the bottleneck. Compressing gradients cuts the traffic, but the server must decompress each one, add, and compress the result again, which costs time and adds another error."],
  idea: () => [
    `如果每份数据用各自的范围做${term("quantization", "量化")}，编号 3 在不同机器上代表不同的数，相加没有意义。THC 先交换最小值和最大值，取<b>全局范围 [m, M]</b>，所有机器用同样的 2ᵇ 个级别。于是均值 = m + (编号之和 ÷ n) × (M − m) ÷ (2ᵇ − 1)。`,
    `If every machine uses its own range for ${term("quantization", "quantization")}, code 3 means a different number on each, and adding codes is meaningless. THC first exchanges minimums and maximums to fix a <b>global range [m, M]</b>, so every machine uses the same 2ᵇ levels. Then mean = m + (sum of codes ÷ n) × (M − m) ÷ (2ᵇ − 1).`],
  figure: () => computeFigure.merge([L("机器 1：整数", "machine 1: integers"), L("机器 2：整数", "machine 2: integers"), L("机器 n：整数", "machine n: integers")], L("服务器相加", "server adds"), L("不解压", "no decompression"), L("解码一次：均值", "decode once: mean"), L("THC 直接相加压缩数据", "THC adds compressed data directly")),
  caption: ["同一组量化级别是整数能相加的前提。", "One shared set of levels is what makes the integers addable."],
  how: [
    ["每台机器报出自己的范围，得到全局范围。", "Each machine reports its range, giving a global one."],
    ["按同一组级别随机取整，发送整数编号。", "Round randomly to the shared levels and send the integer codes."],
    ["服务器把编号相加，发回仍是压缩形式的总和。", "The server adds the codes and returns the total, still in compressed form."],
    ["每台机器除以 n，换算一次，得到均值。", "Each machine divides by n and converts once to get the mean."],
  ],
  deep: [meanCasesSection("thc")],
  tradeoff: ["总和比单个编号需要更多比特：n 份 b 比特的数相加，最多多出约 log₂ n 位。范围由最极端的值决定，一个离群值就会让所有级别变粗。多一次交换范围的来回。上面讲的是论文里的简化版。完整方法先对梯度做随机 Hadamard 变换，把数值摊匀，只交换向量的长度（范数），再截掉少数极端值，由此产生的小偏差留到下一轮补偿；级别也可以不等距，这时服务器先查表再相加。",
    "The sum needs more bits than one code: adding n codes of b bits takes up to about log₂ n more. The range is set by the most extreme value, so one outlier makes every level coarser. Agreeing on the range takes an extra exchange. What is described above is the paper's simplified version. The full method first applies a randomized Hadamard transform that evens the values out, exchanges only the vectors' lengths (norms), and clips the few extreme values, making up for the resulting small bias in the next round. Its levels can also be unevenly spaced, and then the server looks codes up in a table before adding."],
  legacy: () => [`论文发表在 NSDI 2024，报告完整方法达到目标精度比 Horovod RDMA 快：用软件服务器快 1.28 到 1.33 倍，把加法交给可编程交换机则快 1.40 到 1.47 倍。同样的“先相加、后解码”在科学数据上由 <a class="text-link" href="#method/hzccl">hZCCL</a> 实现，并且保证逐点误差。`,
    `The paper appeared at NSDI 2024 and reports that the full method reaches target accuracy faster than Horovod RDMA: 1.28 to 1.33 times with a software server, and 1.40 to 1.47 times with the additions done in a programmable network switch. For scientific data, <a class="text-link" href="#method/hzccl">hZCCL</a> does the same “add first, decode later” with a bound on every value's error.`],
  modules: ["quantization"],
});

defineEntry("hzccl", {
  short: ["hZCCL 图像堆叠", "hZCCL stacking"],
  parentNotes: {
    szops: ["两者都改自 GPU 压缩器 cuSZp，都用“取整 + 相邻差 + 定长块”，两份数据可以在整数上相加。hZCCL 的论文把 HoSZp 当作固定流程的例子：每块都要解开再编码。hZCCL 则按块的情况选最省事的做法。",
      "Both adapt the GPU compressor cuSZp and use rounding, neighbour differences and fixed-length blocks, so two sets can be added as integers. The hZCCL paper cites HoSZp as the fixed pipeline, which unpacks and repacks every block; hZCCL picks the cheapest route for each block."],
  },
  tldr: [
    "hZCCL 把多份压缩数据直接相加，最后只解码一次，是目前最贴近“各自压缩、直接得到均值图”的方法之一。每份数据按同一个误差上限取整，存相邻整数的差。差也是线性的，所以两份的差相加，就是总和的差。它逐块判断：两块都没有变化，只记一个标记；只有一块有变化，直接复制那一块；两块都有变化，才解开成整数、相加、再写回。整个过程没有新的取整误差。论文用图像堆叠做了实验，把许多张图加成一张，比不压缩的 MPI 快 1.81 倍（单线程）和 5.02 倍（多线程）。每张图误差不超过 ε 时，均值的误差也不超过 ε。",
    "hZCCL adds many compressed data sets directly and decodes only once, which makes it one of the closest matches to “compress apart, get the mean image directly”. Every set is rounded with the same error bound, and differences between neighbouring integers are stored. Differences are linear too, so adding two sets' differences gives the differences of the sum. It decides block by block: if neither block changes, write one marker; if only one does, copy it; only if both do, unpack to integers, add, and pack again. No new rounding error appears. The paper tests it on image stacking, adding many pictures into one, and runs 1.81 times (single-thread) and 5.02 times (multi-thread) faster than uncompressed MPI. If each picture's error is at most ε, so is the error of the mean.",
  ],
  hook: ["按同一误差上限压缩的数据直接按块相加；论文用图像堆叠验证。", "Add data compressed with one error bound block by block; tested in the paper on image stacking."],
  problem: ["超级计算机上，许多节点各有一份数据（例如各自的地震图像），要加成一份。为了少传数据先压缩，每一步就得解压、相加、再压缩。节点越多，这三步重复得越多，每次重新压缩还会带来新的误差。",
    "On a supercomputer many nodes each hold data, such as their own seismic images, that must be summed into one. Compressing cuts the traffic, but then every step has to decompress, add and compress again. More nodes mean more repeats, and each new compression adds error."],
  idea: () => [
    `所有节点用同一个 ε，所以整数含义相同：<b>q₁ + q₂ 就是和的整数</b>。存的是相邻差 p，而差的和等于和的差，因此可以直接加 p，不必先还原 q。再利用数据的特点：平滑区域的块差值全为 0，它加任何块都等于那一块本身，复制字节即可。`,
    `All nodes use the same ε, so their integers mean the same thing: <b>q₁ + q₂ is the integer of the sum</b>. What is stored is the neighbour difference p, and the sum of differences is the difference of the sum, so p can be added without rebuilding q. Then use what the data look like: in smooth areas a block's differences are all 0, and adding it to any block leaves that block as it is, so its bytes are simply copied.`],
  figure: () => figSvg(560, 200,
    fig.text(100, 24, L("两个对应的块", "two matching blocks"), "fig-strong") + fig.text(400, 24, L("怎么相加", "how they are added"), "fig-strong") +
    [[L("都不变", "both constant"), L("只写一个标记", "write one marker"), "fig-box-muted"], [L("一个不变", "one constant"), L("复制另一块的字节", "copy the other's bytes"), "fig-box-blue"], [L("都在变", "both vary"), L("解开成整数，相加，写回", "unpack, add, repack"), "fig-box-accent"]]
      .map(([a, b, cls], i) => fig.box(20, 40 + i * 52, 160, 38, a) + fig.arrow(184, 59 + i * 52, 276, 59 + i * 52) + fig.box(280, 40 + i * 52, 240, 38, b, cls)).join(""),
    L("hZCCL 按块选择相加方式", "hZCCL chooses how to add each block")),
  caption: ["按块选最省事的做法；“不变”指块内相邻差全为 0。", "The cheapest route for each block; “constant” means all neighbour differences in it are 0."],
  how: [
    ["所有图用同一个 ε 压缩：取整，存相邻差，分块定长编码。", "Compress every picture with the same ε: round, take neighbour differences, and code blocks at a fixed length."],
    ["合并两份：首值相加，各块按上图的三种情况处理。", "Combine two: add their first values and treat each block by one of the three cases above."],
    ["结果仍是同一格式，可以继续和下一份相加。", "The result is in the same format, so it can be added to the next one."],
    ["最后解码一次，乘以 2ε，再除以张数，得到均值图。", "At the end decode once, multiply by 2ε, and divide by the number of pictures to get the mean image."],
  ],
  deep: [meanCasesSection("hzccl")],
  tradeoff: ["所有图必须用同一个 ε 和同样的分块。相加越多，整数越大，每块需要的比特也越多。总和的误差上限是 N×ε，除以 N 之后才回到 ε。为了快，它没有熵编码，压缩率不如 SZ3 一类的编码器。论文做的是求和，除以张数是解码后的一步。",
    "Every picture must use the same ε and the same blocks. The more you add, the larger the integers and the more bits each block needs. The error bound of the sum is N×ε and returns to ε only after dividing by N. For speed it has no entropy coding, so it compresses less than coders such as SZ3. The paper computes sums; dividing by the count is one step after decoding."],
  legacy: ["2025 年的 ghZCCL 把同样的思路搬到 GPU 上。论文测试压缩器用的是浮点的科学数据，例如地震波、宇宙学和气候模拟。我们的理解：对普通 8 比特照片，它的压缩率不会占优。",
    "In 2025 ghZCCL took the same idea to GPUs. The compressor was tested on floating-point scientific data, such as seismic-wave, cosmology and climate simulations. Our reading: on ordinary 8-bit photos its compression would be no advantage."],
  modules: ["nearlossless", "quantization", "prediction"],
});
