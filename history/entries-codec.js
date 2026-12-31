"use strict";

/*
 * Learned codecs that decode fast and step by step: checkerboard context, DPICT, FMT, PerLIC.
 * Facts checked in December 2026 against the full papers. FMT and PerLIC are preprints.
 */

defineEntry("checkerboard-2021", {
  short: ["棋盘格上下文", "Checkerboard context"],
  tldr: [
    "学习型图像编码器解码时，常要根据已经解出的邻居来猜下一个数。猜得准，文件就小；但每个位置都得等前一个，显卡的并行能力用不上。He 等人在 2021 年把位置像棋盘那样分成两半：先一次解出其中一半，再用它们当邻居，一次解出另一半。这样不管图多大，都只要两遍。论文在一块 TITAN Xp 显卡上测 Kodak 照片，把 Minnen 2018 模型的解码从约 1324 毫秒降到约 30 毫秒。代价是先解的那一半没有邻居可看，同样画质下文件会稍大一点。",
    "To decode, a learned image codec often guesses the next number from neighbors it has already decoded. Good guesses make small files, but every position must wait for the one before it, so a graphics card's parallel power goes unused. In 2021 He and colleagues split the positions like the squares of a checkerboard: decode one half all at once, then use it as the neighbors for decoding the other half all at once. However large the image, two passes are enough. On Kodak photos and one TITAN Xp card, the paper cuts decoding of the Minnen 2018 model from about 1324 ms to about 30 ms. The price is that the first half has no neighbors to look at, so files are slightly larger at the same quality.",
  ],
  hook: ["把位置分成黑白两半，解码从逐个排队变成只走两遍。", "Split the positions into two halves like a checkerboard, and decoding takes two passes instead of one position at a time."],
  problem: () => [
    `学习型编码器先把图像变成一组数，叫作 ${term("latent", "latent")}，再逐个编码。<a class="text-link" href="#method/minnen-2018">Minnen 2018</a> 用${term("context-model", "上下文模型")}看左边和上边已解码的邻居，猜得更准。但解码必须按固定顺序一个位置一个位置地走。论文测到，这一步占去解码时间的 95% 以上，所以有些面向实用的编码器干脆不用它。`,
    `A learned codec turns the image into a set of numbers, the ${term("latent", "latents")}, and codes them. <a class="text-link" href="#method/minnen-2018">Minnen 2018</a> adds a ${term("context-model", "context model")} that looks at decoded neighbors to the left and above, which sharpens the guess. But decoding must then visit the positions one by one in a fixed order. The paper measures this step at 95% or more of the decoding time, and some codecs meant for practical use simply left it out.`,
  ],
  idea: ["作者先做了一个试验：哪些邻居最有用？结果是<b>紧挨着的</b>最有用，距离超过两格的几乎没有帮助。在这个只用来比较的试验里，看上、下、左、右四个近邻，比看左上方的十二个邻居还省比特。于是把位置分成两半，让每个后解的位置，四个近邻都属于先解的那一半。",
    "The authors first tested which neighbors help most. The answer: <b>the closest ones</b>; those more than two steps away barely matter. In this test, which only compares patterns and is not a working codec, the four direct neighbors (up, down, left, right) save more bits than twelve neighbors to the upper left. So split the positions into two halves such that every position in the second half has its four direct neighbors in the first."],
  figure: () => {
    const s = 32, grid = (ox, oy, cell) => [0, 1, 2, 3].map(j => [0, 1, 2, 3].map(i => cell(ox + i * s, oy + j * s, i, j)).join("")).join("");
    return figSvg(560, 214,
      fig.text(94, 22, L("以前：16 步", "Before: 16 steps"), "fig-strong") +
      grid(30, 36, (x, y, i, j) => fig.box(x, y, s, s, String(j * 4 + i + 1), "fig-box-warn")) +
      fig.text(94, 188, L("一个等一个", "each waits its turn"), "fig-small") +
      fig.text(284, 22, L("第一遍：8 个", "Pass 1: 8 at once"), "fig-strong") +
      grid(220, 36, (x, y, i, j) => (i + j) % 2 === 0 ? fig.box(x, y, s, s, "1", "fig-box-blue") : fig.box(x, y, s, s, "", "fig-box-muted")) +
      fig.text(284, 188, L("只看全图摘要", "summary only"), "fig-small") +
      fig.arrow(356, 100, 402, 100) +
      fig.text(474, 22, L("第二遍：另外 8 个", "Pass 2: the other 8"), "fig-strong") +
      grid(410, 36, (x, y, i, j) => (i + j) % 2 === 0 ? fig.box(x, y, s, s, "1", "fig-box-blue") : fig.box(x, y, s, s, "2", "fig-box-accent")) +
      fig.text(474, 188, L("摘要 + 近邻", "summary + neighbors"), "fig-small"),
      L("逐个解码与棋盘格两遍解码的对比", "One-by-one decoding against two checkerboard passes"));
  },
  caption: ["格子里的数字是解码的先后。右图里，绿色格子的上下左右都是已经解出的蓝色格子。", "The number in each cell is when it is decoded. On the right, the cells above, below, left and right of a green cell are all blue cells that are already decoded."],
  how: [
    () => [`先解出${term("hyperprior", "超先验")}：一小段随文件发送的全图摘要。`, `Decode the ${term("hyperprior")} first: a short summary of the whole image sent with the file.`],
    ["第一遍：只凭摘要估计“锚点”（棋盘的一半）的概率，一次全部解出。", "Pass 1: estimate the probabilities of the anchors (one half of the board) from the summary alone and decode them all at once."],
    ["第二遍：用棋盘形的卷积收集锚点信息，加上摘要，一次解出另一半。", "Pass 2: gather the anchors with a checkerboard-shaped convolution, add the summary, and decode the other half at once."],
    ["两半合起来，交给解码网络还原图像。", "Put the halves together and let the decoder network restore the image."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己举的例子。假设 latent 每个通道是 4×4，共 16 个位置。</p><ul><li><b>逐个解码</b>：16 个位置，16 步。</li><li><b>棋盘格</b>：行号加列号为偶数的 8 个位置先解，其余 8 个后解，共 2 步。</li></ul><p>看第 1 行第 2 列（从 0 数起）。1 + 2 = 3，是奇数，属于第二遍。它的上、下、左、右是 (0,2)、(2,2)、(1,1)、(1,3)，行列之和分别是 2、4、2、4，全是偶数，都已在第一遍解出。</p><p>换成真实尺寸：一张 768×512 的 Kodak 照片，latent 是 48×32，也就是 1536 个位置。逐个解码要 1536 步，棋盘格还是 2 步。</p>`,
        `<p>This example is our own. Suppose each latent channel is 4×4, so 16 positions.</p><ul><li><b>One by one</b>: 16 positions, 16 steps.</li><li><b>Checkerboard</b>: the 8 positions whose row plus column is even go first, the other 8 second. 2 steps.</li></ul><p>Take row 1, column 2 (counting from 0). 1 + 2 = 3 is odd, so it belongs to pass 2. Its neighbors above, below, left and right are (0,2), (2,2), (1,1) and (1,3). Their sums are 2, 4, 2 and 4, all even, so all four were decoded in pass 1.</p><p>At real size: a 768×512 Kodak photo has 48×32 latents, or 1536 positions. One by one that is 1536 steps; the checkerboard still needs 2.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<p>作者没有设计新的编码器，而是在两个已有模型（Minnen 2018 和 Cheng 2020）里只换掉上下文模型。以 Minnen 2018 为例：</p><ul><li><b>编码网络 g<sub>a</sub></b>：4 层步长为 2 的 5×5 卷积，长宽各缩小到 1/16，得到 latent y，取整后记作 ŷ。解码网络 g<sub>s</sub> 是它的镜像。</li><li><b>超先验 h<sub>a</sub>、h<sub>s</sub></b>：把 y 再压成更小的摘要 ẑ，先发送。</li><li><b>上下文模型 g<sub>cm</sub></b>：一个 5×5 卷积，权重乘上棋盘形的 0/1 掩码 M，只看锚点。</li><li><b>参数网络 g<sub>ep</sub></b>：几层 1×1 卷积，把两种信息合成每个 latent 的均值 μ 和宽度 σ。</li></ul>`,
        `<p>The authors did not design a new codec. They took two existing models (Minnen 2018 and Cheng 2020) and replaced only the context model. For Minnen 2018:</p><ul><li><b>Encoder network g<sub>a</sub></b>: four 5×5 convolutions with stride 2, so width and height shrink to 1/16. The result is the latents y, written ŷ after rounding. The decoder network g<sub>s</sub> mirrors it.</li><li><b>Hyperprior h<sub>a</sub>, h<sub>s</sub></b>: compress y into a smaller summary ẑ, which is sent first.</li><li><b>Context model g<sub>cm</sub></b>: one 5×5 convolution whose weights are multiplied by a checkerboard mask M of 0s and 1s, so it sees only anchors.</li><li><b>Parameter network g<sub>ep</sub></b>: a few 1×1 convolutions that merge both kinds of information into a mean μ and a width σ for each latent.</li></ul>`) +
        '<div class="math"><span class="lbl">' + L("第 i 个 latent 的概率参数", "Probability parameters of latent i") + "</span>" +
        L("锚点：", "anchor: ") + "(μ<sub>i</sub>, σ<sub>i</sub>) = g<sub>ep</sub>(h<sub>s</sub>(ẑ), 0)<br>" +
        L("其余：", "others: ") + "(μ<sub>i</sub>, σ<sub>i</sub>) = g<sub>ep</sub>(h<sub>s</sub>(ẑ), g<sub>cm</sub>(ŷ<sub>anchor</sub>))</div>" +
        L(`<p>训练目标是常见的${term("rate-distortion", "率失真")}折中：</p>`, `<p>Training uses the usual ${term("rate-distortion")} trade-off:</p>`) +
        '<div class="math"><span class="lbl">Loss</span>R + λ · D = E[ −log<sub>2</sub> p(ŷ|ẑ) − log<sub>2</sub> p(ẑ) ] + λ · E[ d(x, x̂) ]</div>' +
        L(`<ul><li><b>R</b>：ŷ 和 ẑ 估计要花的比特。</li><li><b>D</b>：原图 x 与还原图 x̂ 的差距 d，用${term("mse", "均方误差")}或 MS-SSIM（一种更接近观感的相似度）。</li><li><b>λ</b>：越大越重视画质，文件也越大。</li></ul><p>编码时所有 latent 都已知道，所以概率参数一遍就能算完；只有解码需要两遍。</p>`,
          `<ul><li><b>R</b>: the estimated bits for ŷ and ẑ.</li><li><b>D</b>: the difference d between the original x and the restored x̂, either ${term("mse", "mean squared error")} or MS-SSIM (a similarity measure closer to what people see).</li><li><b>λ</b>: a larger value favors quality and gives larger files.</li></ul><p>The encoder already knows every latent, so it computes all probability parameters in one pass. Only decoding needs two.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L("<p>每张图的平均解码时间，单位毫秒，PyTorch 实现，NVIDIA TITAN Xp 显卡（论文表 2）：</p>", "<p>Average decoding time per image in milliseconds, PyTorch code on an NVIDIA TITAN Xp (Table 2):</p>") +
        table([L("模型", "Model"), "Kodak (768×512)", "Tecnick (1200×1200)"], [
          [L("Ballé 2018，只有超先验", "Ballé 2018, hyperprior only"), "26.34", "83.28"],
          [L("Minnen 2018，逐个解码", "Minnen 2018, one by one"), "1323.66", "4977.98"],
          [L("Minnen 2018，棋盘格", "Minnen 2018, checkerboard"), "29.66", "95.46"],
          [L("Cheng 2020，逐个解码", "Cheng 2020, one by one"), "1395.35", "5296.16"],
          [L("Cheng 2020，棋盘格", "Cheng 2020, checkerboard"), "75.23", "259.37"],
        ], { prose: true }) +
        L(`<p>换算下来，Minnen 2018 快了约 45 倍（Kodak）和 52 倍（Tecnick），Cheng 2020 快了约 19 倍和 20 倍。摘要里的“40 倍以上”说的是前者。</p><p>画质方面，论文说棋盘格在 Kodak 上只让率失真表现略微变差；在 Tecnick 的较高码率下，棋盘格版 Minnen 2018 反而略好于逐个解码。与只有超先验的 Ballé 2018 相比，两个棋盘格模型在 Kodak 上同等画质少用 17.0% 和 27.4% 的比特（BD-rate，整条曲线上的平均差）。</p><p><b>这些数字没有说明的事：</b>论文用曲线展示棋盘格与逐个解码的差距，没有给出平均百分比。时间表只列出三段网络计算，并行版三段相加正好等于总时间，所以我们理解它不含熵解码本身。</p>`,
          `<p>That makes Minnen 2018 about 45 times faster on Kodak and 52 times on Tecnick, and Cheng 2020 about 19 and 20 times. The abstract's “more than 40 times” refers to the first model.</p><p>On quality, the paper says the checkerboard only slightly reduces rate-distortion performance on Kodak; on Tecnick at higher rates, Minnen 2018 with the checkerboard is even slightly better than one by one. Against the hyperprior-only Ballé 2018, the two checkerboard models use 17.0% and 27.4% fewer bits at equal quality on Kodak (BD-rate, an average over the whole curve).</p><p><b>What the numbers do not show:</b> the gap between checkerboard and one-by-one decoding is shown as curves, without an average percentage. The timing table lists three network stages, and for the parallel version they add up exactly to the total, so we read it as leaving out the entropy decoding itself.</p>`),
    },
  ],
  tradeoff: ["作者说明的代价：先解的一半没有邻居可参考，率失真表现略降。作者也指出，把它和按通道分组的方法结合会更好，但没有在这篇论文里做。我们的理解：加速要靠能并行的硬件；论文在处理器（CPU）上也测到加速，约 10 倍和 13 倍，比显卡上小。",
    "Stated by the authors: the first half has no neighbors to use, so rate-distortion performance drops slightly. They also note that combining this with channel-by-channel grouping looks promising, but leave it out of this paper. Our reading: the speed-up depends on parallel hardware. On a CPU the paper also measures gains, about 10 and 13 times, smaller than on the graphics card."],
  legacy: () => [
    `同一位第一作者在 2022 年的 <a class="text-link" href="#method/elic-2022">ELIC</a> 里把棋盘格和不等宽的通道分组合在一起。2023 年的多阶段上下文模型把两遍增加到几遍，报告的压缩效果追上逐个解码。无损编码器 <a class="text-link" href="#method/fmt-2026">FMT</a> 的神经网络模式也把每层的中心点分成两个棋盘半边。`,
    `In 2022 the same first author combined the checkerboard with channel groups of unequal width in <a class="text-link" href="#method/elic-2022">ELIC</a>. Multistage context models (2023) go from two passes to several and report matching one-by-one decoding in compression. The neural modes of the lossless codec <a class="text-link" href="#method/fmt-2026">FMT</a> also split the center pixels of each level into two checkerboard halves.`,
  ],
  modules: ["learned", "context"],
  parentNotes: {
    "minnen-2018": ["沿用 Minnen 2018 的编码网络、超先验和参数网络，只把逐个位置的上下文模型换成棋盘格形状。它也是论文主要对比所用的两个模型之一。",
      "Keeps Minnen 2018's encoder, hyperprior and parameter network, and swaps only the one-position-at-a-time context model for a checkerboard-shaped one. It is also one of the two models used for the main comparison."],
  },
});

defineEntry("dpict-2021", {
  short: ["DPICT 逐层解码", "DPICT trit-planes"],
  tldr: [
    "网速慢时，我们希望先看到一张模糊的图，再逐渐变清楚，而且只用同一个文件。多数学习型编码器做不到：换一种画质就要另存一份。DPICT 把编码器产生的每个数写成三进制，先发所有数的最高位，再发次高位。同一层里，对画质帮助最大的先发。这样文件几乎可以在任意处截断，照样能还原。论文在 Kodak 上把同一个文件还原成 164 种码率；在 0.75 比特每像素时，PSNR 比 JPEG 2000 高约 1.7 dB。局限是网络按收齐全部数据来训练，收得少时要靠额外的网络修补。",
    "On a slow connection we would like a rough picture first that then gets sharper, all from a single file. Most learned codecs cannot do this: every quality level needs its own file. DPICT writes each number the encoder produces in base three, sends the top digit of every number first, then the next digit. Within one layer, the digits that help quality most go first. The file can then be cut almost anywhere and still be decoded. On Kodak the paper decodes one file at 164 different rates, and at 0.75 bits per pixel its PSNR is about 1.7 dB above JPEG 2000. The limit: the network is trained as if all the data had arrived, so at low rates an extra network has to repair the picture.",
  ],
  hook: ["把每个数写成三进制，从最高位开始发；文件在哪里截断，都能得到一张图。", "Write every number in base three and send the top digits first; cut the file anywhere and you still get a picture."],
  problem: () => [
    `以前也有能逐步变清楚的学习型编码器，多数基于循环网络：每一轮编码上一轮剩下的误差。它们只能停在固定的几档，例如 16 档，PSNR 还不如 JPEG 2000。而效果好的编码器（例如<a class="text-link" href="#method/hyperprior">超先验</a>这一类）每种码率要单独训练、单独存文件。`,
    `Learned codecs that sharpen step by step already existed. Most used recurrent networks, where each round codes the error left by the round before. They could stop only at a few fixed points, such as 16, and their PSNR was below JPEG 2000. The stronger codecs, such as those built on the <a class="text-link" href="#method/hyperprior">hyperprior</a>, needed separate training and a separate file for each rate.`,
  ],
  idea: ["把数按<b>位</b>拆开，重要的位先发。为什么用三进制，不用二进制？因为最常见的值是 0。三进制的第一位把数轴分成左、中、右三段，0 正好在中段的中央，只收到一位也能还原成 0。二进制只分两段，0 会落在分界处，没收齐之前总有偏差。",
    "Split numbers into <b>digits</b> and send the important digits first. Why base three and not base two? Because the most common value is 0. The first base-three digit cuts the number line into left, middle and right, and 0 sits at the center of the middle part, so one digit is enough to restore it as 0. Base two makes only two parts, 0 falls near the cut, and the estimate stays off until every digit has arrived."],
  figure: () => {
    const x = v => 292 + v * 17, row = (y, a, b, cuts, label, trit) =>
      fig.text(12, y + 5, label, "fig-small", "start") + fig.line(x(-13.5), y, x(13.5), y) +
      '<rect class="fig-box fig-box-accent" x="' + x(a) + '" y="' + (y - 9) + '" width="' + (x(b) - x(a)) + '" height="18" rx="2"/>' +
      cuts.map(c => fig.line(x(c), y - 13, x(c), y + 13)).join("") + fig.text(546, y + 5, trit, "fig-strong", "end");
    return figSvg(560, 196,
      row(36, -4.5, 4.5, [-13.5, -4.5, 4.5, 13.5], L("第 1 位", "digit 1"), "1") +
      row(86, 1.5, 4.5, [-4.5, -1.5, 1.5, 4.5], L("第 2 位", "digit 2"), "2") +
      row(136, 3.5, 4.5, [1.5, 2.5, 3.5, 4.5], L("第 3 位", "digit 3"), "2") +
      [-13, 0, 4, 13].map(v => fig.text(x(v), 176, String(v), "fig-small")).join(""),
      L("三位三进制数字把数值 4 的范围逐步缩小", "Three base-three digits narrow down the value 4"));
  },
  caption: ["编码数值 4。每收到一位，绿色范围缩小到原来的三分之一左右，最后只剩 4。右边是每一位的数字。", "Coding the value 4. Each digit shrinks the green range to about a third, until only 4 is left. The digits are on the right."],
  how: [
    () => [`网络把图像变成 ${term("latent", "latent")}，减去预测的均值后取整。`, `A network turns the image into ${term("latent", "latents")}, subtracts the predicted mean and rounds.`],
    ["每个整数写成 L 位三进制。所有数的同一位合起来，叫一个“三进制位平面”。", "Write each integer with L base-three digits. The same digit of all numbers together is called a trit-plane."],
    ["从最高位平面开始发。同一平面里，按“每个比特能减少多少误差”从大到小排序。", "Send the top plane first. Inside a plane, sort the digits by how much error each bit is expected to remove, largest first."],
    ["没收到的位不知道是多少，解码端就取剩余范围内的期望值（按预测的概率加权平均），再运行解码网络。", "For digits that have not arrived, the decoder takes the expected value within the remaining range (an average weighted by the predicted probabilities), then runs the decoder network."],
    ["收到的平面较少时，用一个小网络去掉杂点。", "When few planes have arrived, a smaller network cleans up the artifacts."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p>这是我们自己算的例子，步骤和论文相同。用 L = 3 位，能表示 −13 到 13。要编码的数是 4，解码端知道它服从以 0 为中心、宽度 σ = 3 的高斯分布。</p>`,
        `<p>These numbers are our own; the steps follow the paper. With L = 3 digits we can write −13 to 13. The number to code is 4, and the decoder knows it follows a Gaussian centered at 0 with width σ = 3.</p>`) +
        table([L("位", "Digit"), L("范围", "Range"), L("这一位的概率", "Probability of this digit"), L("花的比特", "Bits"), L("此时的估计值", "Estimate so far")], [
          [L("第 1 位 = 1", "1st = 1"), "−4.5 … 4.5", "0.866", "0.21", "0.00"],
          [L("第 2 位 = 2", "2nd = 2"), "1.5 … 4.5", "0.279", "1.84", "2.76"],
          [L("第 3 位 = 2", "3rd = 2"), "3.5 … 4.5", "0.227", "2.14", L("4（取整后的值）", "4 (the rounded value)")],
        ], { prose: true }) +
        L(`<p>三位一共 0.21 + 1.84 + 2.14 = 4.19 比特。直接编码 4 也是 4.19 比特。分成三次发，理论上不多花比特。估计值从 0 变成 2.76，再变成 4，越来越准。</p><p>验算三进制：4 + 13 = 17 = 1×9 + 2×3 + 2，所以三位是 1、2、2。</p>`,
          `<p>The three digits cost 0.21 + 1.84 + 2.14 = 4.19 bits. Coding 4 in one go also costs 4.19 bits, so in theory sending it in three parts costs nothing extra. The estimate moves from 0 to 2.76 to 4.</p><p>To check the digits: 4 + 13 = 17 = 1×9 + 2×3 + 2, which gives 1, 2, 2.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<ul><li><b>主网络</b>：沿用 Cheng 2020 的编码、解码网络（论文说有 68 层），配上${term("hyperprior", "超先验")}。超先验给出每个 latent 的均值和宽度。</li><li><b>去掉的部分</b>：看邻居的${term("context-model", "上下文模型")}。它要求邻居已经完整解出，而这里每个数都是一点点到的。分布也从混合高斯简化成单个高斯。</li><li><b>修补网络 g<sub>p</sub></b>：35 层，共两个，用于不同的码率范围；收到 L − 1.8 个以上的平面时不再使用。</li></ul><p>主网络的训练目标：</p>`,
        `<ul><li><b>Main network</b>: the encoder and decoder follow Cheng 2020 (the paper counts 68 layers) with a ${term("hyperprior")} that gives a mean and a width for each latent.</li><li><b>What was removed</b>: the ${term("context-model", "context model")} that looks at neighbors. It needs neighbors that are fully decoded, and here every number arrives bit by bit. The distribution is also simplified from a mixture of Gaussians to a single one.</li><li><b>Repair network g<sub>p</sub></b>: 35 layers; two are trained, for different rate ranges. It is not used once more than L − 1.8 planes have arrived.</li></ul><p>Training objective of the main network:</p>`) +
        '<div class="math"><span class="lbl">Loss</span>ℓ = ℓ<sub>D</sub>(X, X̃) + λ · ℓ<sub>R</sub></div>' +
        L(`<ul><li><b>ℓ<sub>D</sub></b>：原图 X 和还原图 X̃ 的${term("mse", "均方误差")}。</li><li><b>ℓ<sub>R</sub></b>：latent 和超先验估计要花的比特。</li><li><b>λ</b>：比特的权重，取 5。注意它乘在比特上，和许多论文相反。</li></ul><p>这个目标只考虑收齐全部平面的情况。修补网络另外训练，目标是让“少几层的图 + 修补”接近“全部收齐的图”：</p>`,
          `<ul><li><b>ℓ<sub>D</sub></b>: the ${term("mse", "mean squared error")} between the original X and the restored X̃.</li><li><b>ℓ<sub>R</sub></b>: the estimated bits for the latents and the hyperprior.</li><li><b>λ</b>: the weight of the bits, set to 5. Note that it multiplies the bits, the reverse of many papers.</li></ul><p>This objective covers only the case where all planes have arrived. The repair network is trained separately, so that a picture with missing planes plus the repair comes close to the full picture:</p>`) +
        '<div class="math"><span class="lbl">' + L("修补网络的 loss", "Loss of the repair network") + "</span>ℓ<sub>p</sub> = ‖ ΔX̂<sub>n</sub> − (X̂<sub>L</sub> − X̂<sub>n</sub>) ‖<sup>2</sup></div>" +
        L(`<p>X̂<sub>n</sub> 是收到 n 个平面时的图，X̂<sub>L</sub> 是全部收齐的图，ΔX̂<sub>n</sub> 是网络输出的修补量。</p><p>排序不需要额外传送：编码端和解码端用同样的概率算出同样的先后。论文说明，这种逐个挑最划算的做法，以及“latent 误差与图像误差成正比”的假设，都不保证最优。</p>`,
          `<p>X̂<sub>n</sub> is the picture from n planes, X̂<sub>L</sub> the picture from all of them, and ΔX̂<sub>n</sub> the correction the network outputs.</p><p>The order itself is not sent: encoder and decoder compute it from the same probabilities. The paper notes that this greedy choice, and the assumption that image error is proportional to latent error, do not guarantee the best order.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L("<p>主要在 Kodak 的 24 张照片上测试，另有 CLIC 的 41 张。</p>", "<p>Mostly tested on the 24 Kodak photos, plus 41 CLIC photos.</p>") +
        table([L("比较什么", "What is compared"), L("结果", "Result")], [
          [L("一个文件能还原的码率数（Kodak）", "Rates from one file (Kodak)"), L("DPICT 164 种；Toderici 等和 Johnston 等的循环网络 16 种；Su 等 4 种；Cai 等 2 种", "DPICT 164; the recurrent codecs of Toderici et al. and Johnston et al. 16; Su et al. 4; Cai et al. 2")],
          [L("0.75 比特/像素时的 PSNR", "PSNR at 0.75 bits per pixel"), L("比 JPEG 2000 高约 1.7 dB", "about 1.7 dB above JPEG 2000")],
          [L("0.75 比特/像素时的 MS-SSIM", "MS-SSIM at 0.75 bits per pixel"), L("比 Johnston 等高约 1.1 dB", "about 1.1 dB above Johnston et al.")],
          [L("与不能逐步解码的编码器比", "Against codecs that are not progressive"), L("优于 WebP 和 BPG，与当时的学习型编码器接近", "better than WebP and BPG, competitive with learned codecs of the time")],
          [L("修补网络", "Repair network"), L("约 0.4 比特/像素以下才有帮助", "helps only below about 0.4 bits per pixel")],
        ], { prose: true }) +
        L(`<p>去掉某个部件的试验显示：不排序、换成二进制、不分位平面，效果都会变差。</p><p><b>这些数字没有说明的事：</b>论文正文没有报告编码和解码时间。164 种是测试时取的点数，作者说还可以更多。</p>`,
          `<p>Tests that remove one part at a time show that dropping the sorting, using base two, or not splitting into planes all make results worse.</p><p><b>What the numbers do not show:</b> the main text reports no encoding or decoding times. The 164 rates are the points tested; the authors say there could be more.</p>`),
    },
  ],
  tradeoff: ["作者说明：网络按收齐全部平面训练，低码率时有杂点，要靠修补网络；若改成对多种码率一起训练，可用的码率范围会明显变窄。超先验必须先完整收到，它约占总比特的 1%。我们的理解：每收到一批数据想刷新画面，就要重新运行一次解码网络；画质也没有逐像素的误差保证。",
    "Stated by the authors: the network is trained for the case where all planes arrive, so low rates show artifacts and need the repair network, and training for several rates at once severely narrows the usable range. The hyperprior, about 1% of the bits, must arrive in full first. Our reading: each time the picture is refreshed with new data, the decoder network must run again, and there is no error guarantee per pixel."],
  legacy: () => ["同一研究组继续改进。CTC（2023）为三进制位加上上下文模型。BLI（2026，NeurIPS）把已收到的位看成数值的上下限，用来推断剩下的部分；论文报告在 Kodak 上，同等画质比 DPICT 少用 17.78% 的比特，其中 DPICT 是在同一个较新的主网络上重新实现的。",
    "The same group kept improving the approach. CTC (2023) adds context models for the base-three digits. BLI (2026, NeurIPS) treats the digits received so far as lower and upper limits on each number and uses them to infer the rest; it reports 17.78% fewer bits than DPICT at equal quality on Kodak, with DPICT re-implemented on the same newer main network."],
  modules: ["learned", "quantization", "ans"],
  parentNotes: {
    hyperprior: ["沿用超先验框架：先发一小段摘要，由它给出每个 latent 的均值和宽度。DPICT 用这些参数算出每个三进制位的概率。",
      "Uses the hyperprior framework: a short summary is sent first and gives each latent a mean and a width. DPICT turns these into the probability of every base-three digit."],
  },
});

defineEntry("fmt-2026", {
  short: ["FMT 固定步数无损", "FMT: fixed steps"],
  tldr: [
    "学习型无损编码器压得小，但解一张照片常要几秒。FMT 认为时间多花在等待上：网络要等前面的像素，熵解码器又一个数一个数地读。它把图像分成由粗到细的 6 层，每一步里的像素互不依赖，显卡可以一起算；熵解码也分成许多条并行通道。不管图多大，都是 72 步（不用网络的版本 36 步）。在 RTX 4090 上，大网络版解一张 Kodak 照片要 53.5 毫秒，文件比 JPEG XL 小约 10%。局限是步数固定、时间不固定，大图仍然更慢；按图微调的编码要几秒。这是单作者预印本，尚未同行评审。",
    "Learned lossless codecs make small files but often need seconds to decode a photo. FMT argues that much of this time is waiting: the network waits for earlier pixels, and the entropy decoder reads one number at a time. FMT splits the image into six levels from coarse to fine. Pixels within a step do not depend on each other, so a graphics card handles them together, and entropy decoding is spread over many parallel lanes. An image of any size takes 72 steps, or 36 in the version without a network. On an RTX 4090 the large-network version decodes a Kodak photo in 53.5 ms, with files about 10% smaller than JPEG XL. The number of steps is fixed but the time is not: larger images still take longer. Encoding with per-photo tuning takes seconds. This is a single-author preprint, not peer reviewed.",
  ],
  hook: ["把像素排成由粗到细的 72 步，每一步内部全部并行。", "Arrange the pixels into 72 steps from coarse to fine, and do everything inside a step in parallel."],
  problem: () => [
    `无损解码像一条链：要读出一个值，先得知道它的概率；要算概率，又得先有前面的值。逐像素的模型里，一张 768×512 的照片有 1,179,648 个值，就要排队 1,179,648 次。有些编码器让网络成批预测，但${term("entropy-coding", "熵解码")}仍由一个解码器逐个读取。论文举例：FNLIC 的网络只需 13 毫秒（其论文的数字），整个解码却要约半秒（作者在 A100 上实测），其中约五分之二花在逐个读取的熵解码上，其余大多花在一批接一批地处理上。`,
    `Lossless decoding is a chain: to read a value you need its probability, and to get the probability you need earlier values. In a pixel-by-pixel model, a 768×512 photo has 1,179,648 values and so 1,179,648 turns in the queue. Some codecs let the network predict in batches, but one decoder still does the ${term("entropy-coding", "entropy decoding")} value by value. The paper's example is FNLIC: its own paper reports 13 ms of network time, yet the whole decoding took about half a second when the author ran it on an A100. About two fifths of that went to value-by-value entropy decoding, and much of the rest to handling one batch after another.`,
  ],
  idea: ["让<b>预测顺序</b>和<b>熵编码器</b>一起设计。顺序上，先存一个很稀的网格（横向、纵向都每隔 64 个像素取一个），再一层层补上中间的像素，每层把间距减半。熵编码上，把每一步的值像发牌一样分给许多条通道；通道的数量随图像大小增加，所以每条通道要读的值不会变多。",
    "Design the <b>prediction order</b> and the <b>entropy coder</b> together. For the order, store a very sparse grid first (one pixel in every 64 along each side), then fill in the pixels between, halving the spacing at each level. For the entropy coder, deal the values of each step like cards to many lanes. The number of lanes grows with the image, so no lane has more to read."],
  figure: () => {
    const s = 22;
    const g = (ox, oy, state) => [0, 1, 2, 3, 4].map(j => [0, 1, 2, 3, 4].map(i => {
      const kind = i % 4 === 0 && j % 4 === 0 ? 0 : i === 2 && j === 2 ? 1 : i % 2 === 0 && j % 2 === 0 ? 2 : 3;
      return fig.box(ox + i * s, oy + j * s, s, s, "", kind < state ? "fig-box-blue" : kind === state ? "fig-box-accent" : "fig-box-muted");
    }).join("")).join("");
    return figSvg(560, 224,
      fig.text(75, 20, L("① 稀疏网格", "1. sparse grid"), "fig-strong") + g(20, 32, 0) +
      fig.arrow(136, 87, 162, 87) +
      fig.text(223, 20, L("② 补中心", "2. centers"), "fig-strong") + g(168, 32, 1) +
      fig.arrow(284, 87, 310, 87) +
      fig.text(371, 20, L("③ 补边", "3. edges"), "fig-strong") + g(316, 32, 2) +
      fig.text(494, 62, L("间距减半，", "halve spacing,"), "fig-small") + fig.text(494, 80, L("再来一层", "next level"), "fig-small") + fig.arrow(436, 98, 552, 98) +
      fig.text(20, 174, L("一步之内：", "inside one step:"), "fig-small", "start") +
      fig.box(120, 158, 150, 28, L("一起预测", "predict all")) + fig.arrow(274, 172, 300, 172) +
      [0, 1, 2, 3].map(k => fig.box(304 + k * 60, 158, 54, 28, L("通道", "lane") + " " + (k + 1), "fig-box-accent")).join("") +
      fig.text(423, 206, L("并行解码", "decode in parallel"), "fig-small"),
      L("由粗到细补全像素，每一步并行解码", "Filling pixels from coarse to fine, each step decoded in parallel"));
  },
  caption: ["绿色是这一步新加的像素，蓝色是已经解出的。实际的稀疏网格横向、纵向都每隔 64 个像素才取一个，要补 6 层；神经网络模式还把每步再分成两半。", "Green pixels are added in this step; blue ones are already decoded. The real sparse grid keeps one pixel in 64 along each side and needs six levels, and the neural modes split each step in two again."],
  how: [
    ["直接存稀疏网格。768×512 的照片只有 96 个这样的像素。", "Store the sparse grid as it is. A 768×512 photo has only 96 such pixels."],
    ["每层先补方格的中心，再补边的中点，都用周围最近的四个已知像素的平均值来预测。", "At each level fill the centers of the squares, then the midpoints of the sides. Both are predicted by the mean of the four nearest known pixels."],
    () => [`文件里只存预测的误差，也就是${term("residual", "残差")}。小网络（或一张固定的统计表）给出每种误差的概率。`, `The file stores only the prediction error, the ${term("residual")}. A small network, or a fixed set of statistics, gives the probability of every possible error.`],
    () => [`许多条 ${term("ans", "rANS")} 通道同时读出误差。每条通道把自己的状态带到下一步，不必每步重新开始。`, `Many ${term("ans", "rANS")} lanes read the errors at the same time. Each lane carries its state into the next step instead of starting over.`],
    ["三个颜色通道依次做完，再撤销颜色变换。", "Do this for the three color channels in turn, then undo the color transform."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍", "A small worked example"],
      body: () => L(
        `<p><b>先数步数。</b>稀疏网格的间距是 64，每层减半：64 → 32 → 16 → 8 → 4 → 2 → 1，共 6 层。不用网络的模式每层 2 步（中心、边），三个颜色通道：6 × 2 × 3 = 36 步。神经网络模式把每步分成两半：6 × 4 × 3 = 72 步。图像大小没有出现在算式里。</p><p><b>再数像素。</b>768×512 的照片：网格有 (768÷64) × (512÷64) = 96 个像素。每层新增的像素是已有像素的 3 倍：288、1152、4608、18432、73728、294912。加上 96，正好 393,216 = 768 × 512。最后一层就占了 75%。</p><p><b>最后编码一个像素</b>（数字是我们自己取的）。四个邻居是 100、104、96、108，平均 102。真实值是 99，误差 r = 99 − 102 = −3。正负号先折叠成非负整数：r 为负时 u = −2r − 1 = 5，写成二进制是 101，共 3 位。无网络模式先编码“3 位”，再编码后面的比特；神经网络模式则直接给每种误差一个概率。解码端得到 5，它是奇数，所以 r = −(5 + 1)/2 = −3，再加 102 得到 99，一点不差。</p>`,
        `<p><b>Count the steps.</b> The sparse grid has spacing 64 and each level halves it: 64 → 32 → 16 → 8 → 4 → 2 → 1, six levels. Without a network each level has 2 steps (centers, edges), for three color channels: 6 × 2 × 3 = 36. The neural modes split each step in two: 6 × 4 × 3 = 72. The image size never enters the sum.</p><p><b>Count the pixels.</b> For a 768×512 photo the grid has (768÷64) × (512÷64) = 96 pixels. Each level adds three times as many as already exist: 288, 1152, 4608, 18432, 73728, 294912. With the first 96 that is exactly 393,216 = 768 × 512. The last level alone holds 75%.</p><p><b>Code one pixel</b> (with numbers of our own). The four neighbors are 100, 104, 96 and 108, mean 102. The true value is 99, so the error is r = 99 − 102 = −3. The sign is folded in first: for negative r, u = −2r − 1 = 5, which is 101 in binary, 3 bits long. The dense mode codes “3 bits” and then the remaining bits; the neural modes instead give every possible error its own probability. The decoder gets 5, sees that it is odd, so r = −(5 + 1)/2 = −3, and adding 102 gives back exactly 99.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L("<p>FMT 是一个格式，有三种模式：</p>", "<p>FMT is one format with three modes:</p>") +
        table([L("模式", "Mode"), L("怎么预测", "Prediction"), L("概率从哪来", "Where probabilities come from")], [
          [L("快速（fast）", "Fast"), L("JPEG 2000 的整数 5/3 小波", "integer 5/3 wavelet of JPEG 2000"), L("不用概率，按固定宽度存", "none; stored at fixed widths")],
          [L("无网络（dense）", "Dense"), L("四个邻居的平均", "mean of four neighbors"), L("事先学好的 256 张统计表", "256 histograms learned once")],
          [L("神经网络（neural）", "Neural"), L("四个邻居的平均", "mean of four neighbors"), L("小网络", "a small network")],
        ], { prose: true }) +
        L(`<p><b>网络</b>是普通的全连接网络，每个颜色通道一个，所有层共用。名字表示大小：16×2 是 2 层、每层 16 个神经元；最大的是 768×4。输入是 24 到 48 个最近的已解码像素（减去四邻居平均）、四个邻居相差多大、前面颜色通道在同一位置附近的值，以及“现在是第几层、哪种步骤”。输出是 5 个逻辑斯谛分布（一种钟形曲线）的混合，给出每种误差的概率。</p><p>训练目标是让误差的编码长度最短：</p>`,
          `<p><b>The network</b> is a plain fully connected one, one per color channel, shared by all levels. The name gives its size: 16×2 has 2 layers of 16 neurons, and the largest is 768×4. Its input is the 24 to 48 nearest decoded pixels (minus the mean of the nearest four), how much those four differ, nearby values of the earlier color channels, and which level and kind of step this is. Its output is a mixture of 5 logistic distributions (a bell-shaped curve), which gives the probability of every possible error.</p><p>Training minimizes the code length of the errors:</p>`) +
        '<div class="math"><span class="lbl">' + L("按论文的文字描述写出", "Written out from the paper's description") + "</span>Loss = − Σ log<sub>2</sub> P(r)</div>" +
        L(`<p>r 是每个值的预测误差，P(r) 是网络给它的概率，求和遍历所有值。网络只影响文件大小，不影响对错：猜得差，文件大一些，但不会解错像素。</p><p><b>按图微调。</b>编码器还用约 200 步梯度下降为每张照片调整网络，把改动写进文件，占文件的 0.14% 到 1.2%。解码端只需合并一次。</p><p><b>保证两端一致。</b>网络输出先变成整数概率表，解码端必须算出同一张表。快速、无网络模式只用整数，任何处理器都能解。小网络（16×2 到 64×2）在试过的三种显卡上逐位一致。较大的网络（128×2 起）用标准程序时不能跨显卡型号解码，要换用作者写的可移植程序。</p>`,
          `<p>r is the prediction error of each value, P(r) the probability the network gives it, and the sum runs over all values. The network affects only the file size, never correctness: a bad guess makes a larger file, not a wrong pixel.</p><p><b>Tuning to each photo.</b> The encoder also adapts the network to the photo with about 200 steps of gradient descent and writes the change into the file, 0.14% to 1.2% of its size. The decoder merges it once.</p><p><b>Keeping both sides identical.</b> The network's output becomes a table of integer probabilities, and the decoder must compute the same table. The fast and dense modes use only integers, so any processor can decode them. The small networks (16×2 to 64×2) agree bit for bit on the three graphics cards tried. The larger ones (from 128×2) do not carry over between card models with the standard code and need the author's portable version.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L("<p>Kodak 的 24 张 768×512 照片。大小是每个颜色值平均用的比特数（未压缩为 8）。FMT 的网络都按图微调过，改动计入文件。</p>", "<p>The 24 Kodak photos of 768×512. Size is the average number of bits per color value (8 when uncompressed). FMT's networks are tuned to each photo and the change is counted.</p>") +
        table([L("编码器", "Codec"), L("比特/颜色值", "Bits per value"), L("解码时间", "Decoding time"), L("硬件", "Hardware")], [
          [L("FMT 快速", "FMT fast"), "3.981", "0.23 ms", "RTX 4090"],
          [L("FMT 无网络", "FMT dense"), "3.187", "0.45 ms", "RTX 4090"],
          ["HTJ2K", "3.510", "0.55 ms", "RTX 4090"],
          ["JPEG 2000", "3.191", "6.2 ms", "RTX 4090"],
          ["FMT 64×2", "2.818", "7.5 ms", "RTX 4090"],
          ["JPEG XL (effort 9)", "2.885", "10.7 ms", L("32 线程 CPU", "32-thread CPU")],
          ["FMT 512×4", "2.589", "53.5 ms", "RTX 4090"],
          ["HPAC-FT", "2.52", "0.94 s", L("RTX 4090D，已发表的时间", "RTX 4090D, published time")],
          ["CALLIC", "2.54", "1.7 s", L("已发表的时间，显卡未说明", "published time, card not stated")],
        ], { prose: true }) +
        L(`<p>作者还在同一块 A100 上运行了三个学习型编码器（FNLIC、LC-FDNet、ArIB-BPS）。FMT 512×4 比它们快 8.8 到 61 倍，文件一样大或更小。</p><p><b>读数字时要注意：</b></p><ul><li>与 JPEG XL 的比较是一块显卡对一颗处理器。</li><li>论文用的是 libjxl 0.11.2。换成 0.12 后，JPEG XL 的 Kodak 文件小了 2.0%，FMT 64×2 只领先 0.4%。</li><li>FMT 512×4 的文件比 CALLIC 和 HPAC-FT 大 1.9% 和 2.7%。在完整的 CLIC 和 DIV2K 上，按图适应的编码器比最大的 FMT（768×4）还小 1.8% 到 3.4%。</li><li>由粗到细的顺序也有代价：换成波前顺序（沿斜线推进），小网络的文件会小 0.3% 到 2.4%，但步数是 8 到 78 倍。</li></ul>`,
          `<p>The author also ran three learned codecs (FNLIC, LC-FDNet, ArIB-BPS) on the same A100. FMT 512×4 decodes 8.8 to 61 times faster than they do, at the same size or smaller.</p><p><b>Read the numbers with care:</b></p><ul><li>The comparison with JPEG XL is one graphics card against one CPU.</li><li>The paper uses libjxl 0.11.2. With 0.12, JPEG XL's Kodak files shrink by 2.0% and FMT 64×2 leads by only 0.4%.</li><li>FMT 512×4 files are 1.9% and 2.7% larger than those of CALLIC and HPAC-FT. On the full CLIC and DIV2K sets, codecs that adapt to each image are 1.8% to 3.4% smaller than even the largest FMT (768×4).</li><li>The coarse-to-fine order has a price. With a wavefront order (advancing along slanted lines), small networks make files 0.3% to 2.4% smaller, but need 8 to 78 times as many steps.</li></ul>`),
    },
  ],
  tradeoff: ["作者说明的限制：只为 8 位照片设计和测试；512×4 按图微调，在 A100 上每张 Kodak 照片编码要 3.5 到 8.9 秒；64×64 的小图也要走完 72 步，反而比处理器上的传统编码器慢；解码要为每种图像尺寸保留每像素 276 到 403 字节的显存；128×2 以上的网络还没有处理器版解码器。我们的理解：固定的是先后步数，大图每步的工作更多，所以时间仍随图像增长。预印本，尚未同行评审。",
    "Limits stated by the author: it is built for and tested on 8-bit photos only; encoding a Kodak photo with the tuned 512×4 takes 3.5 to 8.9 s on an A100; a 64×64 thumbnail still goes through all 72 steps and is slower than classical codecs on a CPU; the decoder keeps 276 to 403 bytes of memory per pixel for each image size; and networks of 128×2 and larger have no CPU decoder yet. Our reading: what is fixed is the number of steps in sequence. Larger images do more work per step, so time still grows. Preprint, not peer reviewed."],
  legacy: () => [
    `这是 2026 年 11 月的预印本，还看不出后续影响。由粗到细的做法本身不新：论文说最接近的前作是 Kamisli 的插值编码器，顺序基本相同；<a class="text-link" href="#method/srec">SReC</a> 也是先存小图再逐级放大。FMT 加上的是与顺序一起设计的并行熵编码。同月的 <a class="text-link" href="#method/perlic-2026">PerLIC</a> 走另一条路：把网络缩小，在处理器上解码。`,
    `This is a preprint from November 2026, too recent to show later influence. Going from coarse to fine is not new: the paper names Kamisli's interpolation codec as the closest earlier work, with essentially the same order, and <a class="text-link" href="#method/srec">SReC</a> also stores a small image and enlarges it step by step. What FMT adds is a parallel entropy coder designed with the order. <a class="text-link" href="#method/perlic-2026">PerLIC</a>, from the same month, takes another route: shrink the network and decode on a CPU.`,
  ],
  modules: ["learned", "prediction", "ans"],
  parentNotes: {
    ans: ["每条通道都是一个 rANS 解码器。FMT 把一步里的值分给许多条通道同时解，并让每条通道把状态带到下一步。",
      "Every lane is an rANS decoder. FMT deals the values of a step to many lanes that decode at once, and lets each lane carry its state into the next step."],
    "jpeg-xl": ["除快速模式外，从 JPEG XL 的 42 种可逆颜色变换里为每张图选一种，拆分误差的方式也与它的混合整数相近。JPEG XL 同时是论文里最强的传统对手。",
      "Except in the fast mode, picks one of JPEG XL's 42 reversible color transforms for each image, and splits errors into size and bits much like its hybrid integers. JPEG XL is also the strongest classical codec it is compared with."],
  },
});

defineEntry("perlic-2026", {
  short: ["PerLIC 小整数网络", "PerLIC: tiny decoder"],
  tldr: [
    "学习型无损编码器通常要用显卡解码，而且两台机器的小数运算稍有不同，就可能整张图解错。PerLIC 把解码网络缩到只有 1.15 万到 14.4 万个参数，并且全部用整数计算，在普通处理器上就能解，结果逐位一致。网络小、能力弱，就由编码端的显卡为每张图微调，把调整写进文件。在 7 个数据集共 250 张图上，最小的版本比 JPEG XL 小 8.4%，用 8 个核心解码约 56 毫秒，与 JPEG XL 相当。局限是编码要用显卡，每张约 2 秒；只用一个线程时比 JPEG XL 略慢；只测了 8 位彩色图。这是预印本，尚未同行评审。",
    "Learned lossless codecs usually need a graphics card to decode, and if two machines round decimals slightly differently the whole image can come out wrong. PerLIC shrinks the decoding network to between 11,500 and 144,000 parameters and computes only with integers, so an ordinary CPU can decode it with bit-identical results. A network this small is weak, so the encoder's graphics card tunes it to each image and writes the change into the file. On 250 images from seven test sets, the smallest version is 8.4% smaller than JPEG XL and decodes in about 56 ms on eight cores, about the same as JPEG XL. The limits: encoding needs a graphics card and about 2 seconds per image, with one thread it is slightly slower than JPEG XL, and only 8-bit color images were tested. This is a preprint, not peer reviewed.",
  ],
  hook: ["把重活留给编码端：解码端只有一个很小的整数网络，在处理器上就能跑。", "Leave the heavy work to the encoder: the decoder is a tiny integer network that runs on a CPU."],
  problem: () => [
    `一张图通常编码一次，解码很多次，而且会在各种设备上打开。每台设备都有处理器，却不一定有合适的显卡。学习型编码器还有一个隐患：解码端必须算出和编码端完全相同的概率，差一点，${term("entropy-coding", "熵解码")}就会错位。小数加法的结果和相加的先后有关，换一台设备就可能不同。`,
    `An image is often encoded once and decoded many times, on whatever device opens it. Every device has a CPU, but not always a suitable graphics card. Learned codecs carry another risk: the decoder must compute exactly the same probabilities as the encoder, and the smallest difference throws the ${term("entropy-coding", "entropy decoding")} out of step. The result of adding decimals depends on the order of the additions, which can differ between devices.`,
  ],
  idea: ["整数加法不管先后，结果都一样，所以<b>全部用整数</b>就能处处一致。为了跟上 JPEG XL，网络只能很小。论文用三个办法补回能力：为每张图<b>微调</b>网络；让每个像素留下一小段“记忆”给后面的像素用；记住图中<b>真正出现过的颜色值</b>，不把概率浪费在没出现过的值上。",
    "Integer sums come out the same in any order, so using <b>only integers</b> gives identical results everywhere. To keep up with JPEG XL the network must be very small. The paper wins back ability in three ways: <b>tune</b> the network to each image; let every pixel leave a short “memory” for later pixels to reuse; and remember which <b>color values really occur</b>, so that no probability is wasted on values that do not."],
  figure: () => figSvg(560, 222,
    fig.text(14, 22, L("编码端：显卡，每张图一次", "Encoder: graphics card, once per image"), "fig-strong", "start") +
    fig.box(14, 34, 150, 38, L("为这张图微调", "tune to this image"), "fig-box-warn") + fig.arrow(168, 53, 208, 53) +
    fig.box(212, 34, 160, 38, L("文件：调整 + 码流", "file: change + bits")) +
    fig.arrow(292, 76, 292, 120) +
    fig.text(14, 112, L("解码端：处理器，只用整数", "Decoder: CPU, integers only"), "fig-strong", "start") +
    fig.box(14, 126, 140, 42, L("已解码的邻居", "decoded neighbors"), "fig-box-blue") + fig.arrow(158, 147, 208, 147) +
    fig.box(212, 126, 160, 42, L("很小的网络", "tiny network"), "fig-box-accent") + fig.arrow(376, 147, 412, 147) +
    fig.box(416, 126, 130, 42, L("下一个像素", "next pixel"), "fig-box-blue") +
    fig.path("M480 172 V196 H84 V172") + fig.text(282, 212, L("留下 16 个数的“记忆”，供后面的像素用", "leave a 16-number memory for later pixels"), "fig-small"),
    L("编码端用显卡微调，解码端用处理器上的小整数网络", "The encoder tunes on a graphics card; the decoder is a small integer network on a CPU")),
  caption: ["编码端做重活，解码端只做少量整数运算。“记忆”由解码端自己算出，不占文件。", "The encoder does the heavy work and the decoder only a few integer operations. The decoder computes the memory itself, so it takes no space in the file."],
  how: [
    () => [`用已解码的邻居做一次 ${term("med-predictor", "MED 预测")}，作为起点；再算出 93 个整数特征，其中包括另一种传统编码器 CALIC 的预测。`, `Make a first prediction from decoded neighbors with the ${term("med-predictor", "MED predictor")}. Then compute 93 integer features, including the prediction used by CALIC, another classical codec.`],
    ["小网络读这些特征和 8 个邻居留下的记忆，给出预测的修正量和把握程度。", "The small network reads these features and the memories left by 8 neighbors, and outputs a correction to the prediction and how sure it is."],
    ["依次解出红、绿、蓝；后面的颜色会参考前面颜色的误差。", "Decode red, green and blue in turn; later colors use the errors of the earlier ones."],
    ["蓝色还可以查表：相同的红和绿以前配过哪些蓝。只有能让整个文件小至少 1% 时，编码端才为这张图启用。", "Blue can also use a lookup: which blues have appeared with this red and green? The encoder switches it on for an image only if the whole file gets at least 1% smaller."],
    ["更新这个像素的记忆，继续下一批互不依赖的像素。", "Update this pixel's memory and go on to the next batch of independent pixels."],
  ],
  deep: [
    {
      id: "example",
      title: ["用小例子走一遍：没出现过的颜色", "A small worked example: colors that never occur"],
      body: () => L(
        `<p>这是我们自己取的数字，公式来自论文。要解码一个蓝色值，它的红和绿已经知道。</p><ul><li>网络给出一条平滑的分布 P：P(蓝 = 40) = 0.06，P(蓝 = 50) = 0.04，P(蓝 = 45) = 0.05，其余概率分给别的值。</li><li>解码端查表：以前这组红和绿只配过 40 和 50。所以集合 V = {40, 50}，P(V) = 0.10。</li><li>留 ε = 0.2 的机会给“这次是新值”。</li></ul>`,
        `<p>The numbers are our own; the formula is the paper's. We want to decode a blue value whose red and green are already known.</p><ul><li>The network gives a smooth distribution P: P(blue = 40) = 0.06, P(blue = 50) = 0.04, P(blue = 45) = 0.05, and the rest is spread over other values.</li><li>The decoder looks back: so far this red and green have appeared only with 40 and 50. So the set is V = {40, 50} and P(V) = 0.10.</li><li>Keep a chance ε = 0.2 for “this time it is a new value”.</li></ul>`) +
        table([L("真实值", "True value"), L("只用 P", "P alone"), L("用集合", "With the set"), L("差别", "Difference")], [
          [L("40（见过）", "40 (seen)"), "0.06 → 4.06 " + L("比特", "bits"), "0.8 × 0.06 / 0.10 = 0.48 → 1.06 " + L("比特", "bits"), L("省 3.00", "saves 3.00")],
          [L("45（没见过）", "45 (new)"), "0.05 → 4.32 " + L("比特", "bits"), "0.2 × 0.05 / 0.90 = 0.011 → 6.49 " + L("比特", "bits"), L("多花 2.17", "costs 2.17 more")],
        ], { prose: true }) +
        L(`<p>颜色种类少的图，大多数值都见过，所以划算；颜色丰富的照片则不划算，编码端就把它关掉。表由解码端从已解出的像素建立，文件里只需要一个开关。</p>`,
          `<p>In images with few color combinations most values have been seen, so this pays off. In photos rich in color it does not, and the encoder switches it off. The decoder builds the table from pixels it has already decoded, so the file needs only a switch.</p>`),
    },
    {
      id: "architecture",
      title: ["架构与训练目标", "Architecture and training objective"],
      body: () => L(
        `<p>解码网络是全连接网络，权重是 8 位整数。每层做“矩阵乘法、加偏置、乘一个整数再右移、截到 0–255”，全程没有小数。</p><ol><li>第一层读 93 个特征，输出 H 个数。</li><li>第二层读第一层的输出和 8 个邻居的状态。每个状态是 16 个 0–255 的整数，也就是前面说的“记忆”。</li><li>三个颜色各有一个小输出层（M 型在它前面还多一个 96 维的全连接层），给出均值的修正量和宽度，组成一个离散的逻辑斯谛分布（一种钟形曲线）。</li><li>像素解出后，用它的预测误差更新自己的状态。</li></ol>`,
        `<p>The decoder is a fully connected network with 8-bit integer weights. Each layer does a matrix multiplication, adds a bias, multiplies by an integer and shifts right, and clamps to 0–255. No decimals anywhere.</p><ol><li>The first layer reads the 93 features and outputs H numbers.</li><li>The second reads that output and the states of 8 neighbors. A state is 16 integers from 0 to 255: the “memory” above.</li><li>Each color has a small output layer (model M has one more fully connected layer of 96 units before it) that gives a correction to the mean and a width. Together they form a discretized logistic distribution, a bell-shaped curve.</li><li>Once the pixel is decoded, its prediction error updates its own state.</li></ol>`) +
        table([L("型号", "Model"), "H", L("参数", "Parameters"), L("每像素乘加次数", "Multiply-adds per pixel")], [
          ["S", "32", L("1.15 万", "11.5k"), L("1.13 万", "11.3k")],
          ["M", "96", L("4.8 万", "48k"), L("4.81 万", "48.1k")],
          ["L", "256", L("14.4 万", "144k"), L("14.37 万", "143.7k")],
        ], { prose: true }) +
        L("<p>训练和按图微调用同一个目标，就是编码长度：</p>", "<p>Training and per-image tuning share one objective, the code length:</p>") +
        '<div class="math"><span class="lbl">Loss</span>L = − Σ<sub>p</sub> Σ<sub>c</sub> log<sub>2</sub> P(x<sub>p,c</sub>)</div>' +
        L(`<p>p 是像素，c 是颜色，P(x<sub>p,c</sub>) 是网络给真实值的概率。</p><p><b>微调</b>不改全部权重，只为每层加一个低秩的改动 A·B（两个窄矩阵相乘，写进文件很省），再按解码时的整数结果重调输出层。</p><p><b>训练时的难点</b>是记忆会一环扣一环地依赖很远的像素。每次都从头算太慢，把远处的记忆当成 0 又和真实解码不符。论文为每个像素存一份最近算过的状态，微调时直接取用。这张表只在编码端，不写进文件。</p><p><b>解码顺序</b>：满足 x + 4y 相同的像素互不依赖，可以同时解；熵编码用 16 路交错的 ${term("ans", "rANS")}。</p>`,
          `<p>p is the pixel, c the color, and P(x<sub>p,c</sub>) the probability the network gives to the true value.</p><p><b>Tuning</b> does not change every weight. It adds a low-rank change A·B to each layer (the product of two narrow matrices, cheap to store), then refits the output layers on the exact integer results of decoding.</p><p><b>The difficulty in training</b> is that memories depend on each other in a chain reaching far back. Recomputing the chain every time is slow, and treating distant memories as 0 does not match real decoding. The paper stores the latest computed state of every pixel and uses it while tuning. This table stays with the encoder and is not sent.</p><p><b>Decoding order</b>: pixels with the same x + 4y do not depend on each other and can be decoded together. Entropy coding uses 16 interleaved ${term("ans", "rANS")} streams.</p>`),
    },
    {
      id: "results",
      title: ["论文测出了什么", "What the paper measured"],
      body: () => L("<p>大小是 7 个数据集 250 张图合计的每个颜色值平均比特数；时间是 24 张图的平均。JPEG XL 的编码、解码和 PerLIC 的解码用 8 个处理器核心（AMD EPYC）；PerLIC 的编码主要在一块 NVIDIA H20 显卡上做，其他学习型编码器也在这种显卡上运行。</p>", "<p>Size is bits per color value pooled over 250 images from seven sets; time is the mean over 24 images. JPEG XL and the PerLIC decoder run on eight CPU cores (AMD EPYC). PerLIC encodes mainly on one NVIDIA H20 graphics card, the card also used for the other learned codecs.</p>") +
        table([L("编码器", "Codec"), L("比特/颜色值", "Bits per value"), L("千次乘加/像素", "Thousand multiply-adds per pixel"), L("编码（秒）", "Encode (s)"), L("解码（秒）", "Decode (s)")], [
          ["JPEG XL (effort 10)", "2.787", "–", "38.57", "0.055"],
          ["PerLIC-S", "2.553", "11.3", "2.15", "0.056"],
          ["PerLIC-M", "2.479", "48.1", "3.24", "0.108"],
          ["PerLIC-L", "2.462", "143.7", "7.14", "0.233"],
          ["FNLIC", "2.747", "30", "12331", "1.42"],
          ["DLPR", "2.579", "8628", "2.99", "6.73"],
          ["CALLIC", "2.482", L("580（不含微调部分）", "580 (adapters not counted)"), "26.30", "2.78"],
        ], { prose: true }) +
        L(`<p>作者检查了每个文件都能逐位还原；部分文件还在 5 种处理器（包括苹果的 ARM 芯片）和 5 种显卡上验证过。</p><p><b>读数字时要注意：</b></p><ul><li>8.4% 是合计结果。合计里 89% 的像素来自 DIV2K 和 CLIC；在这两组照片上，CALLIC 比三个 PerLIC 型号都小。</li><li>Kodak 上的大幅领先部分来自颜色集合：它让 Kodak 文件小了 12.2%，因为 Kodak 照片经过 Photo CD 颜色转换，颜色组合很少。不用集合时，S 合计比 JPEG XL 小 7.7%。</li><li>L 比 CALLIC 小 0.8%；给 CALLIC 也加上集合后，两者大致打平。</li><li>这里的时间和 FMT 论文的硬件不同，不能直接相比。</li></ul>`,
          `<p>The authors checked that every file decodes bit for bit, and tested some of them on 5 CPU models (including Apple's ARM chips) and 5 graphics cards.</p><p><b>Read the numbers with care:</b></p><ul><li>The 8.4% is a pooled result. DIV2K and CLIC hold 89% of the pixels, and on those two photo sets CALLIC is smaller than all three PerLIC models.</li><li>Part of the large lead on Kodak comes from the color sets, which make Kodak files 12.2% smaller: these photos went through the Photo CD color conversion and have few color combinations. Without the sets, S is 7.7% smaller than JPEG XL overall.</li><li>L is 0.8% smaller than CALLIC. When CALLIC is given the sets too, the two are about tied.</li><li>The times come from different hardware than FMT's and cannot be compared directly.</li></ul>`),
    },
  ],
  tradeoff: ["作者说明的限制：只测了 8 位彩色图；按图微调要用显卡；S 用一个线程时比 JPEG XL 慢（414 对 387 毫秒），在苹果 M4 Pro 上用 8 个线程慢到 1.42 倍；内存要 92 MB，JPEG XL 是 15 MB。我们的理解：“和 JPEG XL 一样快”的前提是 8 个支持 AVX-512 指令的核心；M 和 L 的解码时间约是 S 的 2 倍和 4 倍。预印本，尚未同行评审。",
    "Limits stated by the authors: only 8-bit color images were tested; per-image tuning needs a graphics card; S is slower than JPEG XL with one thread (414 against 387 ms) and takes 1.42 times as long with eight threads on an Apple M4 Pro; it needs 92 MB of memory against 15 MB. Our reading: “as fast as JPEG XL” holds for eight cores with AVX-512 instructions, and M and L take about 2 and 4 times as long as S. Preprint, not peer reviewed."],
  legacy: () => [
    `这是 2026 年 11 月底的预印本，还看不出后续影响。它延续了同一研究组的 CALLIC（为每张图微调网络），也和有损编码里的小解码器思路相近，例如 <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a> 和 <a class="text-link" href="#method/c3-2024">C3</a>。同月的 <a class="text-link" href="#method/fmt-2026">FMT</a> 则用显卡和固定步数来加速。`,
    `This is a preprint from late November 2026, too recent to show later influence. It continues the same group's CALLIC, which tunes a network to each image, and is close in spirit to lossy codecs with tiny decoders such as <a class="text-link" href="#method/cool-chic-2023">COOL-CHIC</a> and <a class="text-link" href="#method/c3-2024">C3</a>. <a class="text-link" href="#method/fmt-2026">FMT</a>, from the same month, gets its speed from a graphics card and a fixed number of steps.`,
  ],
  modules: ["learned", "prediction", "context", "ans"],
  parentNotes: {
    pixelcnn: ["保留自回归结构：每个像素的概率由已解码的邻居决定。论文把 PixelRNN 列为沿扫描顺序传递状态的前作，并改动了 PixelCNN++ 让后面的颜色参考前面颜色的做法。",
      "Keeps the autoregressive structure, where decoded neighbors set each pixel's probability. The paper names PixelRNN as earlier work that passes a state along the scan, and modifies PixelCNN++'s way of letting later colors depend on earlier ones."],
    ans: ["熵编码用 rANS，分成 16 路交错的码流，处理器的多个线程可以同时解码。",
      "Entropy coding uses rANS in 16 interleaved streams, so several CPU threads can decode at once."],
    "jpeg-ls": ["起点就是 LOCO-I（JPEG-LS 的核心）的 MED 预测，网络只输出对它的修正。论文也把自己的“记忆”比作 LOCO-I 按上下文累计误差的做法。",
      "Starts from the MED prediction of LOCO-I, the core of JPEG-LS; the network only outputs a correction to it. The paper also likens its memory to the error statistics LOCO-I keeps for each context."],
  },
});
