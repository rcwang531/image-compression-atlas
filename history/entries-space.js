"use strict";

/* Compression for spacecraft: Rice coding (CCSDS 121), ICER, and CCSDS 123. */

const spaceFig = (() => {
  const riceWord = (m, k) => "0".repeat(m >> k) + "1" + (k ? (m & ((1 << k) - 1)).toString(2).padStart(k, "0") : "");
  return { riceWord };
})();

// What CCSDS is and how its three compression standards differ. Shown on the Rice and CCSDS 123 pages.
const ccsdsSection = {
  id: "ccsds",
  title: ["什么是 CCSDS？121、122、123 有什么区别", "What is CCSDS, and how do 121, 122 and 123 differ?"],
  body: () => {
    const rows = lang => [
      ['<a class="text-link" href="' + methodLink("rice") + '">CCSDS 121</a>', "1997", lang ? "any stream of numbers" : "任何一串数字",
        lang ? "predict from the previous value, then Rice codes" : "用前一个值预测，再用 Rice 码", lang ? "lossless" : "无损"],
      ['<a class="text-link" href="' + methodLink("ccsds-122") + '">CCSDS 122</a>', "2005", lang ? "images with one band" : "单波段图像",
        lang ? "3-level 9/7 wavelet, then bit-plane coding (like EZW)" : "三层 9/7 小波，再按位平面编码（类似 EZW）", lang ? "lossy, or lossless with the integer wavelet" : "有损；用整数小波时可无损"],
      ['<a class="text-link" href="' + methodLink("ccsds-123") + '">CCSDS 123</a>', "2012 · 2019", lang ? "images with many bands" : "多波段图像",
        lang ? "predict from neighbors and earlier bands, with weights that adapt" : "用邻居和前面几个波段预测，权重随时调整", lang ? "lossless; from 2019 also with an error limit" : "无损；2019 年起也可设误差上限"],
    ];
    const head = lang => lang ? ["Standard", "Year", "For", "Method", "Lossless?"] : ["标准", "年份", "用于", "方法", "无损？"];
    return [
      `<p>CCSDS（空间数据系统咨询委员会）由各国航天机构在 1982 年成立，成员包括 NASA、ESA、中国国家航天局、JAXA 等 11 家机构。它为航天数据和通信定标准（叫“蓝皮书”），让一个机构的航天器发回的数据，别的机构的地面站也能读，已有一千多个任务用过它的标准。其中三本管压缩，编号说明用途：</p>
        ${table(head(0), rows(0))}
        <p>简单地说：121 是通用工具，不知道数据是不是图像；122 把一张图当作图来处理；123 还利用了波段之间的相似。123 的最后一步甚至可以直接用 121 的编码器。</p>`,
      `<p>CCSDS, the Consultative Committee for Space Data Systems, was founded in 1982 by space agencies; its 11 members include NASA, ESA, the China National Space Administration and JAXA. It agrees standards for space data and communication (called “Blue Books”), so that data sent by one agency's spacecraft can be read by another's ground stations, and more than 1,000 missions have used them. Three of these standards compress data, and the number says which:</p>
        ${table(head(1), rows(1))}
        <p>In short: 121 is a general tool that does not know the data is an image, 122 treats a picture as a picture, and 123 also uses the similarity between bands. 123 can even use 121's coder as its last step.</p>`,
    ];
  },
};

defineEntry("rice", {
  short: ["Rice / CCSDS 121", "Rice / CCSDS 121"],
  parentNotes: {
    huffman: [
      "和 Huffman 码一样是前缀码：没有一个码字是另一个的开头，所以不用分隔符也能读回。但它不按统计好的频率造树，而是从几种现成的码里挑；对服从拉普拉斯分布（尖峰两侧按指数下降，预测残差大致如此）、每个样本 1.5 比特以上的数据，它的效果和 Huffman 码相当。",
      "Like Huffman's, its codes are prefix codes: no codeword begins another, so they read back without separators. But instead of building a tree from counted frequencies, it picks among ready-made codes, and for data above 1.5 bits per sample that follow a Laplacian distribution (a sharp peak with exponential falloff, roughly what prediction residuals look like) it does as well as Huffman coding.",
    ],
  },
  hook: [
    "给每一小组数值挑一个参数 k：小的数用短码，大的数把低 k 位原样写出。没有码表，计算极简单。",
    "Pick one setting k for each small group of values: small values get short codes, and the low k bits of larger ones are written as they are. No code table, and almost no arithmetic.",
  ],
  problem: [
    "1970 年代的深空探测器要在星上压缩数据，而星上计算机非常小。Huffman 编码需要按统计频率造一张码表，可是数据的统计规律在图像或仪器的不同部分变来变去：码表要么在星上现算再发回，要么事先定好，却经常不合适。需要的是一种能立刻适应、几乎不用计算的编码。",
    "In the 1970s, deep-space probes had to compress data on board with very small computers. Huffman coding needs a code table built from counted frequencies, but the statistics change from one part of an image or instrument to the next: a table would have to be computed on board and sent, or fixed in advance and often be wrong. What was needed was a code that adapts at once and costs almost no arithmetic.",
  ],
  idea: () => [
    `JPL 的 Robert Rice 把两个简单的部分组合起来。先用前一个值预测下一个，只留差值，并把正负号折成非负数 m（0, −1, 1, −2, … → 0, 1, 2, 3, …），于是小的 m 最常见。再用只有一个参数 k 的码写出 m：低 k 位以上的部分写成那么多个 0 再加一个 1，低 k 位原样写出。k 适合大小在 2<sup>k</sup> 左右的数。<b>自适应就是“挑”</b>：每 8 或 16 个值为一组，编码器把每个 k 都试一遍，留下最短的，用几个比特说明选了哪个，所以没有任何东西需要事先学习或传送。CCSDS 标准里另有几种选项：整组都是 0 时只用一个短码，数值很小时两两合并编码，压不动时原样发送。这种码是 Golomb 1966 年提出的码在参数取 2 的幂时的特例，所以拆分只是一次移位。这就是 ${term("golomb-rice", "Golomb–Rice 码")}。`,
    `Robert Rice at JPL combined two simple parts. First, predict each value from the one before and keep only the difference, folded into a non-negative number m (0, −1, 1, −2, … → 0, 1, 2, 3, …), so that small m are the most common. Then write m with a code that has a single setting, k: the part above the lowest k bits is written as that many zeros followed by a 1, and the lowest k bits are written as they are. A given k suits values around 2<sup>k</sup>. <b>The adapting is just choosing</b>: for each block of 8 or 16 values the coder tries every k, keeps the shortest, and spends a few bits saying which, so nothing has to be learned or sent in advance. The CCSDS standard has extra options that send a block of all zeros as one short code, code very small values in pairs, and send incompressible blocks as they are. These are the power-of-two case of codes Golomb described in 1966, which makes the split a simple bit shift; together they are called ${term("golomb-rice", "Golomb–Rice codes")}.`,
  ],
  figure: () => {
    const { riceWord } = spaceFig;
    const ks = [0, 1, 2], x0 = 110, colW = 140, rowH = 22, top = 46;
    let body = fig.text(20, 30, L("m（折好的差值）", "m (folded difference)"), "fig-small fig-strong", "start") +
      ks.map((k, j) => fig.text(x0 + j * colW + 50, 30, "k = " + k, "fig-small fig-strong")).join("");
    for (let m = 0; m < 8; m++) {
      const y = top + m * rowH, words = ks.map(k => riceWord(m, k)), best = Math.min(...words.map(w => w.length));
      body += fig.text(40, y + 15, m, "fig-mono");
      words.forEach((w, j) => {
        const on = w.length === best;
        body += '<rect class="fig-box ' + (on ? "fig-box-accent" : "fig-box-muted") + '" x="' + (x0 + j * colW) + '" y="' + y + '" width="100" height="' + (rowH - 4) + '" rx="4"/>' +
          fig.text(x0 + j * colW + 50, y + 13, w, "fig-small fig-mono" + (on ? " fig-strong" : ""));
      });
    }
    body += fig.text(20, top + 8 * rowH + 20, L("绿色 = 这一行最短的码字。小的数适合小 k，大的数适合大 k。", "Green = the shortest codeword in each row. Small values suit a small k, larger values a larger k."), "fig-small fig-muted-text", "start");
    return figSvg(540, top + 8 * rowH + 32, body, L("Rice 码字：同一个数，三种 k", "Rice codewords: the same values with three choices of k"));
  },
  caption: [
    "每个码字 = 若干个 0（m 右移 k 位的值），一个 1，再加 m 的低 k 位。编码器对每组 8 或 16 个值试遍所有的 k，留下总长最短的那个。<a class=\"text-link\" href=\"demos/rice.html\" target=\"_blank\">打开互动演示：自己改数据、选 k →</a>",
    "Each codeword is some zeros (m shifted right by k), a 1, then the low k bits of m. For each block of 8 or 16 values, the coder tries every k and keeps the one with the shortest total. <a class=\"text-link\" href=\"demos/rice.html\" target=\"_blank\">Open the interactive demo (in Chinese) to change the data and pick k →</a>",
  ],
  how: [
    ["用前一个值预测，只留差值；把正负号折成 0, 1, 2, 3, …", "Predict each value from the one before and keep the difference; fold the sign so the results are 0, 1, 2, 3, …"],
    ["每 8 或 16 个值分成一组。", "Group the values into blocks of 8 or 16."],
    ["对每一组，算出每个 k（以及全零、两两合并、原样发送这几种选项）的总长，留下最短的，先写出它的编号。", "For each block, work out the total length for every k (and for the all-zeros, pairs and send-as-is options), keep the shortest, and write its number first."],
    ["逐个写出数值：m 右移 k 位后写成那么多个 0 再加一个 1，然后原样写低 k 位。", "Write each value: m shifted right by k as that many zeros followed by a 1, then the low k bits as they are."],
  ],
  tradeoff: [
    "参数为 k 的码默认数值每增大 2<sup>k</sup>，出现的可能大约减半。预测残差正好大致如此，其他形状的分布就不太合适。k 只能一组一组地变。而且它是无损的，能压多少受数据里噪声的限制：Landsat 的图像只压到约 1.5:1。",
    "A code with setting k assumes that values become about half as likely each time they grow by 2<sup>k</sup>. Prediction residuals behave roughly like that, but other shapes fit poorly. k can change only from block to block. And as a lossless method it is limited by the noise in the data: Landsat's images shrink only about 1.5:1.",
  ],
  legacy: [
    "CCSDS 在 1997 年把它定为无损压缩标准 121.0-B-1（2012 年出第二版）。Landsat 8 和 9 在星上用它压缩主相机的数据；libaec 等开源库也实现了它。同一批 JPL 工作里还做了一个更简单的压缩器，准备用于旅行者 2 号飞掠天王星。参数自适应的 Golomb–Rice 码后来也是 JPEG-LS 和 CCSDS 123 的核心。",
    "CCSDS adopted it as its lossless standard, 121.0-B-1, in 1997 (Issue 2 followed in 2012). Landsat 8 and 9 use it on board for their main camera's data, and open-source libraries such as libaec implement it. The same JPL work produced a simpler compressor prepared for Voyager 2's flyby of Uranus. Golomb–Rice codes with an adaptive k later became the core of JPEG-LS and of CCSDS 123.",
  ],
  deep: [ccsdsSection],
  modules: ["prediction", "huffman", "satellite"],
});

defineEntry("icer", {
  short: ["ICER", "ICER"],
  parentNotes: {
    ezw: [
      "和 EZW 一样，按位平面从最重要的位发起，所以文件在哪里截断，都能得到一张完整、可用的图。",
      "Like EZW, it sends wavelet coefficients bit-plane by bit-plane, most significant first, so the file can be cut anywhere and still give a complete, usable picture.",
    ],
    lifting: [
      "它只用整数运算，并且能做无损压缩，这需要能精确撤销的整数小波。ICER 的论文指出，它的小波也可以用 lifting 的步骤来算。",
      "It uses only whole-number arithmetic and can also be lossless, which needs a wavelet that undoes exactly on integers. The ICER paper notes that its wavelets can also be computed with lifting steps.",
    ],
  },
  hook: [
    "为航天器设计的小波压缩器：先发最重要的位，并把图切成互不依赖的几块，丢了一块只坏一块。",
    "A wavelet compressor for spacecraft: it sends the most important bits first and splits the picture into independent pieces, so lost data spoil only one piece.",
  ],
  problem: [
    "火星车只能通过很慢的链路发回图像，传输中还可能丢数据；在普通的压缩文件里，丢掉一小段，后面的内容可能全都读不出来。星上计算机只是普通的 32 位处理器。团队还希望先收到粗略的版本，再决定每张图值得多发多少。",
    "A Mars rover sends its pictures over a slow link, and some data can be lost on the way; in an ordinary compressed file, one lost piece can make everything after it unreadable. The on-board computer is a modest 32-bit processor. And the team wants a rough version first, deciding later how much more each picture deserves.",
  ],
  idea: () => [
    `JPL 的 Kiely 和 Klimesh 用三个想法组成了 ICER。只用整数运算的${term("wavelet", "小波变换")}，把图拆成一张模糊的小图加上几层细节。然后按位平面发送这些数，最重要的位先发；每一位都用${term("context-model", "上下文模型")}根据已经发出的位来猜，再压缩，所以文件在任何长度停下，都能得到一张完整、可用的图。最后，把变换后的图分成若干矩形，叫作“段”，每段单独压缩：一段丢了，只影响它那一块区域。`,
    `Kiely and Klimesh at JPL built ICER from three ideas. A ${term("wavelet", "wavelet transform")} done with whole numbers only splits the picture into a small blurry copy plus layers of detail. The numbers are then sent bit-plane by bit-plane, the most significant bits first, and each bit is compressed with a ${term("context-model", "context model")} that guesses it from the bits already sent, so the file can stop at any length and still give a complete, usable picture. Finally, the transformed picture is divided into rectangles called segments, each compressed on its own: if one segment is lost, only its region suffers.`,
  ],
  figure: () => {
    const segs = [[0, 0, 80, 60], [80, 0, 80, 60], [0, 60, 54, 100], [54, 60, 53, 100], [107, 60, 53, 100]];
    const x0 = 20, y0 = 34;
    const image = segs.map(([x, y, w, h], i) => '<rect class="fig-box ' + (i === 3 ? "fig-box-warn fig-dash" : "fig-box-blue") + '" x="' + (x0 + x) + '" y="' + (y0 + y) + '" width="' + w + '" height="' + h + '" rx="2"/>' +
      fig.text(x0 + x + w / 2, y0 + y + h / 2 + 4, i === 3 ? L("丢失", "lost") : L("段 ", "seg ") + (i + 1), "fig-small" + (i === 3 ? " fig-strong" : ""))).join("");
    const planes = [L("位平面 1：最重要", "bit plane 1: most important"), L("位平面 2", "bit plane 2"), L("位平面 3", "bit plane 3"), L("……更细的位", "… finer bits")];
    const px = 300;
    const stack = planes.map((p, i) => fig.box(px, y0 + i * 34, 220, 26, p, i === 0 ? "fig-box-accent" : i === 3 ? "fig-box-muted" : "")).join("") +
      fig.line(px - 12, y0 + 64, px + 232, y0 + 64, "fig-dash") +
      fig.text(px - 18, y0 + 68, L("可在此截断 →", "cut here →"), "fig-small fig-accent-text", "end");
    return figSvg(560, 214,
      fig.text(x0, 20, L("① 分成独立的段", "① independent segments"), "fig-small fig-strong", "start") + image +
      fig.text(x0, y0 + 180, L("丢了一段，只坏这一块", "a lost segment spoils only its own region"), "fig-small fig-muted-text", "start") +
      fig.text(px, 20, L("② 按位平面发送，重要的先发", "② bit planes, most important first"), "fig-small fig-strong", "start") + stack,
      L("ICER：独立的段和按位平面发送", "ICER: independent segments, sent bit plane by bit plane"));
  },
  caption: [
    "左：变换后的图被分成几段，各自压缩，丢失的一段（虚线）不会连累别的段。右：每段先发最重要的位平面，所以在任何地方停下，得到的都是一张完整、可用的图。",
    "Left: the transformed picture is split into segments compressed separately, so a lost one (dashed) does not drag the others down. Right: each segment sends its most important bit planes first, so stopping anywhere still gives a complete, usable picture.",
  ],
  how: [
    ["用只含整数运算的小波，把图拆成模糊的小图和几层细节。", "Split the picture into a small blurry copy and layers of detail with an integer-only wavelet."],
    ["把变换后的图分成若干矩形段，每段单独压缩。", "Divide the transformed picture into rectangular segments, each compressed on its own."],
    ["每段按位平面发送，最重要的位先发；每一位用上下文模型猜，再压缩。", "Send each segment bit plane by bit plane, most important first, compressing each bit with a context model's guess."],
    ["到达设定的大小就停下；要求无损时，就一直发到最后一位。", "Stop when the size budget is reached, or keep going to the last bit for lossless."],
  ],
  tradeoff: [
    "它比简单的预测编码费计算：火星车需要无损时改用 LOCO，速度快好几倍，压缩效果相近。各段从头开始积累统计，可能稍微损失一点压缩率。它一次处理一张灰度图；多波段的图像要用三维版本 ICER-3D。",
    "It takes more computation than simple prediction: when the rovers needed lossless images they used LOCO instead, which was several times faster at similar compression. Each segment starts its statistics afresh, which can cost a little compression. It handles one gray-scale image at a time; images with many bands needed a 3-D version, ICER-3D.",
  ],
  legacy: [
    "勇气号和机遇号火星车用 ICER 压缩了大多数图像。到 2004 年 2 月 7 日，也就是任务最初几周，已包括 6075 张缩略图，平均约 1.27 比特/像素。好奇号的导航相机也支持 ICER。2006 年的 ICER-3D 把这个思路用到高光谱图像上。",
    "The Spirit and Opportunity rovers compressed most of their images with ICER. By 7 February 2004, in the first weeks of the mission, that included 6,075 thumbnails at about 1.27 bits per pixel. Curiosity supports ICER for its navigation cameras. ICER-3D (2006) carried the idea to hyperspectral images.",
  ],
  modules: ["wavelet", "context", "satellite"],
});

defineEntry("ccsds-123", {
  short: ["CCSDS 123", "CCSDS 123"],
  parentNotes: {
    rice: [
      "预测误差用 Golomb–Rice 码写出；它最初的两种编码器选项之一，就是 CCSDS 121 的分组自适应编码器本身。",
      "Its prediction misses are written with Golomb–Rice codes, and one of its two original coder options is the CCSDS 121 block-adaptive coder itself.",
    ],
    "jpeg-ls": [
      "和 JPEG-LS 一样，只用已经编码的邻居预测，并按最近的统计随时调整码的参数；2019 年的版本像 JPEG-LS 的近无损模式那样，用闭环取整给每个值设误差上限。",
      "Like JPEG-LS, it predicts only from neighbors already coded and adjusts the code's setting from running statistics; its 2019 issue bounds each value's error with closed-loop rounding, as JPEG-LS's near-lossless mode does.",
    ],
  },
  hook: [
    "给有几百个波段的图像用：用同一波段的邻居和前几个波段同一位置的值来预测，权重边编码边学，只存猜错的部分。",
    "For images with hundreds of color bands: predict each value from its neighbors and from the same spot in earlier bands, with weights that keep learning, and store only the miss.",
  ],
  problem: () => [
    `${term("hyperspectral", "高光谱")}相机把地面上每一点按几百个很窄的颜色波段记录下来，数据量远大于普通相机。相邻的波段几乎一模一样，可是 JPEG-LS 或小波标准 CCSDS 122 这类图像编码器把每个波段当成单独的一张图，白白浪费了这种相似。而且星上的压缩器还必须简单到能在航天硬件上运行。`,
    `A ${term("hyperspectral")} camera records each spot on the ground in hundreds of narrow color bands, so it produces far more data than an ordinary camera. Neighboring bands look almost the same, but image coders such as JPEG-LS or the wavelet standard CCSDS 122 treat each band as a separate picture and waste that similarity. And the on-board compressor still has to be simple enough for space hardware.`,
  ],
  idea: () => [
    `这个标准来自 JPL 的 Fast Lossless 压缩器。每个值分两部分来预测：同一波段里已经编码的邻居的局部平均，以及前几个波段在同一位置的值比各自波段的局部平均高多少或低多少。后一部分用一组权重组合起来，修正前一部分。每编码一个值，就把权重朝猜得更准的方向调一点，所以预测器边编码边学习这张图；解码器做完全相同的调整，不需要额外传送任何东西。猜错的部分用 k 逐个调整的 Golomb–Rice 码写出，也可以用 CCSDS 121 的分组编码器。2019 年的第二版加入了误差上限：猜错的部分可以取整，编码器用解码器将会看到的取整后的值来预测（闭环），所以任何一个值都不会偏离超过设定的上限。在 NASA AVIRIS 仪器的测试图像上，Fast Lossless 平均每个样本 2.81 比特，JPEG-LS 是 4.73 比特。`,
    `The standard grew out of JPL's Fast Lossless compressor. Each value is predicted from two parts: a local average of the already-coded neighbors in the same band, and how far the values at the same spot in a few earlier bands sit above or below the local averages of their own bands. A set of weights combines the second part into a correction to the first. After each value the weights are nudged toward a better guess, so the predictor learns the image as it goes; the decoder makes exactly the same updates, so nothing extra has to be sent. The misses are written with Golomb–Rice codes whose k adapts value by value, or with the CCSDS 121 block coder. The second issue, in 2019, added an error limit: misses may be rounded, with the encoder predicting from the rounded values the decoder will see (a closed loop), so no value strays further than the chosen limit. On test images from NASA's AVIRIS instrument, Fast Lossless averaged 2.81 bits per sample, against 4.73 for JPEG-LS.`,
  ],
  figure: () => {
    const s = 22, n = 5;
    const band = (x, y, label, current) => {
      let out = "";
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        const done = r < 2 || (r === 2 && c < 2), here = r === 2 && c === 2;
        const neighbor = current && ((r === 1 && c >= 1 && c <= 3) || (r === 2 && c === 1));
        const same = !current && here;
        const cls = current && here ? "fig-box-dark" : neighbor ? "fig-box-accent" : same ? "fig-box-blue" : done ? "" : "fig-box-muted";
        out += '<rect class="fig-box ' + cls + '" x="' + (x + c * s) + '" y="' + (y + r * s) + '" width="' + s + '" height="' + s + '"/>';
      }
      return out + fig.text(x + n * s / 2, y + n * s + 16, label, "fig-small" + (current ? " fig-strong" : ""));
    };
    const bands = [[20, 46, L("波段 z−3", "band z−3")], [66, 64, L("波段 z−2", "band z−2")], [112, 82, L("波段 z−1", "band z−1")], [158, 100, L("当前波段 z", "current band z")]];
    return figSvg(600, 254,
      bands.map(([x, y, l], i) => band(x, y, i === 3 ? l : "", i === 3)).join("") +
      bands.slice(0, 3).map(([x, y, l]) => fig.text(x, y - 5, l, "fig-small fig-muted-text", "start")).join("") +
      fig.arrow(298, 155, 340, 132) +
      fig.box(345, 92, 230, 34, L("预测 = Σ 权重 × 输入", "guess = Σ weight × input"), "fig-box-accent") +
      fig.box(345, 136, 230, 34, L("存：真实值 − 预测", "store: value − guess")) +
      fig.text(460, 190, L("然后按误差把权重调一点", "then nudge the weights by the miss"), "fig-small fig-muted-text") +
      fig.text(20, 20, L("深色 = 当前值；绿 = 同一波段的邻居；蓝 = 前几个波段的同一位置", "dark = current value; green = neighbors in its band; blue = the same spot in earlier bands"), "fig-small", "start"),
      L("CCSDS 123 的预测：同一波段的邻居加上前几个波段", "CCSDS 123's prediction: neighbors in the band plus earlier bands"));
  },
  caption: [
    "当前值（深色）由两部分预测：同一波段里已经编码的邻居（绿），以及前几个波段的同一位置（蓝）。编码器和解码器每处理一个值，都用同样的方式调整权重。",
    "The current value (dark) is predicted from two parts: already-coded neighbors in its own band (green) and the same spot in earlier bands (blue). After every value, encoder and decoder adjust the weights in the same way.",
  ],
  how: [
    ["按顺序处理每个值；只用已经编码的邻居和前几个波段。", "Go through the values in order, using only neighbors already coded and earlier bands."],
    ["把前几个波段的值与各自局部平均的差，按当前权重加起来，用它修正同一波段的局部平均，得到预测。", "Weight how far each earlier band's value sits from its own local average, add these up, and use the sum to correct the local average in this band: that is the guess."],
    ["写出猜错的部分（Golomb–Rice 码，k 随时调整）；若设了误差上限，先取整。", "Write the miss (Golomb–Rice codes with an adapting k); with an error limit, round it first."],
    ["按这次的误差把权重调一点，解码器做同样的事。", "Nudge the weights by this miss; the decoder does the same."],
  ],
  tradeoff: [
    "只有在有很多相似波段时才划算。同一波段里必须一个值接一个值地处理，因为每次预测都要用上一个值更新后的权重。每个波段有自己的权重，所以硬件可以在波段之间交错处理，或把图切开并行；航天级芯片上的实现每秒也能处理几亿个值。设了误差上限后，结果就不再精确。",
    "It only pays off when there are many similar bands. Within a band it must work one value after another, because each guess needs the weights updated by the value before. Each band has its own weights, though, so hardware can interleave bands or split the image and work in parallel; designs for space-grade chips handle a few hundred million values per second. With an error limit the result is no longer exact.",
  ],
  legacy: [
    "两个版本都有现成的航天级可编程芯片（FPGA）实现。2019 年的近无损版本被选入 Landsat Next 的设计，因为那时的数据量用无损压缩已经发不完；2026 年该任务改组为 Landsat 10，是否沿用还没有核实到。",
    "Both issues have ready-made implementations for space-grade programmable chips (FPGAs). The 2019 near-lossless issue was chosen for the design of Landsat Next, whose data would no longer fit at lossless rates. In 2026 that mission was reorganized as Landsat 10, and we have not confirmed that it keeps the choice.",
  ],
  deep: [ccsdsSection],
  modules: ["prediction", "context", "nearlossless", "satellite"],
});
