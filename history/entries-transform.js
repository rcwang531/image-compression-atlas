"use strict";

/* Transform coding, block cosine transforms: DCT, JPEG, binDCT, JPEG XR. */

// Small numeric helpers shared by the figures below.
const transformFig = (() => {
  const c = (k, n) => k ? Math.sqrt(2 / n) : Math.sqrt(1 / n);
  const cosAt = (t, k, n) => Math.cos(Math.PI * (2 * t + 1) * k / (2 * n));
  const dct1 = x => x.map((_, k) => c(k, x.length) * x.reduce((s, v, t) => s + v * cosAt(t, k, x.length), 0));
  const idct1 = (X, keep) => X.map((_, t) => X.reduce((s, v, k) => k < keep ? s + c(k, X.length) * v * cosAt(t, k, X.length) : s, 0));
  const dct2 = P => P.map((_, v) => P.map((_, u) => {
    let s = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) s += P[y][x] * cosAt(x, u, 8) * cosAt(y, v, 8);
    return c(u, 8) * c(v, 8) * s;
  }));
  // Zigzag order of an 8×8 block as [row, col] pairs.
  const zigzag = [];
  for (let d = 0; d < 15; d++) {
    const cells = [];
    for (let r = 0; r < 8; r++) { const col = d - r; if (col >= 0 && col < 8) cells.push([r, col]); }
    zigzag.push(...(d % 2 ? cells : cells.reverse()));
  }
  const rect = (x, y, w, h, cls, rx = 2) => '<rect class="fig-box ' + cls + '" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '"/>';
  const fmt = v => (v < 0 ? "−" : "") + Math.abs(v);
  return { dct1, idct1, dct2, zigzag, rect, fmt };
})();

defineEntry("dct", {
  short: ["DCT", "DCT"],
  parentNotes: {},
  hook: [
    "用 8 个固定的余弦图样来描述 8 个像素：平滑的一段只需要前几个权重。",
    "Describe 8 pixels with 8 fixed cosine patterns: a smooth stretch needs only the first few weights.",
  ],
  problem: () => [
    `1970 年代初，人们已经知道一个好办法：不直接存 8 个像素值，而是存“这一行里每种标准图样各有多少”。图样选得好，平滑的一行只用得上其中几个，其余的数接近 0。问题是选哪组图样。理论上最好的一组叫 KLT（Karhunen–Loève 变换），要从数据自己的统计规律里算出来：数据变了，图样就得跟着变，还得告诉解码器，而且没有通用的快速算法。对所有图都一样的固定图样便宜，但效果差：Walsh–Hadamard 用只有 +1 和 −1 的方波，拼不好平滑的明暗过渡；傅里叶变换（把信号写成一串正弦、余弦波之和）把这一行当成首尾相接、无限重复，于是最后一个像素跳回第一个像素的落差，看起来像一条锐利的边，白白耗掉很多描述细节的图样。`,
    `By the early 1970s people knew a useful trick: instead of storing 8 pixel values, store how much of each of 8 standard patterns the row contains. With well-chosen patterns, a smooth row needs only a few of them and the other numbers are near 0. The question was which patterns. The best set in theory, the KLT (Karhunen–Loève transform), is worked out from the statistics of the data: when the data change, the patterns change and the decoder has to be told, and there is no general fast algorithm for it. Fixed sets that are the same for every image were cheap but worse. Walsh–Hadamard uses square waves made only of +1 and −1, which fit smooth shading poorly. The Fourier transform (which writes a signal as a sum of sine and cosine waves) treats the row as if it repeated forever, so the jump from the last pixel back to the first looks like a sharp edge and wastes many fine-detail patterns on it.`,
  ],
  idea: () => [
    `Ahmed、Natarajan 和 Rao 用了一组固定的余弦图样作为${term("basis-function", "基函数")}，即${term("dct")}（离散余弦变换）。他们用一个常见的图像统计模型来比较（相邻像素相关性为 0.9 或 0.95，没有用真实照片）：DCT 把信息集中到少数几个数上的本事（${term("energy-compaction")}）<b>几乎和这个模型的 KLT 一样好</b>，却对所有图都相同，不用额外存任何东西，还能借助快速傅里叶变换来算。论文当时着眼的是模式识别和滤波，后来它才成为压缩的主力。为什么偏偏是余弦？每个余弦图样在块的两端都是“走平”的，相当于这一行在边缘处照镜子接上自己，首尾没有落差。打个比方：描述一段山脊，不必报 8 个高度，只说“平均多高、整体往哪边斜、中间鼓不鼓”就差不多了，这三句话就是前三个${term("coefficient", "系数")}。`,
    `Ahmed, Natarajan, and Rao used a fixed set of cosine patterns as the ${term("basis-function", "basis functions")}: the ${term("dct")} (discrete cosine transform). They compared transforms on a common statistical model of images (neighboring pixels correlated at 0.9 or 0.95, not real photos): the DCT gathers the information into a few numbers (${term("energy-compaction")}) <b>almost as well as the KLT of that model</b>, yet it is the same for every image, so nothing extra is stored, and it can be computed quickly with the fast Fourier transform. The paper itself was aimed at pattern recognition and filtering; compression became its main use later. Why cosines? Every cosine pattern levels off at both ends of the block, as if the row continued as its own mirror image, so the ends meet without a jump. As an analogy: to describe a ridge you need not list 8 heights; “how high on average, which way it tilts, whether it bulges in the middle” nearly does it. Those three phrases are the first three ${term("coefficient", "coefficients")}.`,
  ],
  figure: () => {
    const { dct1, idct1, rect, fmt } = transformFig;
    const row = [70, 95, 130, 160, 170, 155, 120, 90];
    const X = dct1(row).map(v => Math.round(v));
    const rec = idct1(dct1(row), 3).map(v => Math.round(v));
    const maxErr = Math.max(...rec.map((v, i) => Math.abs(v - row[i])));
    const s = 32, base = 102, scale = 0.2;
    const bars = X.map((v, k) => {
      const x = 360 + k * 34, h = Math.max(1, Math.abs(v) * scale);
      return rect(x, v >= 0 ? base - h : base, 24, h, k < 3 ? "fig-box-accent" : "fig-box-muted") +
        fig.text(x + 12, 138, fmt(v), "fig-small fig-mono" + (k < 3 ? " fig-accent-text" : " fig-muted-text"));
    }).join("");
    const values = (vals, y) => vals.map((v, i) => fig.text(8 + i * s + s / 2, y, v, "fig-small fig-mono")).join("");
    return figSvg(640, 250,
      fig.text(8, 16, L("一行 8 个像素（平滑）", "A row of 8 pixels (smooth)"), "fig-small fig-muted-text", "start") +
      fig.pixels(8, 26, [row], s) + values(row, 74) +
      fig.arrow(276, 42, 340, 42) + fig.text(308, 34, "DCT", "fig-small fig-strong") +
      fig.text(360, 16, L("8 个系数（k = 0 … 7，从慢到快）", "8 coefficients (k = 0 … 7, slow to fast)"), "fig-small fig-muted-text", "start") +
      fig.line(354, base, 632, base) + bars +
      fig.text(8, 170, L("只留前 3 个系数，其余 5 个当作 0，做逆 DCT：", "Keep only the first 3 coefficients, set the other 5 to 0, invert:"), "fig-small fig-accent-text", "start") +
      fig.pixels(8, 180, [rec], s) + values(rec, 228) +
      fig.text(290, 200, L("8 个数 → 3 个数", "8 numbers → 3 numbers"), "fig-strong", "start") +
      fig.text(290, 220, L("每个像素误差 ≤ " + maxErr, "every pixel within " + maxErr + " levels"), "fig-small fig-muted-text", "start"),
      L("DCT 把平滑的一行集中到前几个系数", "The DCT gathers a smooth row into its first few coefficients"));
  },
  caption: [
    "平滑的一行变成一个大数（350，主要是平均亮度）和两个中等的数，其余五个几乎为 0。只用 8 个系数里的 3 个，就能把每个像素还原到相差不超过 6。DCT 本身不丢信息；省比特发生在后面：把那些很小的系数量化成 0。",
    "The smooth row becomes one big number (350, mostly the average brightness) and two medium ones; the other five are close to 0. Keeping just 3 of the 8 coefficients rebuilds every pixel within 6 levels. The DCT itself loses nothing; the savings come later, when the small coefficients are quantized to 0.",
  ],
  how: [
    ["把图像切成小块：一维时取 8 个样本，二维时取 8×8，先对每行做，再对每列做。", "Cut the image into small blocks: 8 samples in 1-D, or 8×8 in 2-D, transforming every row and then every column."],
    ["对第 k 个频率，把块里的像素和第 k 个余弦图样逐点相乘再相加，得到的数就是“这个图样占多少”，即第 k 个系数。", "For frequency k, multiply the block point by point with the k-th cosine pattern and add up. The result says how much of that pattern is present: the k-th coefficient."],
    ["k = 0 的图样是一条平线，所以第 0 个系数就是（放大了的）平均值；k 越大，图样起伏越快，描述越细的细节。", "The k = 0 pattern is flat, so coefficient 0 is the (scaled) average; higher k means faster wiggles and finer detail."],
    ["逆变换把各个图样按系数加权再相加。保留全部系数时完全还原，因为这些图样两两垂直、长度为 1，变换只是“转了一下坐标轴”。", "The inverse adds the patterns back, weighted by the coefficients. With every coefficient kept it is exact, because the patterns are mutually perpendicular with length 1, so the transform only rotates the axes."],
  ],
  tradeoff: () => [
    `DCT 自己并不压缩：8 个数进，8 个数出，而且输出带小数，存起来反而要更多位数。只有后面的${term("quantization")}才真正省比特。它接近最优的前提是内容平滑；遇到锐利边缘和文字，信息会散到很多系数上，丢掉它们就会在边缘旁留下一圈圈波纹（“振铃”）。余弦值大多是除不尽的小数，系数一旦取整，逆变换就回不到原来的像素，所以 DCT 不能直接做${term("lossless")}。分块各自处理，块与块之间也没有联系，压得狠时会露出方块边界。`,
    `The DCT itself does not compress: 8 numbers go in, 8 come out, and the outputs have decimals, so storing them exactly would take more digits, not fewer. Only the ${term("quantization")} that follows actually saves bits. It is near-optimal only for smooth content; at sharp edges and text the information spreads over many coefficients, and dropping them leaves ripples beside the edges (“ringing”). Cosine values are mostly endless decimals, so once the coefficients are rounded to whole numbers the inverse no longer returns the exact pixels, which rules out direct ${term("lossless")} use. And each block is handled on its own, so at strong compression the block borders start to show.`,
  ],
  legacy: [
    "DCT 成了有损图像和视频编码的核心：JPEG 和大多数视频格式（MPEG、H.264 等系列）都用它或它的整数版本；MP3、AAC 等音频格式用的是块与块互相重叠的变体（MDCT）。它的两个短板也各自引出了后续工作：binDCT 只用整数运算，使它能精确逆转；JPEG XR 把相邻块的边缘混合一下，减轻方块边界。",
    "The DCT became the core of lossy image and video coding: JPEG and most video formats (the MPEG and H.264 families) use it or a whole-number version of it, and audio formats such as MP3 and AAC use a variant whose blocks overlap (the MDCT). Its two weak spots each led to later work: binDCT uses only whole-number arithmetic so it can be undone exactly, and JPEG XR blends neighboring blocks at their edges to soften block borders.",
  ],
  modules: ["dct", "quantization", "pipeline"],
});

defineEntry("jpeg", {
  short: ["JPEG", "JPEG"],
  parentNotes: {
    dct: ["核心变换就是 8×8 的二维 DCT：先把每块的信息集中到左上角少数几个低频系数上。", "Its core transform is the 8×8 2-D DCT, which first gathers each block's information into a few low-frequency coefficients in the top-left corner."],
    huffman: ["基线模式用 Huffman 码写出“前面有几个 0 + 下一个非零值”这样的组合，码表可以按图像定制并存在文件里。", "The baseline mode writes “how many zeros, then the next nonzero value” pairs with Huffman codes; the tables can be tuned per image and stored in the file."],
    arithmetic: ["标准还提供一个可选的自适应二进制算术编码器（QM 编码器），文件通常更小一些，但因专利问题几乎没人用。", "The standard also offers an optional adaptive binary arithmetic coder (the QM coder), which usually gives somewhat smaller files but was almost never used because of patents."],
  },
  hook: [
    "8×8 块做 DCT，按人眼的敏感程度量化，再把大量的 0 用游程和 Huffman 码一笔带过。",
    "DCT on 8×8 blocks, quantize by what the eye notices, then sweep the many zeros away with run lengths and Huffman codes.",
  ],
  problem: [
    "1980 年代后期，数字照片非常大：一张 640×480 的彩色图未经压缩约 900 KB，而当时的调制解调器每秒只能传 1 KB 左右。各厂商的格式互不兼容，传真标准又只管黑白二值图，缺一个大家都能读的彩色照片压缩标准。为此 ISO 和 CCITT（今 ITU-T）在 1986 年合组了 Joint Photographic Experts Group，1988 年从多个候选方案里选定了基于 DCT 的方法。",
    "In the late 1980s digital photos were huge: a 640×480 color image takes about 900 KB uncompressed, while modems moved about 1 KB per second. Vendors' formats were incompatible, and fax standards covered only black-and-white images. There was no common standard for color photographs. So ISO and the CCITT (now ITU-T) formed the Joint Photographic Experts Group in 1986, and in 1988 it picked a DCT-based method from several candidates.",
  ],
  idea: () => [
    `把三招叠在一起，每招对付一种冗余。${term("dct")}把每个 8×8 块的信息集中到少数低频系数上。<b>真正丢信息的主要是${term("quantization")}这一步，而且丢在人眼不在意的地方</b>：每个系数除以量化表里各自的${term("step-size")}再取整，粗图样用小步长，人眼几乎看不出的细纹用大步长。于是大部分高频系数变成 0；按“之”字形从低频读到高频，这些 0 排成长串，用“几个 0 + 下一个值”配合${term("huffman-code")}就能很便宜地写出来。`,
    `Stack three tricks, each aimed at a different kind of redundancy. The ${term("dct")} gathers each 8×8 block into a few low-frequency coefficients. <b>The main lossy step is ${term("quantization")}, and it throws away what the eye does not notice</b>: each coefficient is divided by its own ${term("step-size")} from a table and rounded, with small steps for coarse patterns and large steps for fine ripples the eye barely sees. Most high-frequency coefficients become 0. Reading the block in a zigzag from low to high frequency lines those zeros up in long runs, which “how many zeros, then the next value” pairs and a ${term("huffman-code")} write out cheaply.`,
  ],
  figure: () => {
    const { dct2, zigzag, rect, fmt } = transformFig;
    const Q = [[16, 11, 10, 16, 24, 40, 51, 61], [12, 12, 14, 19, 26, 58, 60, 55], [14, 13, 16, 24, 40, 57, 69, 56], [14, 17, 22, 29, 51, 87, 80, 62],
      [18, 22, 37, 56, 68, 109, 103, 77], [24, 35, 55, 64, 81, 104, 113, 92], [49, 64, 78, 87, 103, 121, 120, 101], [72, 92, 95, 98, 112, 100, 103, 99]];
    const P = Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => Math.round(70 + 12 * x + 6 * y - 1.5 * (x - 4) ** 2)));
    const q = dct2(P.map(r => r.map(v => v - 128))).map((r, v) => r.map((f, u) => Math.round(f / Q[v][u]) || 0));
    const seq = zigzag.map(([r, c]) => q[r][c]);
    const last = seq.reduce((m, v, i) => v ? i : m, 0);
    const nonzero = seq.filter(v => v).length;
    const s = 24, gx = 196, gy = 82;
    const steps = [["8×8 像素", "8×8 pixels"], ["DCT", "DCT"], ["÷ 量化表，取整", "÷ table, round"], ["之字形 + 游程", "zigzag + runs"], ["Huffman 码", "Huffman"]];
    const pipeline = steps.map(([zh, en], i) => fig.box(8 + i * 126, 8, 106, 30, L(zh, en), i === 2 ? "fig-box-accent" : i === 4 ? "fig-box-dark" : "") +
      (i < 4 ? fig.arrow(114 + i * 126, 23, 132 + i * 126, 23) : "")).join("");
    const cells = q.map((row, r) => row.map((v, c) => rect(gx + c * s, gy + r * s, s, s, v ? "fig-box-accent" : "", 0)).join("")).join("");
    const nums = q.map((row, r) => row.map((v, c) => v ? fig.text(gx + c * s + s / 2, gy + r * s + 16, fmt(v), "fig-small fig-mono fig-strong") : "").join("")).join("");
    const path = "M" + zigzag.slice(0, last + 1).map(([r, c]) => (gx + c * s + s / 2) + " " + (gy + r * s + s / 2)).join(" L");
    const head = seq.slice(0, last + 1).map(fmt);
    return figSvg(640, 282,
      pipeline +
      fig.text(8, 70, L("原始像素块（平滑）", "Pixel block (smooth)"), "fig-small fig-muted-text", "start") +
      fig.pixels(8, 82, P, 20) +
      fig.arrow(172, 178, 190, 178) +
      fig.text(gx, 70, L("量化后：64 个里只有 " + nonzero + " 个非零", "Quantized: " + nonzero + " of 64 nonzero"), "fig-small fig-muted-text", "start") +
      cells + '<path d="' + path + '" fill="none" stroke="#4670a7" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.7"/>' + nums +
      fig.text(404, 98, L("按之字形读（低频 → 高频）：", "Zigzag order (low → high freq.):"), "fig-small fig-muted-text", "start") +
      fig.text(404, 122, head.slice(0, 8).join("  "), "fig-mono fig-small", "start") +
      fig.text(404, 142, head.slice(8).join("  "), "fig-mono fig-small", "start") +
      fig.text(404, 166, L("EOB：剩下 " + (63 - last) + " 个 0 只用一个符号", "EOB: the last " + (63 - last) + " zeros cost one symbol"), "fig-small fig-accent-text", "start") +
      fig.text(404, 200, L("其余写成（几个 0，下一个值）", "The rest becomes (zero run, value)"), "fig-small", "start") +
      fig.text(404, 218, L("再交给 Huffman 码", "pairs for the Huffman coder"), "fig-small", "start") +
      fig.text(404, 242, L("左上角的 DC 只传它和", "The top-left DC is sent as the"), "fig-small fig-muted-text", "start") +
      fig.text(404, 260, L("上一块 DC 的差", "difference from the last block's DC"), "fig-small fig-muted-text", "start"),
      L("JPEG 基线流程与一个 8×8 块的例子", "The baseline JPEG pipeline and one 8×8 block"));
  },
  caption: [
    "一个平滑的 8×8 块，用标准附录里的示例亮度量化表量化后，64 个数只剩 7 个非零，全挤在左上角（低频）。虚线是之字形读取顺序：非零值排在最前面，后面 49 个 0 合并成一个“块结束”（EOB）符号。",
    "A smooth 8×8 block quantized with the example luminance table from the standard: only 7 of 64 numbers stay nonzero, all in the top-left (low frequencies). The dashed line is the zigzag reading order: the nonzero values come first, and the 49 trailing zeros collapse into one end-of-block (EOB) symbol.",
  ],
  how: [
    ["（常见的 JFIF 文件里）先把 RGB 换成亮度加两个色差通道，色差通常只存一半分辨率，因为人眼对颜色细节不敏感。", "(In common JFIF files) convert RGB to brightness plus two color-difference channels, and usually store color at half resolution, since the eye is less sharp for color."],
    ["每个通道切成 8×8 块，每个像素减 128，再做二维 DCT。", "Cut each channel into 8×8 blocks, subtract 128 from each pixel, and apply the 2-D DCT."],
    ["64 个系数各除以量化表里对应的步长并取整。常见软件里的“质量”滑块，其实就是把整张表放大或缩小（标准本身没有规定这个滑块）。", "Divide each of the 64 coefficients by its entry in the quantization table and round. The “quality” slider in common software simply scales this whole table (the standard itself defines no such slider)."],
    ["按之字形顺序读系数：DC 写成与上一块 DC 的差，其余写成（几个 0，下一个值），最后加 EOB，全部用 Huffman 码写出。", "Read the coefficients in zigzag order: DC as the difference from the previous block's DC, the rest as (zero run, value) pairs ending with EOB, all written with Huffman codes."],
    ["解码器反过来：解出整数，乘回步长，做逆 DCT，加回 128。", "The decoder reverses this: decode the integers, multiply by the steps, invert the DCT, and add 128."],
  ],
  tradeoff: [
    "每个 8×8 块各自量化，压得狠时块边界会露出来（方块效应），锐利边缘旁还会有“蚊子噪声”般的振铃，所以文字和线条图很难看。码表基本固定的 Huffman 码比自适应的算术编码费比特。基线只支持 8 位，没有透明通道。标准里的无损模式是另一套简单的预测编码，效果一般，很少使用。每重新保存一次还会再损失一次。",
    "Each 8×8 block is quantized on its own, so at strong compression block borders show (blocking), and sharp edges get “mosquito” ringing; text and line art look bad. Huffman codes with largely fixed tables waste bits compared with adaptive arithmetic coding. The baseline supports only 8 bits and no transparency. The standard's lossless mode is a separate, simple predictive coder that performs modestly and is rarely used. Every re-save loses quality again.",
  ],
  legacy: [
    "三十多年后 JPEG 仍是用得最广的图像格式之一。“变换 → 量化 → 熵编码”这套骨架被视频标准（MPEG、H.26x）沿用，学习型编码器（如 Hyperprior）也保留了同样的结构，只是把变换和概率模型换成神经网络。它的弱点则催生了后来者：JPEG 2000 用小波去掉方块，JPEG XR 用可逆整数变换加重叠滤波，JPEG XL 甚至能把现有 JPEG 文件无损地重新压缩得更小。它的预测式无损模式则被后来的 CALIC 和 JPEG-LS 超过。",
    "More than thirty years later JPEG is still one of the most widely used image formats. Its “transform → quantize → entropy code” skeleton was carried into video standards (MPEG, H.26x), and learned codecs such as the hyperprior model keep the same structure, with neural networks as the transform and the probability model. Its weaknesses drove successors: JPEG 2000 removed blocks with wavelets, JPEG XR used a reversible integer transform with overlap filtering, and JPEG XL can even recompress existing JPEG files losslessly into smaller ones. Its predictive lossless mode was later surpassed by CALIC and JPEG-LS.",
  ],
  modules: ["dct", "quantization", "huffman", "arithmetic", "pipeline"],
});

defineEntry("bindct", {
  short: ["binDCT", "binDCT"],
  parentNotes: {
    dct: ["要逼近的目标就是 DCT：沿用它的快速算法流程图（Chen 和 Loeffler 的分解），只把其中的旋转换掉。", "The target is the DCT itself: it keeps the DCT's fast-algorithm flowgraph (Chen's and Loeffler's factorizations) and replaces only the rotations in it."],
    lifting: ["把每个旋转拆成 lifting 步骤：每步只用一个数去修改另一个，所以中间取整也能精确撤销。", "Each rotation is split into lifting steps: each step changes one number using only the other, so it can be undone exactly even with rounding inside."],
  },
  hook: [
    "把 DCT 拆成只用加法和移位的 lifting 小步：整数进、整数出，还能一步不差地倒回去。",
    "Break the DCT into lifting steps that use only adds and shifts: integers in, integers out, and every step can be run backwards exactly.",
  ],
  problem: () => [
    `DCT 的权重是余弦值，都是无理数。实现它要做实数乘法，这在当时的廉价芯片上很贵；更麻烦的是，结果取整后，逆变换回不到原来的整数，所以基于 DCT 的编码器做不了${term("lossless")}。JPEG 只好为无损另造一套完全不同的预测方法，有损和无损无法共用一条流程。`,
    `The DCT's weights are cosines, which are irrational numbers. Implementing it takes real-valued multiplications, which were expensive on the cheap chips of the time. Worse, once the results are rounded, the inverse no longer returns the original integers, so a DCT codec cannot be ${term("lossless")}. JPEG had to build an entirely separate predictive method for lossless coding; lossy and lossless could not share one pipeline.`,
  ],
  idea: () => [
    `快速 DCT 可以画成一张流程图，由“和与差”的蝶形运算和若干平面旋转组成。每个旋转都能改写成三步${term("lifting")}：<b>每一步只改两个数中的一个，改多少只由另一个数决定</b>。撤销时把同样的量减回去即可，哪怕中间取了整也照样精确（这就是${term("integer-lifting")}）。再把每步的乘数近似成 k/2ᵐ 这样的二进分数，例如 3/8，乘法就只剩加法和移位。好比拼魔方：每一步都有确定的反向操作，倒着做一遍就回到原样。`,
    `A fast DCT can be drawn as a flowgraph of sum-and-difference butterflies and a few plane rotations. Each rotation can be rewritten as three ${term("lifting")} steps: <b>each step changes only one of the two numbers, by an amount that depends only on the other</b>. To undo a step, subtract the same amount; this stays exact even with rounding inside (that is ${term("integer-lifting")}). Then each multiplier is approximated by a dyadic fraction k/2ᵐ such as 3/8, so multiplication reduces to adds and shifts. Think of a Rubik's cube: every move has an exact reverse, so replaying the moves backwards restores the start.`,
  ],
  figure: () => {
    const { rect } = transformFig;
    const f = (k, v) => Math.floor(k * v / 8);
    const a0 = 100, b0 = 60;
    const b1 = b0 + f(3, a0), a1 = a0 - f(5, b1), b2 = b1 + f(3, a1);
    const cols = [[a0, b0], [a0, b1], [a1, b1], [a1, b2]];
    const changed = [null, 1, 0, 1];
    const xs = [40, 200, 360, 520], ya = 52, yb = 132, w = 64, h = 32;
    const ops = [["b ← b + ⌊3a/8⌋", f(3, a0)], ["a ← a − ⌊5b/8⌋", f(5, b1)], ["b ← b + ⌊3a/8⌋", f(3, a1)]];
    const boxes = cols.map(([a, b], i) =>
      fig.box(xs[i], ya, w, h, a, changed[i] === 0 ? "fig-box-accent" : "") +
      fig.box(xs[i], yb, w, h, b, changed[i] === 1 ? "fig-box-accent" : "")).join("");
    const lanes = [0, 1, 2].map(i => fig.arrow(xs[i] + w, ya + h / 2, xs[i + 1] - 4, ya + h / 2) + fig.arrow(xs[i] + w, yb + h / 2, xs[i + 1] - 4, yb + h / 2)).join("");
    const diag = fig.arrow(xs[0] + w, ya + h, xs[1] - 4, yb, "fig-dash") + fig.arrow(xs[1] + w, yb, xs[2] - 4, ya + h, "fig-dash") + fig.arrow(xs[2] + w, ya + h, xs[3] - 4, yb, "fig-dash");
    const labels = ops.map(([t, amt], i) => fig.text((xs[i] + w + xs[i + 1]) / 2, 22, t, "fig-small fig-mono") +
      fig.text((xs[i] + w + xs[i + 1]) / 2, 38, "(" + (i === 1 ? "−" : "+") + amt + ")", "fig-small fig-mono fig-accent-text")).join("");
    return figSvg(600, 262,
      fig.text(14, ya + 21, "a", "fig-strong", "start") + fig.text(14, yb + 21, "b", "fig-strong", "start") +
      lanes + diag + boxes + labels +
      rect(8, 178, 584, 76, "fig-box-muted", 6) +
      fig.text(20, 198, L("解码：倒着做，加减互换", "Decoder: same steps in reverse, signs flipped"), "fig-small fig-strong", "start") +
      fig.text(20, 220, "b = " + b2 + " − " + f(3, a1) + " = " + b1 + " → a = " + a1 + " + " + f(5, b1) + " = " + a0 + " → b = " + b1 + " − " + f(3, a0) + " = " + b0 + " ✓", "fig-small fig-mono", "start") +
      fig.text(20, 244, L("⌊3a/8⌋ = (2a + a) >> 3：只用加法和移位，不用乘法器", "⌊3a/8⌋ = (2a + a) >> 3: adds and shifts only, no multiplier"), "fig-small fig-muted-text", "start"),
      L("三步 lifting 近似一个旋转，并且能精确倒回", "Three lifting steps approximate a rotation and invert exactly"));
  },
  caption: [
    "两个整数经过三步 lifting（乘数 3/8 和 5/8 只是示意），合起来接近一次旋转，也就是快速 DCT 里的基本零件。每一步只改高亮的那个数。解码器用同样的取整算出同样的修改量，倒着减回去，100 和 60 一个不差地回来了：取整没有破坏可逆性。",
    "Two integers pass through three lifting steps (the multipliers 3/8 and 5/8 are for illustration); together they come close to a rotation, the basic part of a fast DCT. Each step changes only the highlighted number. The decoder computes the same rounded amounts and subtracts them in reverse, and 100 and 60 come back exactly: rounding does not break reversibility.",
  ],
  how: [
    ["从一张快速 DCT 流程图出发（Chen 或 Loeffler 的分解），它由蝶形运算和旋转组成。", "Start from a fast-DCT flowgraph (Chen's or Loeffler's factorization), made of butterflies and rotations."],
    ["把每个旋转换成 lifting 步骤：一般是三步，也可以把缩放因子挪到最后，只用两步。", "Replace each rotation with lifting steps: usually three, or two if a scaling factor is moved to the end."],
    ["把每个乘数近似成 k/2ᵐ，于是乘法变成移位加法。选的分母越大，越接近真正的 DCT，但运算也越多。", "Approximate each multiplier by k/2ᵐ, so multiplications become shifts and adds. Larger denominators come closer to the true DCT but cost more operations."],
    ["有损编码时，把剩下的缩放因子并进量化表里；无损编码时，直接编码整数输出。", "For lossy coding, fold the leftover scaling factors into the quantization table; for lossless coding, code the integer outputs directly."],
    ["解码器按相反顺序执行每一步，加减互换。", "The decoder runs every step in reverse order with additions and subtractions swapped."],
  ],
  tradeoff: [
    "它只是近似：系数和真正的 DCT 略有出入，能量集中稍差一点，精度和加法次数需要权衡。正因为系数只是近似，和普通 IDCT 解码器混用时会有小误差。它仍然是分块变换，压得狠时方块边界照样会出现。无损时每个系数的每一位都要保留，所以压缩率不会很高：在 Liang 和 Tran 2001 年的测试里，总体不如 LOCO-I 和 CALIC。它换来的是有损和无损能共用一套流程。",
    "It is an approximation: its coefficients differ slightly from the true DCT, energy compaction is a little lower, and accuracy is traded against the number of additions. Because the coefficients are approximate, pairing it with an ordinary IDCT decoder causes small mismatches. It is still a block transform, so block borders still appear at strong compression. In lossless mode every bit of every coefficient must be kept, so ratios stay modest: in Liang and Tran's 2001 tests it was behind LOCO-I and CALIC overall. What the transform buys is one shared pipeline for lossy and lossless.",
  ],
  legacy: [
    "用整数近似 DCT 后来成为视频标准的常态，不过都是各自单独设计的：H.264 的核心变换只用加法和移位，HEVC 的则要用整数乘法。Tran 团队随后又做出带前置、后置滤波的重叠变换（Tran、Liang、Tu，2003），其中也有用 lifting 的可逆整数版本。作者之一 Tu 后来在微软参与了 HD Photo，也就是后来的 JPEG XR；它同样把 lifting 整数变换和跨块滤波合在一起。",
    "Integer approximations of the DCT became the norm in video standards, though each was designed separately: H.264's core transform needs only adds and shifts, while HEVC's uses integer multiplications. Tran's group then built lapped transforms with pre- and post-filters (Tran, Liang, and Tu, 2003), including reversible integer versions made with lifting. One of the authors, Tu, later worked at Microsoft on HD Photo, which became JPEG XR and likewise combines a lifting-based integer transform with filtering across blocks.",
  ],
  modules: ["dct", "wavelet", "quantization"],
});

defineEntry("jpeg-xr", {
  short: ["JPEG XR", "JPEG XR"],
  parentNotes: {
    bindct: ["核心变换同样是由 lifting 步骤搭成、只用整数运算的可逆变换，形状接近 DCT。两者的联系是我们的理解：binDCT 团队 2003 年的重叠变换论文作者之一 Tu，也是 HD Photo 论文的作者；而 JPEG XR 的介绍文章列为背景的，是 Malvar 的重叠变换。", "Its core transform is likewise reversible, close to a DCT, and built from lifting steps with integer arithmetic only. The link is our reading: Tu, a co-author of the binDCT group's 2003 paper on lapped transforms, also co-wrote the HD Photo paper, while the overview of JPEG XR lists Malvar's lapped transforms as its background."],
    jpeg: ["保留 JPEG 的骨架：分块变换、量化、系数扫描和变长码；目标是修掉 JPEG 的几个短板：方块效应、只有 8 位、无损要另起炉灶。", "It keeps JPEG's skeleton of block transform, quantization, coefficient scanning, and variable-length codes, and sets out to fix JPEG's weak spots: blocking, 8-bit only, and a separate method for lossless."],
  },
  hook: [
    "4×4 整数变换做两层，块边界先“抹匀”；一个格式同时做有损、无损和高动态范围。",
    "A 4×4 integer transform applied twice, with block edges blended first: one format for lossy, lossless, and high dynamic range.",
  ],
  problem: [
    "到 2000 年代中期，相机能记录每通道 12 到 14 位的数据，还有高动态范围（HDR）图像，可 JPEG 只能存 8 位，压得狠了有方块，也无法用同一套工具做无损。JPEG 2000 解决了大部分问题，但它逐位平面的算术编码计算量大，在当时的相机和电脑上很慢。微软想让画质接近 JPEG 2000、计算量接近 JPEG，于是做了 HD Photo（2006），后来标准化为 JPEG XR（ITU-T T.832 / ISO/IEC 29199-2，2009）。",
    "By the mid-2000s cameras recorded 12 to 14 bits per channel, and high-dynamic-range (HDR) images were appearing, yet JPEG stored only 8 bits, showed blocks under strong compression, and could not do lossless with the same tools. JPEG 2000 fixed most of this, but its bit-plane arithmetic coding was heavy and slow on the cameras and PCs of the day. Microsoft wanted image quality near JPEG 2000 at a computing cost near JPEG's, and built HD Photo (2006), standardized as JPEG XR (ITU-T T.832 / ISO/IEC 29199-2, 2009).",
  ],
  idea: () => [
    `用一个很小的可逆整数变换，但分两层用：先在每个 4×4 块里做，再把 16 个块的平均值（DC）凑成一个新的 4×4 块再做一次。这样就得到三层：DC、低通（LP）、高通（HP），很像小波的${term("multiresolution")}。<b>变换之前，还可以先用一个重叠滤波把跨越块边界的像素“抹匀”</b>，量化后块与块的接缝就不会变成生硬的台阶，就像铺瓷砖前先把相邻边缘磨平。所有步骤都是整数${term("lifting")}，量化步长取 1 时就是${term("lossless")}，有损和无损走同一条路。`,
    `Use a tiny reversible integer transform, but twice: first inside each 4×4 block, then on a new 4×4 block made from the averages (DC values) of 16 blocks. That gives three layers, DC, low-pass (LP), and high-pass (HP), much like a wavelet's ${term("multiresolution")} pyramid. <b>Before transforming, an optional overlap filter blends pixels across block edges</b>, so after quantization the seams between blocks do not turn into hard steps, like sanding neighboring tile edges before laying them. Every step is integer ${term("lifting")}, so with a quantization step of 1 the result is ${term("lossless")}, and lossy and lossless share one path.`,
  ],
  figure: () => {
    const { rect } = transformFig;
    const bs = 40, mx = 20, my = 56;
    let mb = "";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++)
      mb += rect(mx + c * bs, my + r * bs, bs, bs, "", 0) + rect(mx + c * bs + 16, my + r * bs + 16, 8, 8, "fig-box-dark", 1);
    const overlap = '<rect x="' + (mx + bs / 2 + bs) + '" y="' + (my + bs / 2 + bs) + '" width="' + bs + '" height="' + bs + '" fill="#4670a7" fill-opacity="0.18" stroke="#4670a7" stroke-width="2" stroke-dasharray="5 4"/>';
    const cs = 20, dx = 286, dy = 96;
    let dc = "";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) dc += rect(dx + c * cs, dy + r * cs, cs, cs, r + c ? "fig-box-accent" : "fig-box-dark", 0);
    return figSvg(620, 262,
      fig.text(mx, 18, L("第 1 层", "Stage 1"), "fig-strong", "start") +
      fig.text(mx, 36, L("16×16 宏块里的 16 个 4×4 块各做一次", "a 4×4 transform in each of 16 blocks"), "fig-small fig-muted-text", "start") +
      mb + overlap +
      fig.arrow(186, 136, 278, 136) + fig.text(232, 128, L("16 个 DC", "16 DCs"), "fig-small") +
      fig.text(dx - 10, 66, L("第 2 层", "Stage 2"), "fig-strong", "start") +
      fig.text(dx - 10, 84, L("对 16 个 DC 再变换", "transform the DCs again"), "fig-small fig-muted-text", "start") +
      dc +
      fig.arrow(370, 104, 428, 74) + fig.arrow(370, 152, 428, 146) +
      fig.box(432, 56, 180, 34, L("DC × 1（宽高各 1/16）", "DC × 1 (1/16 width)"), "fig-box-dark") +
      fig.box(432, 128, 180, 34, L("LP × 15（宽高各 1/4）", "LP × 15 (1/4 width)"), "fig-box-accent") +
      fig.box(432, 200, 180, 34, L("HP × 240（原尺寸）", "HP × 240 (full width)"), "") +
      fig.curve(180, 218, 428, 217) +
      fig.text(196, 210, L("每块剩下 15 个高频", "15 high-pass per block"), "fig-small", "start") +
      fig.text(mx, 248, L("蓝色方块：一个重叠滤波窗口，跨在四个块的交界上", "Blue square: one overlap-filter window, straddling four blocks"), "fig-small fig-muted-text", "start"),
      L("JPEG XR 的两层变换与重叠滤波", "JPEG XR's two-stage transform and overlap filter"));
  },
  caption: [
    "一个 16×16 宏块：第 1 层对每个 4×4 块做变换，每块留下 15 个高通系数（共 240 个），黑色小方块是每块的 DC。16 个 DC 组成新的 4×4 块，再变换一次，得到 1 个 DC 和 15 个低通系数。1 + 15 + 240 = 256，正好是像素数，没有多也没有少。三个频带分别对应 1/16、1/4 和完整宽度的图像，所以只解前两个就能得到缩略图。",
    "One 16×16 macroblock. Stage 1 transforms each 4×4 block, leaving 15 high-pass coefficients per block (240 in all); the small black squares are each block's DC. The 16 DCs form a new 4×4 block that is transformed again into 1 DC and 15 low-pass coefficients. 1 + 15 + 240 = 256, exactly the number of pixels. The three bands match pictures at 1/16, 1/4, and full width, so decoding just the first two yields a thumbnail.",
  ],
  how: [
    ["先做可逆的整数颜色变换；格式支持从 1 位黑白到 32 位浮点的多种像素格式（32 位格式只支持有损），以及透明通道。", "Apply a reversible integer color transform; the format supports pixel formats from 1-bit black-and-white up to 32-bit floating point (32-bit formats are lossy only), plus alpha."],
    ["（可选）重叠滤波：在 4×4 块的交界处用 lifting 小步把两边像素混合一下。", "(Optional) overlap filter: at the borders between 4×4 blocks, mix pixels from both sides with small lifting steps."],
    ["对每个 4×4 块做核心变换；每个 16×16 宏块的 16 个 DC 再做第二层（同样可以先做重叠滤波）。", "Apply the core transform to each 4×4 block; then apply a second stage to the 16 DCs of each 16×16 macroblock (again optionally after overlap filtering)."],
    ["对 DC、LP、HP 三个频带分别量化（步长为 1 即无损），再用自适应的扫描顺序和变长码写出系数。", "Quantize the DC, LP, and HP bands separately (a step of 1 means lossless), then write the coefficients with an adaptive scan order and adaptive variable-length codes."],
    ["码流可以按频带或按空间分块组织，解码器只取需要的部分，就能得到低分辨率版本或某个局部。", "The bitstream can be ordered by band or by spatial tile, so a decoder can take only what it needs for a lower resolution or a region."],
  ],
  tradeoff: [
    "在 JPEG 委员会的测试里，它明显好于 JPEG，和 JPEG 2000 很接近，多数时候略差一点；码率较高时，人眼几乎看不出三者的差别。后来又被基于视频编码的 HEIF、AVIF 超越。它与 JPEG 解码器不兼容，基本只在微软的软件里得到支持，浏览器支持后来也消失了。重叠滤波能减轻方块，但要多花一点计算，所以编码器可以把它关掉。",
    "In the JPEG committee's tests it clearly beat JPEG and came very close to JPEG 2000, usually slightly behind; at higher rates viewers could hardly tell the three apart. Video-codec-based formats such as HEIF and AVIF later surpassed it. It is not compatible with JPEG decoders, was supported mostly in Microsoft software, and its browser support later disappeared. The overlap filter reduces blocking but costs a little extra computation, so the encoder may switch it off.",
  ],
  legacy: [
    "JPEG XR 的普及有限，但它证明了：一个只用整数加法和移位的可逆变换，可以让有损、无损和高位深共用一个编码器；分块编码器也可以靠重叠滤波而不是换成小波来对付方块效应。这些目标后来在 JPEG XL 等格式里以各自不同的设计再次出现。",
    "JPEG XR saw limited adoption, but it showed that one reversible transform built from integer adds and shifts can let lossy, lossless, and high-bit-depth coding share a single codec, and that a block coder can fight blocking with overlap filtering instead of switching to wavelets. The same goals reappeared later, through separate designs, in formats such as JPEG XL.",
  ],
  modules: ["dct", "quantization", "wavelet"],
});
