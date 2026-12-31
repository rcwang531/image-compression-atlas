"use strict";

/*
 * Error-bounded compression of scientific data: SZ3 (2021), real information content (2021),
 * IPComp (2025) and HSZ (2026). Facts checked against the full papers in December 2026.
 * Worked examples are our own small illustrations.
 */

defineEntry("sz3-2021", {
  short: ["SZ3 模块化压缩", "SZ3"],
  parentNotes: {
    huffman: ["取整以后，大多数编号是 0 或很小的数。SZ3 的通用流水线用 Huffman 码给常见编号短码字；为 GAMESS 数据做的版本改用一棵事先定好的 Huffman 树，省去建树和存树。",
      "After rounding, most bin numbers are 0 or close to it. SZ3's general pipelines give the common ones short Huffman codewords; the version for GAMESS data uses a Huffman tree fixed in advance, which saves building and storing one."],
    lz77: ["逐符号编码看不到成片重复的内容，所以最后再接一个通用无损压缩器，论文主要用 Zstandard。它和 LZ77 一样，把重复的片段写成对前文的引用。",
      "A symbol-by-symbol code misses repeated stretches, so a general lossless compressor comes last, mostly Zstandard in the paper. Like LZ77, it writes a repeated stretch as a reference to earlier data."],
  },
  tldr: [
    "科学模拟产生大量小数，末尾的数位近乎随机，无损压缩常常只能压到一半。SZ 系列的做法是：先猜下一个数，再把猜错的部分按误差上限取整，最后把整数压小。这样每个数的误差都不超过用户给的上限。不同数据适合不同的猜法，2021 年的 SZ3 就把流程拆成五个可以替换的模块，换一个模块就得到一个新压缩器。论文为量子化学数据拼出的版本，在误差上限 1e-10 时，压缩率比原来的专用压缩器高约 17% 到 27%，但压缩速度降到四成以下。没有一种组合在所有数据上都最好，用户仍要自己选。",
    "Scientific simulations produce huge numbers of decimals whose last digits are nearly random, so lossless compression often only halves them. The SZ family works differently: guess the next number, round the miss according to an error limit, then compress the resulting integers. Every number ends up within the limit the user gave. Different data call for different ways of guessing, so SZ3 (2021) splits the process into five replaceable modules; swap one and you have a new compressor. A version assembled for quantum-chemistry data compresses about 17% to 27% better than the earlier specialised compressor at an error limit of 1e-10, but at under 40% of its compression speed. No combination is best on all data, so users still have to choose.",
  ],
  hook: ["预测、按误差上限取整、再无损压缩；每一步都做成可以替换的模块。", "Predict, round within an error limit, then compress losslessly, with every step a replaceable module."],
  problem: ["在 SZ3 之前，SZ 已经能保证误差，但各个步骤写死在一起。论文说，SZ2 有 120 多个函数，不同的数据类型和维数各写一份。想为一种新数据换个预测方法，要改很多地方。而最合适的方法确实会变：同一份数据，误差上限放宽或收紧，最好的预测器都可能不同。",
    "Before SZ3, SZ already guaranteed the error, but its steps were welded together. The paper counts more than 120 functions in SZ2, with separate copies for each data type and number of dimensions. Trying another predictor for a new kind of data meant changes in many places. And the best method does change: even for one data set, a looser or tighter error limit can favour a different predictor."],
  idea: () => [
    `<b>只让一个步骤产生误差，其余步骤都可以随意替换。</b>流水线里只有${term("quantization", "量化")}会丢信息，误差上限由它一个模块保证。预测器只影响${term("residual", "残差")}的大小，也就是影响文件大小；后面的编码全是无损的。所以换预测器、换编码器，都不会破坏误差保证。`,
    `<b>Let one step cause all the error, and the others can be swapped freely.</b> Only ${term("quantization")} loses information, so that one module guarantees the error limit. The predictor affects only how large the ${term("residual", "residuals")} are, and so the file size; all later coding is lossless. Changing the predictor or the coder therefore never breaks the guarantee.`],
  figure: () => {
    const names = [L("预处理", "prepare"), L("预测", "predict"), L("量化", "quantize"), L("编码", "encode"), L("无损压缩", "lossless")];
    const eg = [L("取对数、转置", "log, transpose"), L("邻居、插值", "neighbours"), L("步长 2ε", "step 2ε"), "Huffman", "Zstandard"];
    return figSvg(560, 150,
      names.map((n, i) => fig.box(10 + i * 110, 40, 90, 42, n, i === 2 ? "fig-box-accent" : i === 1 ? "fig-box-blue" : "") +
        fig.text(55 + i * 110, 102, eg[i], "fig-small") + (i < 4 ? fig.arrow(102 + i * 110, 61, 118 + i * 110, 61) : "")).join("") +
      fig.text(275, 24, L("误差只在这里产生", "the only step that adds error"), "fig-small fig-accent-text") +
      fig.text(280, 134, L("每个框都可以换成别的做法", "every box can be swapped for another method"), "fig-small fig-muted-text"),
      L("SZ3 的五个模块", "The five modules of SZ3"));
  },
  caption: ["五个模块和常见的选择。ε 是用户给的误差上限。", "The five modules with common choices. ε is the user's error limit."],
  how: [
    ["预处理（可跳过）：例如先取对数，把“相对误差不超过百分之几”变成普通的绝对误差上限。", "Prepare (optional): for example take logarithms, which turns a relative error limit into an ordinary absolute one."],
    ["预测：用邻近的点、一个拟合的平面或插值公式猜当前的数。", "Predict: guess the current number from nearby points, a fitted plane or an interpolation formula."],
    ["量化：把猜错的部分放进宽度为 2ε 的格子，只记格子编号；差得太多、超出编号范围的数单独存。", "Quantize: put the miss into bins of width 2ε and keep only the bin number; values too far off for the available numbers are stored separately."],
    ["编码：常见的编号用短码字，例如 Huffman 码。", "Encode: give common bin numbers short codewords, for example with a Huffman code."],
    ["再用 Zstandard 之类的通用压缩器去掉剩下的重复。", "Remove what repetition is left with a general compressor such as Zstandard."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子。五个数，误差上限 ε = 0.5，所以格子宽 2ε = 1。预测方法最简单：猜它等于前一个<b>解码后</b>的数，第一个数猜 0。</p>`,
        `<p>This example is our own. Take five numbers and an error limit ε = 0.5, so bins are 2ε = 1 wide. The predictor is the simplest one: guess the previous <b>decoded</b> number, and 0 for the first.</p>`) +
        table([L("原值", "Original"), L("预测", "Prediction"), L("差", "Miss"), L("格子编号", "Bin number"), L("解码值", "Decoded"), L("误差", "Error")], [
          ["10.0", "0", "10.0", "10", "10", "0.0"],
          ["10.4", "10", "0.4", "0", "10", "0.4"],
          ["10.8", "10", "0.8", "1", "11", "0.2"],
          ["11.2", "11", "0.2", "0", "11", "0.2"],
          ["11.6", "11", "0.6", "1", "12", "0.4"],
        ]) +
        L(`<p>要存的只有 10, 0, 1, 0, 1。小整数反复出现，后面的编码就能压得很小。每个误差都不超过 0.5。</p>
        <p><b>为什么要用解码后的数来猜？</b>假如编码器用原值来猜，后四个差都是 0.4，编号全是 0，解码器只好一路输出 10。到最后一个数，误差已经是 1.6。这叫${term("drift", "漂移")}。两边都用解码后的数，误差就不会累积，这种做法叫${term("closed-loop", "闭环预测")}。</p>`,
        `<p>Only 10, 0, 1, 0, 1 is stored. Small integers that keep recurring compress well in the later steps. No error exceeds 0.5.</p>
        <p><b>Why guess from decoded numbers?</b> Suppose the encoder guessed from the originals. The last four misses would all be 0.4, every bin number would be 0, and the decoder could only output 10 each time. By the last number the error would be 1.6. This is called ${term("drift")}. When both sides use decoded numbers the error cannot pile up; that is ${term("closed-loop")}.</p>`),
    },
    {
      id: "guarantee",
      title: ["误差保证从哪里来", "Where the guarantee comes from"],
      body: () => L(
        `<p>设原值为 x，两边一致的预测为 p，误差上限为 ε：</p>`,
        `<p>Let x be the original, p the prediction (the same on both sides) and ε the error limit:</p>`) +
        '<div class="math">q = round((x − p) / 2ε)，&nbsp; x̂ = p + 2ε·q &nbsp;⇒&nbsp; |x − x̂| ≤ ε</div>'.replace("，", L("，", ",")) +
        L(`<p>取整最多差半格，半格就是 ε。这里没有要求预测准确：猜得很差时，编号会很大，文件变大，误差仍不超过 ε。编号超出范围的数，论文称为“不可预测的数据”，另外存放，同样满足误差上限。</p>
        <p>这个推导有三个前提：编码器和解码器算出同一个 p；q 之后的步骤都是无损的；不计浮点运算本身的微小舍入。它保证的是每一点的${term("linf-error", "最大误差")}。由这些数再算出来的结果，例如导数，误差会是多少，它没有直接说明；这个问题见<a class="text-link" href="#method/qoi-retrieval">按结果误差读取</a>。</p>
        <p>SZ3-Truncation 是一个例外的组合：它只保留每个数最高的几个字节，用户给的是字节数，不是误差上限。</p>`,
        `<p>Rounding is off by at most half a bin, and half a bin is ε. Nothing here requires a good prediction: a poor guess gives a large bin number and a larger file, but the error is still at most ε. Numbers whose bin falls outside the allowed range, which the paper calls unpredictable data, are stored separately and also respect the limit.</p>
        <p>Three things are assumed: encoder and decoder compute the same p; every step after q is lossless; and the tiny rounding of floating-point arithmetic itself is ignored. What is guaranteed is the ${term("linf-error")} at each point. It does not directly say how wrong a result computed from the data, such as a derivative, will be; for that see <a class="text-link" href="#method/qoi-retrieval">reading by result error</a>.</p>
        <p>SZ3-Truncation is an exception among the combinations: it keeps only the top few bytes of each number, and the user sets the number of bytes, not an error limit.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(
        `<p><b>量子化学数据（GAMESS）。</b>原来的专用压缩器叫 SZ-Pastri。新版本 SZ3-Pastri 换了一种存放“不可预测数据”的方法，并在最后加上 Zstandard。绝对误差上限为 1e-10 时：</p>`,
        `<p><b>Quantum-chemistry data (GAMESS).</b> The earlier specialised compressor is SZ-Pastri. The new SZ3-Pastri stores the unpredictable data differently and adds Zstandard at the end. With an absolute error limit of 1e-10:</p>`) +
        table([L("数据", "Data"), L("SZ-Pastri 压缩率", "SZ-Pastri ratio"), L("只加 Zstandard", "plus Zstandard only"), L("SZ3-Pastri 压缩率", "SZ3-Pastri ratio"), L("压缩速度（MB/s）", "Compression speed (MB/s)")], [
          ["ff|ff", "8.46", "9.27", "10.76", "662 → 244"],
          ["ff|dd", "8.40", "9.23", "10.06", "644 → 221"],
          ["dd|dd", "9.14", "9.96", "10.71", "613 → 227"],
        ]) +
        L(`<p>最后一列是从 SZ-Pastri 到 SZ3-Pastri。压得更小，但慢了不少。</p>
        <p><b>X 射线成像数据（APS）。</b>误差上限小于 0.5 时，换成沿时间方向预测的流水线。论文说这时它等于无损，压缩率比第二名高 18% 和 12%（两份数据）。</p>
        <p><b>通用数据。</b>在湍流数据 Miranda 上，画质同为 PSNR 90 dB 时，用插值预测的 SZ3-Interp 压缩率是 47，用邻点和平面预测的 SZ3-LR 是 30。但在 Scale 和 Hurricane 两份气候数据上，要求高精度时 SZ3-LR 更好。只截断字节的版本压缩速度约 1 GB/s，压缩效果最差。</p>
        <p><b>这些数字没有说明什么。</b>“提高 20%”来自为特定数据定制的流水线，不是任何数据换上 SZ3 都能得到的。与旧版相比，通用组合 SZ3-LR 的压缩效果和 SZ2.1 几乎相同，好处主要在代码更容易修改。</p>`,
        `<p>The last column goes from SZ-Pastri to SZ3-Pastri. The files are smaller, but compression is much slower.</p>
        <p><b>X-ray imaging data (APS).</b> When the error limit is below 0.5, the pipeline switches to predicting along time. The paper reports that this is effectively lossless on these data, and the ratio is 18% and 12% above the second best on the two data sets.</p>
        <p><b>General data.</b> On the turbulence data Miranda, at the same quality of 90 dB PSNR, SZ3-Interp, which predicts by interpolation, reaches a ratio of 47 against 30 for SZ3-LR, which uses neighbours and fitted planes. On the climate data Scale and Hurricane, SZ3-LR is better when high accuracy is needed. The version that only cuts bytes compresses at about 1 GB/s with the worst quality for its size.</p>
        <p><b>What the numbers do not show.</b> The “20% better” comes from pipelines tailored to particular data; switching any data to SZ3 will not give it automatically. Compared with the older version, the general combination SZ3-LR compresses almost exactly like SZ2.1, and the gain is mainly code that is easier to change.</p>`),
    },
  ],
  tradeoff: ["作者指出：没有一种组合处处最好，插值版压得小但较慢，截断版快但压得差。以下是我们的理解：依次用解码值来预测，使计算前后相依，不容易并行；要读中间一小段，通常也得从头解码；误差上限在压缩时就定死了，以后想要更准，只能重新压缩原始数据。",
    "The authors say no combination wins everywhere: the interpolation version is small but slower, the truncating one fast but poor. Our own reading: predicting from decoded values makes each step depend on earlier ones, which is hard to run in parallel; reading a small part in the middle usually means decoding from the start; and the error limit is fixed at compression time, so more accuracy later means compressing the original data again."],
  legacy: () => [`SZ3 成了后来论文常用的比较对象。<a class="text-link" href="#method/ipcomp-2025">IPComp</a> 保留它的插值预测，让文件可以分批读取；<a class="text-link" href="#method/hsz-2026">HSZ</a> 沿用“预测—量化—编码”的流程，让计算停在解压的中途。到 2026 年，仍有论文用神经网络替换其中的预测器，再与 SZ3 比较。`,
    `SZ3 became a common point of comparison. <a class="text-link" href="#method/ipcomp-2025">IPComp</a> keeps its interpolation predictor and makes the file readable in instalments; <a class="text-link" href="#method/hsz-2026">HSZ</a> follows the same predict, quantize, encode pipeline and computes part-way through decompression. As late as 2026, papers were replacing the predictor with neural networks and comparing the result with SZ3.`],
  modules: ["nearlossless", "prediction", "quantization", "huffman"],
});

defineEntry("bitinfo-2021", {
  short: ["真实信息量", "Real information"],
  parentNotes: {
    shannon: ["直接使用 Shannon 的熵和由它得出的互信息：某一位的“真实信息”，就是相邻两个格点在这一位上的互信息，单位是比特。",
      "It uses Shannon's entropy, and the mutual information built from it, directly: the “real information” in a bit position is the mutual information between that bit at neighbouring grid points, measured in bits."],
  },
  tldr: [
    "天气和气候数据的每个数常用 32 或 64 位存放，但末尾的许多位近乎随机，既占地方又压不动。该留几位，过去多靠经验。Klöwer 等人在 2021 年给出一种由数据自己决定的办法：逐位检查相邻格点的同一位有没有关联。有关联，说明这一位带有真实信息；没有关联，就当作噪声，舍入成 0，再做普通的无损压缩。在欧洲的大气成分数据 CAMS 上，保留 99% 的真实信息时，整体比 64 位存放小 17 倍。它的前提是相邻的点本来就相似；如果有用的信号看起来像随机数，会被误当成噪声删掉。",
    "Weather and climate data often store each number in 32 or 64 bits, but many of the last bits are nearly random: they take space and will not compress. How many to keep was mostly a matter of experience. In 2021 Klöwer and colleagues let the data decide. For each bit position, check whether neighbouring grid points are related in that bit. If they are, the bit carries real information; if not, treat it as noise, round it to 0, and apply ordinary lossless compression. On the European atmospheric composition data CAMS, keeping 99% of the real information makes the whole set 17 times smaller than 64-bit storage. The method assumes that neighbouring points resemble each other. A useful signal that looks random would be mistaken for noise and removed.",
  ],
  hook: ["看相邻格点的同一位有没有关联，决定每个数该留几位。", "Check whether neighbouring points agree bit by bit to decide how many bits each number deserves."],
  problem: ["当时 CAMS 用 24 位线性量化：把最小值到最大值均匀分成 2²⁴ 份。先定了位数，精度只是附带的结果，并不清楚留下的是不是有用的信息。而且许多大气成分的数值跨越很多个数量级，均匀分格用在它们身上很不合适。大多数有损压缩器也一样，把“要多准”留给用户自己决定。",
    "CAMS then used 24-bit linear quantization: the range from smallest to largest value is cut into 2²⁴ equal steps. The number of bits is chosen first and the precision simply follows, so it was unclear whether the bits kept were useful. Many atmospheric quantities also span many orders of magnitude, which equal steps suit badly. Most lossy compressors likewise leave “how accurate?” to the user."],
  idea: () => [
    `<b>真实的信号在空间上是连续的，噪声不是。</b>把所有格点的第 k 位单独拿出来看。如果知道这一点是 1，就更能猜到旁边也是 1，这一位就含有信息。这种“知道一个能帮忙猜另一个多少”，正是${term("mutual-information", "互信息")}所量的东西。若两者毫无关系，互信息为 0，这一位就可以丢掉。`,
    `<b>A real signal is continuous in space; noise is not.</b> Take bit k of every grid point on its own. If seeing a 1 here makes a 1 next door more likely, the bit holds information. How much knowing one helps to guess the other is exactly what ${term("mutual-information")} measures. If the two are unrelated it is 0, and the bit can go.`],
  figure: () => {
    const hs = [52, 46, 34, 20, 10, 0.6, 0.5, 0.3], x = i => 60 + i * 56;
    return figSvg(560, 190,
      hs.map((h, i) => '<rect class="fig-box ' + (i < 5 ? "fig-box-accent" : "fig-box-muted") + '" x="' + x(i) + '" y="' + (84 - h) + '" width="40" height="' + h + '"/>' +
        fig.box(x(i), 94, 40, 28, i < 5 ? "0/1" : "0", i < 5 ? "fig-box-blue" : "fig-box-muted")).join("") +
      fig.line(56, 84, 496, 84) +
      fig.text(x(0), 22, L("每一位的真实信息", "real information in each bit"), "fig-small", "start") +
      fig.text((x(0) + x(4) + 40) / 2, 146, L("保留：合计达到 99%", "keep: 99% in total"), "fig-small fig-accent-text") +
      fig.text((x(5) + x(7) + 40) / 2, 146, L("舍入成 0", "round to 0"), "fig-small") +
      fig.text(x(0), 174, L("高位（重要）", "high bits"), "fig-small fig-muted-text", "start") + fig.text(x(7) + 40, 174, L("低位（细微）", "low bits"), "fig-small fig-muted-text", "end"),
      L("只保留含有真实信息的位", "Keep only the bits with real information"));
  },
  caption: ["示意图，高度不是论文数据。灰色的位变成 0 以后，无损压缩就容易了。", "A sketch; the heights are not data from the paper. Once the grey bits are 0, lossless compression becomes easy."],
  how: [
    ["取一份有代表性的数据，对每个位置统计相邻格点的 00、01、10、11 各占多少，算出互信息。", "Take a representative sample. For each bit position, count how often neighbours read 00, 01, 10 and 11, and compute the mutual information."],
    ["去掉与 0 没有显著差别的值，再把各位的信息加起来，找出留多少位能达到 99%。", "Drop values not significantly different from 0, add up the information over the bits, and find how many bits reach 99%."],
    ["把每个数舍入到这么多位，后面的位全是 0。", "Round every number to that many bits, leaving zeros after them."],
    ["用通用的无损压缩器存下来，论文用 Zstandard。", "Store the result with a general lossless compressor; the paper uses Zstandard."],
    ["同一个变量以后直接用这个位数，不必每次重新分析。", "Use the same number of bits for that variable from then on, without analysing again each time."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>数字是我们自己设的。第一步，看相邻格点的同一位。设 0 和 1 各占一半，统计相邻两点的四种组合：</p>`,
        `<p>The numbers are our own. Step one: look at one bit position in neighbouring points. Zeros and ones are equally common here, and we count the four pairs:</p>`) +
        table([L("这一位的情况", "This bit"), "00", "01", "10", "11", L("真实信息", "Real information")], [
          [L("相邻总相同", "neighbours always agree"), "1/2", "0", "0", "1/2", L("1 比特", "1 bit")],
          [L("相邻多半相同", "neighbours mostly agree"), "3/8", "1/8", "1/8", "3/8", L("0.189 比特", "0.189 bits")],
          [L("相邻毫无关系", "neighbours unrelated"), "1/4", "1/4", "1/4", "1/4", L("0 比特", "0 bits")],
        ], { prose: true }) +
        L(`<p>中间一行这样算：2 × 3/8 × log₂(3/8 ÷ 1/4) + 2 × 1/8 × log₂(1/8 ÷ 1/4) = 0.439 − 0.250 = 0.189。如果某一位所有格点都是 0，它没有任何不确定，信息也是 0，论文称为“没用到的位”。</p>
        <p>第二步，舍入。32 位浮点数由符号、指数和尾数组成，尾数决定精细程度。假设分析的结果是留 4 位尾数。8 到 16 之间的数，留 4 位就等于按 0.5 一格取整：</p>`,
        `<p>The middle row is 2 × 3/8 × log₂(3/8 ÷ 1/4) + 2 × 1/8 × log₂(1/8 ÷ 1/4) = 0.439 − 0.250 = 0.189. If a bit is 0 at every point there is nothing uncertain about it and its information is also 0; the paper calls such bits unused.</p>
        <p>Step two is rounding. A 32-bit floating-point number has a sign, an exponent and a mantissa, and the mantissa sets how fine it is. Suppose the analysis says to keep 4 mantissa bits. For numbers between 8 and 16, that means rounding to steps of 0.5:</p>`) +
        table([L("原值", "Original"), "10.3", "10.4", "10.6", "10.9"], [[L("舍入后", "Rounded"), "10.5", "10.5", "10.5", "11.0"]]) +
        L("<p>三个不同的数变成了同一串比特，无损压缩器就能把重复的部分写得很短。</p>", "<p>Three different numbers are now the same string of bits, and a lossless compressor can write the repeats very briefly.</p>"),
    },
    {
      id: "guarantee",
      title: ["公式、保证和前提", "The formula, the guarantee and the assumptions"],
      body: () => L(`<p>对某一个比特位置，r 是一个格点的这一位，s 是相邻格点的同一位。p<sub>rs</sub> 是两者同时取某组值的概率：</p>`,
        `<p>For one bit position, r is the bit at a grid point and s the same bit at its neighbour. p<sub>rs</sub> is the probability of a pair of values:</p>`) +
        '<div class="math">I = Σ<sub>r,s</sub> p<sub>rs</sub> · log₂( p<sub>rs</sub> / (p<sub>r</sub> p<sub>s</sub>) )</div>' +
        L(`<p>有几个方向就分别算，再取平均。因为样本有限，完全随机的位也会算出一点点信息，所以论文做了显著性检验（默认置信度 99%），不显著的一律当 0。</p>
        <p><b>能保证的：</b>留下 k 位尾数并四舍五入，相对误差不超过 2<sup>−(k+1)</sup>。这是浮点数的一般性质，对普通大小的数成立，由我们补充说明。上例中 k = 4，上限约 3.1%。符号不会改变。对已经舍入的数再舍入一次，结果不变。</p>
        <p><b>不能保证的：</b>用户没有事先给出误差上限，精度是分析得出的。“保留 99% 信息”是按上面的定义算的，不等于后续分析的结果有 99% 准确。换用 Zfp 压缩时，论文是调到中位误差不大于舍入法，少数点的误差会超出舍入的界限。</p>`,
        `<p>It is computed separately along each direction and averaged. With a finite sample even purely random bits show a trace of information, so the paper applies a significance test (99% confidence by default) and sets anything insignificant to 0.</p>
        <p><b>What is guaranteed:</b> keeping k mantissa bits and rounding to nearest gives a relative error of at most 2<sup>−(k+1)</sup>. This is a general property of floating-point numbers of ordinary size, added here by us. In the example k = 4, so the limit is about 3.1%. The sign never changes, and rounding again changes nothing.</p>
        <p><b>What is not:</b> the user does not set an error limit in advance; the precision comes out of the analysis. “99% of the information” is measured by the definition above and does not mean that later analyses are 99% accurate. When Zfp is used instead, the paper matches the median error to that of rounding, and a small share of points exceeds rounding's limit.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L("<p>主要数据是 CAMS 一个时刻的全球大气成分，共 68 个变量。倍数都相对于 64 位浮点数，是各变量的几何平均：</p>",
        "<p>The main data are one time step of global atmospheric composition from CAMS, with 68 variables. All factors are relative to 64-bit numbers and are geometric means over the variables:</p>") +
        table([L("方法", "Method"), L("保留的真实信息", "Real information kept"), L("压缩倍数", "Factor")], [
          [L("舍入 + Zstandard", "rounding + Zstandard"), "100%", "6"],
          [L("舍入 + Zstandard", "rounding + Zstandard"), "99%", "17"],
          [L("Zfp，三个空间方向一起压", "Zfp, all three spatial directions"), "99%", "24"],
        ], { prose: true }) +
        L(`<p>原来的 24 位线性量化约为 2.7 倍。多数变量每个数的真实信息不到 7 比特。以水汽为例，从保留 100% 到保留 99%，尾数从 16 位减到 7 位，倍数从 7 升到 39。最后那 1% 的信息分散在很多位上，所以很贵。</p>
        <p>另一份数据是欧洲中期天气预报中心（ECMWF）的集合预报气温。把它沿空间和时间四个方向一起用 Zfp 压缩，保留 99% 信息时可以达到 60 到 75 倍，中位误差约 0.1 °C。作者还检查了预报的好坏：保留 99% 和 97% 时，全球地面气温的预报误差没有明显增加；丢掉超过 5% 后开始变差。</p>
        <p><b>这些数字没有说明什么。</b>若原来就用 32 位存放，倍数要减半。60 倍以上只针对气温，不是所有变量。预报检验也只做了地面气温。很弱的水平梯度可能在舍入后消失，论文自己展示了这一点。</p>`,
        `<p>The 24-bit linear quantization in use gave about 2.7. Most variables hold fewer than 7 bits of real information per number. For water vapour, going from 100% to 99% cuts the mantissa from 16 bits to 7 and raises the factor from 7 to 39: the last 1% of information is spread over many bits, which makes it expensive.</p>
        <p>A second data set is temperature from an ensemble forecast by the European weather centre ECMWF. Compressing it with Zfp along space and time together, four dimensions, reaches 60 to 75 times at 99%, with a median error of about 0.1 °C. The authors also checked the forecasts. At 99% and 97% the forecast error of global surface temperature does not rise significantly; beyond a 5% loss it starts to.</p>
        <p><b>What the numbers do not show.</b> If the data were stored in 32 bits to begin with, the factors halve. Factors above 60 are for temperature, not for every variable. The forecast check covers surface temperature only. Very weak horizontal gradients can vanish after rounding, as the paper itself shows.</p>`),
    },
  ],
  tradeoff: ["作者明确列出了限制：数据必须在相邻格点间有关联，相关系数低于约 0.2 时，整份数据都可能被判为噪声；以前做过有损压缩的数据会带有人造的规律，干扰判断；99% 是作者建议的折中，用户可以改。我们的理解：看起来随机但有用的信号，例如孤立的极端值，需要另外检查。",
    "The authors state the limits. Neighbouring points must be related: below a correlation of about 0.2 the whole data set may be judged noise. Data that went through lossy compression before carry artificial patterns that mislead the analysis. And 99% is a suggested compromise the user may change. Our own reading: signals that look random but matter, such as isolated extremes, need a separate check."],
  legacy: () => [`作者把分析工具公开为 Julia 软件包 BitInformation.jl。这篇论文还提议给压缩做“图灵测试”：压缩后的预报应当在各项评分上与原来分不出来。2026 年的 ClimateBenchPress 有 Klöwer 参与，它为气候数据的压缩器规定了统一的数据和误差检查。`,
    `The authors released the analysis as a Julia package, BitInformation.jl. The paper also proposes a “Turing test” for compression: scored in the usual ways, compressed forecasts should be indistinguishable from the originals. ClimateBenchPress (2026), with Klöwer among its authors, sets common data and error checks for climate-data compressors.`],
  modules: ["entropy", "quantization", "lz77"],
});

defineEntry("ipcomp-2025", {
  short: ["IPComp 渐进读取", "IPComp"],
  parentNotes: {
    "sz3-2021": ["沿用 SZ3 的插值预测和按误差上限取整。改动在后面：不再用 Huffman 码把整数一次写完，而是把整数拆成一层层比特分开存，这样可以只读前几层。",
      "It keeps SZ3's interpolation predictor and its rounding within an error limit. The change comes after: instead of writing each integer in one go with a Huffman code, it splits the integers into layers of bits stored separately, so only the first layers need be read."],
  },
  tldr: [
    "普通的误差有界压缩只有一种精度：压缩时定多准，以后就得按那个精度整份读出来。可是找大致的规律只要粗略的值，算导数才要很准。IPComp（HPDC 2025）让一份文件支持多种精度：先从粗网格插值预测细网格，把误差取整成整数，再把整数按二进制位一层层分开存。读的时候，一个小程序会算出最少要读哪些层，并保证误差不超过你要的上限；想更准，就再补读几层。论文画出了四份数据的文件大小，它都比其他支持多精度的方法小；同样精度下读取量最多减少 83%。误差上限按最坏情况推算，实际会多读一些。",
    "Ordinary error-bounded compression offers one accuracy: whatever was chosen when compressing, the whole file must later be read at that accuracy. Yet finding a rough pattern needs only rough values, while a derivative needs precise ones. IPComp (HPDC 2025) lets one file serve many accuracies. It predicts a fine grid from a coarse one by interpolation, rounds the misses to integers, and stores those integers layer by layer, one binary digit at a time. When reading, a small optimizer works out the fewest layers needed while guaranteeing the error limit you ask for; to get closer, read a few more. On the four data sets whose file sizes are plotted, it beats the other multi-accuracy methods, and it reads up to 83% less for the same accuracy. The limits assume the worst case, so somewhat more is read than strictly necessary.",
  ],
  hook: ["一份文件，按需要的精度读一部分；想更准，再补读几层。", "One file, read only as far as the accuracy you need; read a few more layers to get closer."],
  problem: ["要支持多种精度，以前有两种直接的办法。一种是按不同精度各存一份，占地方，粗的那份也帮不上细的。另一种是先存粗略版，再一次次压缩剩下的误差；要得到准确的值，就得把每一份都解压一遍再相加，而且只能停在事先定好的几档精度上。",
    "There were two direct ways to offer several accuracies. One stores a separate copy for each, which takes space, and the rough copy does nothing for the fine one. The other stores a rough version and then compresses the remaining error again and again; an accurate value then means decompressing every part and adding them up, and you can stop only at the few accuracies fixed in advance."],
  idea: () => [
    `<b>把“精度”藏在整数的二进制位里。</b>${term("quantization", "量化")}以后每个残差是一个整数，高位决定大概，低位只管细节。把所有整数的最高位放在一起，次高位放在一起，每一组叫一个<b>位平面</b>。只读前几个位平面，就得到一个粗略但误差可算的结果，而且只需解压一遍。`,
    `<b>Hide the accuracy in the binary digits of the integers.</b> After ${term("quantization")} each miss is an integer; its high digits give the rough size and its low ones only detail. Put the top digits of all integers together, then the next digits, and so on; each group is a <b>bit plane</b>. Reading just the first few planes gives a rough result whose error can be calculated, in a single pass of decompression.`],
  figure: () => figSvg(560, 206,
    [L("粗网格", "coarse grid"), L("中间", "middle"), L("细网格", "fine grid")].map((n, j) =>
      fig.text(92, 50 + j * 48, n, "fig-small", "end") +
      Array.from({ length: 6 }, (_, i) => fig.box(104 + i * 46, 30 + j * 48, 40, 32, "", i < [6, 4, 2][j] ? "fig-box-accent" : "fig-box-muted")).join("")).join("") +
    fig.text(104, 20, L("高位", "high digits"), "fig-small", "start") + fig.text(374, 20, L("低位", "low digits"), "fig-small", "end") +
    fig.arrow(386, 94, 420, 94) + fig.box(424, 70, 126, 48, L("误差 ≤ 要求", "error ≤ limit"), "fig-box-blue") +
    fig.text(240, 192, L("绿色：这次读取；虚线：以后需要再读", "green: read now; dashed: read later if needed"), "fig-small fig-muted-text"),
    L("每一层网格各读几个位平面", "How many bit planes to read at each grid level")),
  caption: ["示意图。每一行是一层网格，每一格是一个位平面。粗网格的误差会传给后面的层，所以往往读得更全。", "A sketch. Each row is a grid level, each box a bit plane. Errors on the coarse grid pass on to later levels, so it is often read more fully."],
  how: [
    ["从最粗的网格开始，用已知点插值猜出中间的点，一层层加密。", "Start from the coarsest grid and interpolate the points in between, refining level by level."],
    ["把猜错的部分按 2 倍误差上限取整，得到整数。", "Round each miss to a multiple of twice the error limit, giving integers."],
    ["用“负二进制”写这些整数，正负号就不用单独存；再用前两位的异或来预测下一位，让结果更好压。", "Write the integers in “negabinary” (base −2), so no separate sign is needed, and use the XOR of the two previous digits to predict the next, which makes the result easier to compress."],
    ["每层网格的每个位平面单独用 Zstandard 压缩。", "Compress each bit plane of each grid level separately with Zstandard."],
    ["读取时按给定的误差上限或大小，算出每层该读几个位平面。", "When reading, work out how many planes to load at each level for the given error limit or size."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己编的例子。左右两点已知是 10 和 20，中间的真实值是 16.04。压缩时的误差上限 eb = 0.1，一格是 0.2。</p>
        <p>线性插值猜 (10 + 20) / 2 = 15，差 1.04。1.04 ÷ 0.2 = 5.2，取整得 5。</p>
        <p>负二进制的各位依次代表 …, 4, −2, 1，所以 5 = 4 + 1，写成 101。现在从高位开始读：</p>`,
        `<p>This example is our own. The left and right points are known, 10 and 20, and the true middle value is 16.04. The error limit when compressing is eb = 0.1, so one step is 0.2.</p>
        <p>Linear interpolation guesses (10 + 20) / 2 = 15, a miss of 1.04. 1.04 ÷ 0.2 = 5.2, which rounds to 5.</p>
        <p>In negabinary the digits stand for …, 4, −2, 1, so 5 = 4 + 1 is written 101. Now read from the top digit:</p>`) +
        table([L("读了哪些位", "Digits read"), L("得到的整数", "Integer"), L("还原值", "Value"), L("实际误差", "Actual error"), L("事先能保证的上限", "Limit known in advance")], [
          [L("一位不读", "none"), "0", "15.0", "1.04", "5 × 0.2 + 0.1 = 1.1"],
          ["1", "4", "15.8", "0.24", "2 × 0.2 + 0.1 = 0.5"],
          ["1, 0, 1", "5", "16.0", "0.04", "0.1"],
        ], { prose: true }) +
        L(`<p>最后一列的 5 和 2 是这样来的：丢掉最低 3 位，最多差 4 + 1 = 5；丢掉 2 位，最多差 2。用户说“误差 0.5 就够”，读一位便可以停下。</p>`,
          `<p>The 5 and 2 in the last column come from the digits left out: dropping the lowest 3 loses at most 4 + 1 = 5, dropping 2 loses at most 2. If the user says 0.5 is close enough, reading can stop after one digit.</p>`),
    },
    {
      id: "guarantee",
      title: ["误差怎样在各层之间传递", "How error passes between levels"],
      body: () => L(`<p>粗网格少读了几位，插值出来的点也会跟着偏。论文的定理 1 给出总误差的上限：</p>`,
        `<p>If digits are missing on a coarse grid, the points interpolated from it shift too. Theorem 1 of the paper bounds the total error:</p>`) +
        '<div class="math">‖x − x̂‖<sub>∞</sub> ≤ Σ<sub>l=0…L−1</sub> p<sup>l</sup> · ‖δy<sub>l+1</sub>‖<sub>∞</sub> + eb</div>' +
        L(`<ul><li><b>‖·‖<sub>∞</sub></b>：所有点里最大的绝对值。</li><li><b>L</b>：层数；第 1 层最细，编号越大越粗。</li><li><b>δy<sub>l</sub></b>：第 l 层因为没读的位平面而丢掉的量，压缩时就能算好。</li><li><b>p</b>：插值最多把误差放大几倍。线性插值是 ½ + ½ = 1；三次插值的系数是 −1/16、9/16、9/16、−1/16，绝对值相加得 1.25。</li><li><b>eb</b>：压缩时的误差上限，也是全部读完后剩下的误差上限。</li></ul>
        <p>于是问题变成：在总误差不超过要求的前提下，哪些位平面可以不读，使省下的数据最多。这是一个背包问题，论文用动态规划求解，并把误差分成有限的档位；作者估计额外时间约为扫描一遍数据的 3% 以内。也可以反过来，给定读取大小，求误差最小的读法。</p>
        <p>前提有两条：预测用的插值公式固定不变；整数在压缩时是用完整精度的解码值算出来的。定理是最坏情况的上限，实际误差通常更小。</p>`,
        `<ul><li><b>‖·‖<sub>∞</sub></b>: the largest absolute value over all points.</li><li><b>L</b>: the number of levels; level 1 is the finest and higher numbers are coarser.</li><li><b>δy<sub>l</sub></b>: what level l loses through unread bit planes, computed in advance when compressing.</li><li><b>p</b>: the most that interpolation can enlarge an error. For linear interpolation it is ½ + ½ = 1; cubic interpolation has weights −1/16, 9/16, 9/16, −1/16, whose sizes add up to 1.25.</li><li><b>eb</b>: the error limit used when compressing, which is also what remains after reading everything.</li></ul>
        <p>The question becomes: which planes can be skipped to save the most data while the total stays within the request? That is a knapsack problem. The paper solves it by dynamic programming over a limited number of error steps, and estimates the extra time at no more than about 3% of one pass over the data. It also works the other way round: given a size to read, find the smallest error.</p>
        <p>Two things are assumed: the interpolation formula is fixed, and the integers were computed at compression time from fully decoded values. The theorem is a worst-case limit; the actual error is usually smaller.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(`<p>六份 64 位数据，来自湍流、地震波、天气和燃烧。对手都能提供多种精度：SZ3-M（各精度各存一份）、SZ3-R 和 ZFP-R（反复压缩剩余误差）、PMGARD（多重网格）。</p>`,
        `<p>Six 64-bit data sets from turbulence, seismic waves, weather and combustion. The rivals all offer several accuracies: SZ3-M (one copy per accuracy), SZ3-R and ZFP-R (compress the remaining error repeatedly), and PMGARD (multigrid).</p>`) +
        table([L("比较", "Compared"), L("论文报告的结果", "Reported result")], [
          [L("压缩率（误差上限 1e-9 和 1e-6）", "compression ratio (error limits 1e-9 and 1e-6)"), L("在绝大多数数据上高约 20% 到 500%（图中画了四份）；摘要写最多高 487%", "about 20% to 500% higher on the vast majority of data (four data sets are plotted); the abstract says up to 487%")],
          [L("同样误差下的读取量", "data read at the same error"), L("最多少 83%", "up to 83% less")],
          [L("同样读取量下的误差", "error at the same amount read"), L("最多小 99%", "up to 99% smaller")],
          [L("速度", "speed"), L("摘要写最多快 698%；正文写多数情况下最多快约 300%，SZ3-M 除外", "the abstract says up to 698% faster; the text says up to around 300% in most cases, except against SZ3-M")],
        ], { prose: true }) +
        L(`<p>一个直观的例子：同一份湍流密度数据，画旋度（描述旋转的量）的图，读 0.3% 就够；画拉普拉斯（二阶导数）的图，要读 1%。</p>
        <p><b>这些数字没有说明什么。</b>“最多”是挑出来的最大差距，在天气数据 SpeedX 上，几种方法就接近得多。论文说 IPComp 的读取量始终最少，但从图上看，误差要求较宽松时，SZ3-R 在某些精度上读得差不多，甚至略少。画出解压速度的四份数据里，SZ3-M 有三份更快；它的缺点是读过的粗略版不能再利用。论文说自己的压缩率在高精度时还超过只有一种精度的 SZ3，但没有给出图表。测试只用 CPU，没有做硬件专门优化。</p>`,
        `<p>A concrete example: for one turbulence density field, reading 0.3% is enough to draw the curl (which describes rotation), while the Laplacian (a second derivative) needs 1%.</p>
        <p><b>What the numbers do not show.</b> “Up to” marks the largest gap; on the weather data SpeedX the methods are much closer. The paper says IPComp always reads the least, but in its plots SZ3-R reads about the same or slightly less at some of the looser error limits. SZ3-M decompresses faster on three of the four data sets plotted; its drawback is that a rough copy already read cannot be reused. The paper says it also beats single-accuracy SZ3 on compression ratio at high precision, but gives no figure or table for that. Tests ran on CPUs, without hardware-specific tuning.</p>`),
    },
  ],
  tradeoff: ["作者说明，目前没有针对 GPU 等硬件优化。以下是我们的理解：误差上限逐层累加，按最坏情况算，会偏保守；它控制的是每个数据点的误差，不是由数据算出的结果；分层是按精度分的，论文没有提供只读某一块区域的方法。",
    "The authors say it is not yet optimised for hardware such as GPUs. Our own reading: the limit adds up worst cases over the levels, so it is cautious; it controls the error of each data point, not of results computed from them; and the layers are layers of accuracy, with no method given for reading just one region."],
  legacy: () => [`STZ（SC 2025）同时支持渐进读取和只读一块区域；同一组人参与的 OPAL（HPDC 2026）把区域、分辨率和精度放进一个系统。如果关心的是计算结果的误差，见<a class="text-link" href="#method/qoi-retrieval">按结果误差读取</a>和其中提到的 QProR。`,
    `STZ (SC 2025) supports both progressive reading and reading a single region; OPAL (HPDC 2026), which shares authors with IPComp, brings regions, resolutions and accuracies into one system. If what matters is the error of a computed result, see <a class="text-link" href="#method/qoi-retrieval">reading by result error</a> and QProR, mentioned there.`],
  modules: ["nearlossless", "prediction", "quantization"],
});

defineEntry("hsz-2026", {
  short: ["HSZ 分阶段计算", "HSZ"],
  parentNotes: {
    szops: ["SZOps 已经能在还原到整数时求均值和方差，但只用了解压过程中的这一个阶段。HSZ 把解压分成四个阶段，每个阶段都设计算法，并增加了导数、散度和旋度；SZOps 是它求均值和标准差时的比较对象之一。",
      "SZOps could already take means and variances on the integers, but used only that one stage of decompression. HSZ splits decompression into four stages, designs algorithms for each, and adds derivatives, divergence and curl. SZOps is one of its baselines for the mean and standard deviation."],
    hzccl: ["HSZ 的一半建立在 SZp 上，引用的出处就是 hZCCL 那篇论文：取整、存相邻差、按块用定长码写出。HSZp 让差值跨过块边界，不再为每块单独存首值。",
      "Half of HSZ is built on SZp, for which it cites the hZCCL paper: round, store neighbour differences, and write blocks at a fixed length. HSZp lets the differences run across block borders instead of storing a first value for every block."],
    "sz3-2021": ["论文说明，它的压缩流程沿用 SZ3 论文中“预测、量化、编码”的通用框架。", "The paper states that its compression follows the general predict, quantize and encode pipeline described in the SZ3 paper."],
  },
  tldr: [
    "分析压缩过的科学数据，通常要先完整解压。可是求平均、求导数这类计算很简单，解压反而更费时间。HSZ（作者注明被 ICDE 2026 接收）把解压拆成四个阶段：每块的概要、差值、整数、最后才是小数。每种计算停在够用的阶段，直接在中间结果上算。例如 HSZx 版本为每块存了均值，求总平均只看概要就行，多出的误差不超过压缩的误差上限。论文报告，求均值最多比 SZOps 快 7315 倍；求导数最多快 1.89 倍，散度最多快 2.68 倍。所以巨大的加速只属于均值这种特例，而且越早停下并不总是越快。",
    "Analysing compressed scientific data normally starts with full decompression. But computations such as an average or a derivative are so simple that decompressing takes longer than computing. HSZ (listed by its authors as accepted at ICDE 2026) splits decompression into four stages: a summary of each block, differences, integers, and only then decimals. Each computation stops at a stage that suffices and works on what is there. For example, the HSZx variants store each block's mean, so the overall average needs only the summaries, with an added error no larger than the compression error limit. The paper reports means up to 7315 times faster than SZOps, derivatives up to 1.89 times faster and divergence up to 2.68 times. The huge gain is thus special to the mean, and stopping earlier is not always faster.",
  ],
  hook: ["解压分四步，算什么就停在够用的那一步。", "Decompress in four stages and stop at the one that is enough for the computation."],
  problem: ["误差有界压缩省了存储，却让每次分析都多等一段解压时间。SZOps 开了头，能在整数上求均值和方差，但它只针对一种压缩器、只用一个中间阶段，也不能算导数这类要用到邻居的量。",
    "Error-bounded compression saves storage but adds a wait for decompression to every analysis. SZOps made a start by taking means and variances on integers, but for one compressor and one intermediate stage only, and it could not compute quantities that involve neighbours, such as derivatives."],
  idea: () => [
    `<b>解压的每个中间结果，本身就能拿来算。</b>${term("quantization", "量化")}后的整数乘 2ε 就是还原值，所以在整数上求和、相减，最后只乘一次即可。再往前一步，HSZx 存的是“整数减去块均值”，同一块里两数相减时，块均值正好抵消，连整数都不必还原。`,
    `<b>Every intermediate result of decompression can be computed on.</b> A ${term("quantization", "quantized")} integer times 2ε is the decoded value, so sums and differences can be taken on integers and scaled once at the end. One step earlier, HSZx stores “integer minus block mean”; subtract two of those within a block and the mean cancels, so not even the integers are needed.`],
  figure: () => {
    const b = [["① " + L("块概要", "summaries"), L("均值", "mean")], ["② " + L("差值", "differences"), L("标准差、导数", "std, derivative")], ["③ " + L("整数", "integers"), L("导数、旋度", "derivative, curl")], ["④ " + L("小数", "decimals"), L("任何计算", "anything")]];
    return figSvg(560, 170,
      fig.text(280, 22, L("解压得越来越完整 →", "more and more decompressed →"), "fig-small fig-muted-text") +
      b.map(([a, c], i) => fig.box(12 + i * 138, 36, 112, 42, a, i === 3 ? "fig-box-muted" : "fig-box-blue") + (i < 3 ? fig.arrow(126 + i * 138, 57, 146 + i * 138, 57) : "") +
        fig.arrow(68 + i * 138, 80, 68 + i * 138, 106) + fig.box(12 + i * 138, 110, 112, 38, c, i === 3 ? "" : "fig-box-accent")).join(""),
      L("HSZ 的四个解压阶段", "The four decompression stages of HSZ"));
  },
  caption: ["每个阶段适合的计算举例。①只在存有块均值的 HSZx 系列中能用来求均值。", "Examples of what suits each stage. Taking the mean at ① works only in the HSZx variants, which store block means."],
  how: [
    ["压缩：每个数除以 2ε 取整，分块；HSZx 先存每块的均值作为概要，再存整数与预测的差。", "Compress: divide each number by 2ε and round; split into blocks; HSZx first stores each block's mean as a summary; then store each integer minus its prediction."],
    ["预测有两种：HSZp 用前一个数，HSZx 用整块的均值；两者都有按二维、三维分块的版本（-nd），其中 HSZp-nd 用几个方向上的邻点来预测。", "There are two predictions: HSZp uses the previous number, HSZx the block's mean. Both also come with 2D and 3D blocks (-nd), where HSZp-nd predicts from neighbours in several directions."],
    ["选定计算和阶段，按块解压到那个阶段。", "Choose the computation and a stage, and decompress block by block to that stage."],
    ["在中间结果上计算；要用到邻居时，同时保留前后各一块，跨块边界处补上均值之差。", "Compute on the intermediate values. When neighbours are needed, keep the blocks before and after as well, and correct for the difference in block means at borders."],
    ["最后把结果乘以相应的系数，变回真实单位。", "Scale the result once at the end to return to real units."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(`<p>这是我们自己编的例子，按 HSZx 的做法。ε = 0.5，所以 2ε = 1，取整后的整数就等于还原值。八个数分成两块：</p>`,
        `<p>This example is our own and follows HSZx. With ε = 0.5, 2ε = 1, so the rounded integers equal the decoded values. Eight numbers form two blocks:</p>`) +
        table(["", L("第一块", "Block 1"), L("第二块", "Block 2")], [
          [L("原值", "original"), "4.2, 5.1, 5.9, 5.0", "9.8, 11.2, 10.1, 12.1"],
          [L("③ 整数", "③ integers"), "4, 5, 6, 5", "10, 11, 10, 12"],
          [L("① 块均值（取整）", "① block mean (rounded)"), "5", "10.75 → 11"],
          [L("② 差值", "② differences"), "−1, 0, 1, 0", "−1, 0, −1, 1"],
        ]) +
        L(`<p><b>只看概要求均值：</b>(5 × 4 + 11 × 4) / 8 = 8.0。八个数一个都没有解码。在整数上求，得 63 / 8 = 7.875；两者差 0.125，来自第二块的均值取整，小于 ε = 0.5。原始数据的均值是 7.925。</p>
        <p><b>在差值上求导数：</b>第一块第二个数的导数是（右 − 左）/ 2。用整数算，(6 − 4) / 2 = 1；用差值算，(1 − (−1)) / 2 = 1。结果一样，因为两边都减了同一个 5。</p>`,
        `<p><b>The mean from summaries alone:</b> (5 × 4 + 11 × 4) / 8 = 8.0, without decoding any of the eight numbers. On the integers it is 63 / 8 = 7.875. The gap of 0.125 comes from rounding the second block's mean and is below ε = 0.5. The mean of the original data is 7.925.</p>
        <p><b>A derivative from differences:</b> at the second number of block 1 it is (right − left) / 2. On the integers, (6 − 4) / 2 = 1; on the differences, (1 − (−1)) / 2 = 1. They agree because the same 5 was subtracted from both.</p>`),
    },
    {
      id: "guarantee",
      title: ["算出来的结果差多少", "How far off the results are"],
      body: () => L(`<p>论文比较的是“提前停下算”和“完整解压后再算”的差别：</p>`, `<p>The paper compares computing at an early stage with computing after full decompression:</p>`) +
        table([L("计算", "Computation"), L("停在哪里", "Stage"), L("多出来的差别", "Extra difference")], [
          [L("均值", "mean"), "①", L("不超过 ε", "at most ε")],
          [L("均值", "mean"), L("② 或 ③", "② or ③"), L("只有浮点舍入", "floating-point rounding only")],
          [L("标准差（HSZx 系列）", "standard deviation (HSZx variants)"), "②", L("约不超过 ε（数据点很多时）", "about ε at most, for many points")],
          [L("导数、拉普拉斯、散度、旋度", "derivative, Laplacian, divergence, curl"), L("② 或 ③", "② or ③"), L("只有浮点舍入", "floating-point rounding only")],
        ], { prose: true }) +
        L(`<p>均值一行的道理：每块的均值取整最多差半格，乘 2ε 就是 ε，按块大小加权平均后也不会超过 ε。</p>
        <p>注意，这里的基准是解压后的数据，不是原始数据。压缩本身已经让每个点差了至多 ε，所以由概要求出的均值，离原始数据的均值最多 2ε（这一步是我们推的）。导数也一样：它与解压后再算的结果相同，但继承了压缩带来的误差。</p>`,
        `<p>The reason for the first row: rounding a block's mean is off by at most half a step, which is ε after multiplying by 2ε, and a weighted average over blocks cannot exceed that.</p>
        <p>Note that the reference is the decompressed data, not the original. Compression has already moved each point by up to ε, so a mean taken from summaries is within 2ε of the original data's mean (this last step is our own derivation). Derivatives are similar: they match what full decompression would give, but inherit the error of compression.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L(`<p>五份 32 位模拟数据（海洋、流体、飓风、宇宙学、湍流），最大的一份约 192 GB，只用一个 CPU 核心。下面都是相对误差上限为 0.1（数值范围的 10%，很宽松）时的最大值：</p>`,
        `<p>Five 32-bit simulation data sets (ocean, hydrodynamics, hurricane, cosmology, turbulence), the largest about 192 GB, on a single CPU core. These are maxima at a relative error limit of 0.1, that is 10% of the value range, which is loose:</p>`) +
        table([L("计算", "Computation"), L("最大加速", "Largest speedup"), L("和谁比", "Compared with")], [
          [L("均值，停在 ①", "mean, at ①"), "7315×", "SZOps"],
          [L("标准差，停在 ②", "standard deviation, at ②"), "7.99×", L("已有方法中最快的", "the best existing method")],
          [L("导数，停在 ③", "derivative, at ③"), "1.89×", L("SZp，完整解压（192 GB 湍流数据）", "SZp with full decompression (the 192 GB turbulence data)")],
          [L("散度，停在 ②", "divergence, at ②"), "2.68×", L("自己的压缩器完整解压", "its own compressor with full decompression")],
        ], { prose: true }) +
        L(`<p><b>越早停不一定越快。</b>在宇宙学数据上求三维导数（HSZp-nd，相对误差上限 0.001），论文列出了用时：完整解压再算共 5.67 秒，停在整数共 3.84 秒，停在差值共 4.47 秒。停在差值，解压省了时间，但计算时要不断累加找回邻居，反而更慢。</p>
        <p><b>这些数字没有说明什么。</b>7315 倍是因为均值早已算好并存进文件，不能推广到别的计算。另外三份数据上，同样的比较是 263、1676 和 3079 倍。误差上限收紧后，数据更难压，多数方法的速度都会下降。论文只测了这六种计算。</p>`,
        `<p><b>Earlier is not always faster.</b> For 3D derivatives on the cosmology data (HSZp-nd, relative error limit 0.001) the paper lists the times: 5.67 s with full decompression, 3.84 s stopping at integers, 4.47 s stopping at differences. Stopping at differences saves decompression time, but the computation must keep running sums to recover neighbours, and ends up slower.</p>
        <p><b>What the numbers do not show.</b> The 7315 arises because the block means were computed beforehand and stored; it does not carry over to other computations. On the other three data sets the same comparison gives 263, 1676 and 3079. With tighter error limits the data compress less and most methods slow down. Only these six computations were tested.</p>`),
    },
  ],
  tradeoff: ["作者指出：每种计算都要针对压缩器单独推导算法；用哪个阶段目前靠人选，自动选择留给以后；一维版本丢了二维、三维的排列，不能在差值上求导。我们的理解：为了能这样计算，编码用的是简单的定长码，压缩率通常不如 SZ3 一类带熵编码的压缩器。",
    "The authors note that each computation needs its own derivation for each compressor, that the stage is still chosen by hand, with automatic choice left for later, and that the 1D versions lose the 2D or 3D layout and cannot differentiate on differences. Our own reading: to make this possible the coding is a simple fixed-length one, so files are generally larger than with compressors that add entropy coding, such as SZ3."],
  legacy: () => [`论文 2026 年 3 月公开，代码已放在 GitHub。作者计划加入更多压缩器和计算，并支持多核和 GPU。同一方向上，2025 年的 oHC 走另一条路：另存一份极小的版本专供计算，完整数据分开保存。`,
    `The paper appeared in March 2026 with code on GitHub. The authors plan to add more compressors and computations, and to support multi-core CPUs and GPUs. In the same area, oHC (2025) takes another route: it keeps a separate, extremely small version just for computing, apart from the full data.`],
  modules: ["quantization", "nearlossless", "prediction"],
});
